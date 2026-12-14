#!/usr/bin/env python3
"""ART Craft Export local services: audit, preview, versions and safe destinations."""
import base64
from collections import Counter
import difflib
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import tempfile
import time
import zipfile
import xml.etree.ElementTree as ET

ROOT = Path.home() / "Library" / "Application Support" / "Craft Export for ChatGPT"
HISTORY_PATH = ROOT / "export-history.json"
PDF_INSPECT_BIN = ROOT / "art-pdf-inspect"
ICLOUD_ROOT = Path.home() / "Library" / "Mobile Documents" / "com~apple~CloudDocs"
MAX_HISTORY = 500
MAX_PREVIEW_RESPONSE_BYTES = 850_000


def safe_name(title):
    result = re.sub(r'[\\/:*?"<>|\x00-\x1f]', " ", str(title or "ART dokument"))
    return (re.sub(r"\s+", " ", result).strip(" .")[:110] or "ART dokument")


def destination_folder(destination):
    if destination == "icloud":
        if not ICLOUD_ROOT.is_dir():
            raise RuntimeError("iCloud Drive na tomto Macu není dostupný")
        folder = ICLOUD_ROOT / "ART Docs" / "Exporty"
    elif destination in ("downloads", None, ""):
        folder = Path.home() / "Downloads"
    else:
        raise RuntimeError("Nepodporované cílové úložiště")
    folder.mkdir(parents=True, exist_ok=True)
    return folder


def unique_output(title, suffix, destination="downloads"):
    folder = destination_folder(destination)
    name = safe_name(title)
    chosen = folder / (name + suffix)
    version = 2
    while chosen.exists():
        chosen = folder / (f"{name} (v{version})" + suffix)
        version += 1
    return chosen


def sha256(data):
    return hashlib.sha256(data).hexdigest()


def read_history():
    try:
        if not HISTORY_PATH.exists():
            return []
        rows = json.loads(HISTORY_PATH.read_text(encoding="utf-8"))
        return rows if isinstance(rows, list) else []
    except (OSError,ValueError):
        return []


def write_history(rows):
    HISTORY_PATH.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile("w", dir=HISTORY_PATH.parent, prefix=".export-history-", suffix=".tmp",
                                     encoding="utf-8", delete=False) as file:
        json.dump(rows[-MAX_HISTORY:], file, ensure_ascii=False, indent=2)
        tmp = Path(file.name)
    os.chmod(tmp, 0o600)
    os.replace(tmp,HISTORY_PATH)


def record_export(title, kind, output_path, source_text="", validation=None, options=None):
    rows = read_history()
    title = safe_name(title)
    old = [x for x in rows if x.get("title")==title and x.get("kind")==kind]
    version = max((x.get("version",0) for x in old), default=0)+1
    data = output_path.read_bytes()
    item = {
        "id": sha256((str(output_path)+str(time.time_ns())).encode())[:20],
        "title": title,
        "kind": kind,
        "version": version,
        "path": str(output_path),
        "bytes": len(data),
        "sha256": sha256(data),
        "sourceHash": sha256(str(source_text).encode("utf-8")) if source_text else "",
        "createdAt": time.strftime("%Y-%m-%dT%H:%M:%S%z"),
        "validation": validation or {},
        "template": (options or {}).get("template", "report"),
        "destination": (options or {}).get("destination", "downloads")
    }
    rows.append(item)
    write_history(rows)
    return {k:v for k,v in item.items() if k != "path"} | {"path":str(output_path)}


def list_history(limit=30, title=None):
    rows=read_history()
    if title:
        rows=[x for x in rows if x.get("title")==safe_name(title)]
    return [dict(x) for x in rows[-max(1,min(100,int(limit))):]][::-1]


def document_text(item):
    path=Path(item.get("path",""))
    if not path.is_file():
        raise RuntimeError("Archivovaný soubor už není dostupný")
    if item.get("kind")=="docx":
        with zipfile.ZipFile(path) as z:
            xml=z.read("word/document.xml")
        root=ET.fromstring(xml)
        W="{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
        paragraphs=[]
        for p in root.iter(W+"p"):
            value="".join(el.text or "" for el in p.iter(W+"t")).strip()
            if value:paragraphs.append(value)
        return "\n".join(paragraphs)
    if item.get("kind")=="pdf":
        return inspect_pdf(path, max_thumbnails=0).get("text", "")
    return ""


def compare_versions(first_id, second_id):
    rows={x["id"]:x for x in read_history() if x.get("id")}
    if first_id not in rows or second_id not in rows:
        raise RuntimeError("Vybrané verze nebyly nalezeny v lokální historii")
    left,right=rows[first_id],rows[second_id]
    if left.get("title")!=right.get("title"):
        raise RuntimeError("Porovnávat lze pouze verze stejného dokumentu")
    text_a=document_text(left)
    text_b=document_text(right)
    a=text_a.splitlines()
    b=text_b.splitlines()
    additions=[]
    removals=[]
    for tag,i,j,k,l in difflib.SequenceMatcher(None,a,b,autojunk=False).get_opcodes():
        if tag in ("replace","delete"):removals.extend(a[i:j])
        if tag in ("replace","insert"):additions.extend(b[k:l])
    return {
        "older": {"id":left["id"],"version":left["version"],"sha256":left["sha256"]},
        "newer": {"id":right["id"],"version":right["version"],"sha256":right["sha256"]},
        "changed":left["sha256"]!=right["sha256"],
        "addedCount":len(additions),"removedCount":len(removals),
        "added":[x[:260] for x in additions[:12]],
        "removed":[x[:260] for x in removals[:12]]
    }


def capability_report():
    cli=Path("/Applications/WordCraft.app/Contents/MacOS/wordcraft-cli")
    return {
        "pdfPreview": PDF_INSPECT_BIN.is_file(),
        "docxValidation": cli.is_file(),
        "icloud":ICLOUD_ROOT.is_dir(),
        "pdfaCertified":False,
        "pdfuaCertified":False,
        "note":"PDF/A a PDF/UA vyžadují zvláštní převod a nezávislou validaci; nejsou deklarovány."
    }


def pdf_inspect(path,max_thumbnails=3, directory=None):
    if not PDF_INSPECT_BIN.is_file():
        raise RuntimeError("Náhled PDFKit není nainstalovaný")
    args=[str(PDF_INSPECT_BIN),str(path),str(directory) if directory else "-",
          str(max(0,min(max_thumbnails,5)))]
    call=subprocess.run(args,capture_output=True,text=True,timeout=30)
    if call.returncode!=0:
        raise RuntimeError("PDFKit inspekce: "+call.stderr[-600:])
    return json.loads(call.stdout)


def text_recall(expected, actual):
    pattern=re.compile(r"\w+",re.UNICODE)
    a=Counter(w.casefold() for w in pattern.findall(str(expected)))
    b=Counter(w.casefold() for w in pattern.findall(str(actual)))
    count=sum(a.values())
    if not count:return None
    return round(sum(min(v,b[k]) for k,v in a.items())/count,4)


def inspect_pdf(path,max_thumbnails=3):
    with tempfile.TemporaryDirectory(prefix="art-pdfqa-") as directory:
        root=Path(directory)
        report=pdf_inspect(path,max_thumbnails,root if max_thumbnails else None)
        thumbnails=[]
        for page in report["pages"]:
            filename=page.get("imageFile")
            if filename:
                blob=(root/filename).read_bytes()
                if len(blob)>220_000:
                    continue
                thumbnails.append({
                    "index":page["index"],
                    "jpeg":base64.b64encode(blob).decode("ascii"),
                    "width":page["width"],"height":page["height"]
                })
        report["thumbnails"]=thumbnails
        # The extracted text can be sensitive; report only when explicitly requested.
        return report


def preview_pdf(html, title, render_pdf, expected_text=""):
    with tempfile.TemporaryDirectory(prefix="art-craft-preview-") as td:
        target=Path(td)/"preview.pdf"
        path=render_pdf(html,title,output_path=target)
        report=inspect_pdf(path,max_thumbnails=3)
        text=report.pop("text","")
        report["textRecall"]=text_recall(expected_text,text)
        if report["textRecall"] is not None and report["textRecall"] < .90:
            report.setdefault("warnings",[]).append("PDF může postrádat část textu – kontrola shody " + str(round(report["textRecall"]*100,1))+" %.")
        if report.get("blankPages"):
            report.setdefault("warnings",[]).append("Podezření na prázdnou stránku PDF.")
        payload=json.dumps(report,ensure_ascii=False)
        if len(payload.encode("utf-8")) > MAX_PREVIEW_RESPONSE_BYTES:
            report["thumbnails"]=report["thumbnails"][:1]
        return report


def save_archive(title,data_base64,destination="downloads",source_text="",options=None):
    if not isinstance(data_base64,str) or len(data_base64)>45_000_000:
        raise RuntimeError("Příliš velký nebo chybějící archiv")
    try:
        content=base64.b64decode(data_base64,validate=True)
    except ValueError as exc:
        raise RuntimeError("Neplatný ZIP archiv") from exc
    with zipfile.ZipFile(__import__("io").BytesIO(content)) as z:
        if z.testzip() is not None:
            raise RuntimeError("Poškozený ZIP archiv")
        names=z.namelist()
        if "manifest.json" not in names or "document.html" not in names:
            raise RuntimeError("Archiv nemá požadovanou strukturu")
        if any(name.startswith("/") or ".." in Path(name).parts for name in names):
            raise RuntimeError("Neplatné názvy souborů v archivu")
    path=unique_output(title,"-ART-archiv.zip",destination)
    path.write_bytes(content)
    item=record_export(title,"archive",path,source_text,options=options)
    return {"path":str(path),"history":item}
