#!/usr/bin/env python3
import html
import base64
import json
import os
import pathlib
import re
import shutil
import socket
import struct
import subprocess
import sys
import tempfile
import time
import traceback
import zipfile
import xml.etree.ElementTree as ET

import export_services as extras

HOST_NAME = "cz.urgentsolution.craftexport.pdfcraft"
PDFCRAFT = pathlib.Path("/Applications/PdfCraft.app/Contents/MacOS/PdfCraft")
WORDCRAFT_APP = pathlib.Path("/Applications/WordCraft.app")
CHROME_CANDIDATES = [
    pathlib.Path("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"),
    pathlib.Path("/Applications/Chromium.app/Contents/MacOS/Chromium"),
    pathlib.Path("/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge"),
]
LOG_DIR = pathlib.Path.home() / "Library" / "Logs" / "Craft Export for ChatGPT"
LOG_PATH = LOG_DIR / "pdfcraft-bridge.log"

def log(message):
    try:
        LOG_DIR.mkdir(parents=True, exist_ok=True)
        with LOG_PATH.open("a", encoding="utf-8") as f:
            f.write(time.strftime("%Y-%m-%d %H:%M:%S ") + message + "\n")
    except Exception:
        pass

def read_message():
    raw = sys.stdin.buffer.read(4)
    if not raw:
        return None
    if len(raw) != 4:
        raise RuntimeError("invalid native-message header")
    length = struct.unpack("<I", raw)[0]
    if length > 64 * 1024 * 1024:
        raise RuntimeError("native message too large")
    data = sys.stdin.buffer.read(length)
    if len(data) != length:
        raise RuntimeError("truncated native message")
    return json.loads(data.decode("utf-8"))

def send_message(payload):
    data = json.dumps(payload, ensure_ascii=False).encode("utf-8")
    sys.stdout.buffer.write(struct.pack("<I", len(data)))
    sys.stdout.buffer.write(data)
    sys.stdout.buffer.flush()

def safe_name(value):
    value = re.sub(r'[\\/:*?"<>|\x00-\x1f]', " ", str(value or "ChatGPT export"))
    value = re.sub(r"\s+", " ", value).strip().strip(".")
    return (value[:120] or "ChatGPT export")

def unique_docx_path(title, destination="downloads"):
    return extras.unique_output(title,".docx",destination)


def unique_pdf_path(title, destination="downloads"):
    return extras.unique_output(title,".pdf",destination)


def chrome_binary():
    for path in CHROME_CANDIDATES:
        if path.exists():
            return path
    raise RuntimeError("No supported Chromium browser found for local PDF rendering")

def render_pdf(html_text, title, output_path=None, destination="downloads"):
    out = pathlib.Path(output_path) if output_path else unique_pdf_path(title,destination)
    out.parent.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="craft-export-pdf-") as td:
        td_path = pathlib.Path(td)
        source = td_path / "document.html"
        source.write_text(html_text, encoding="utf-8")
        profile = td_path / "chrome-profile"
        cmd = [
            str(chrome_binary()),
            "--headless=new",
            "--disable-gpu",
            "--no-pdf-header-footer",
            "--virtual-time-budget=8000",
            f"--user-data-dir={profile}",
            f"--print-to-pdf={out}",
            source.as_uri(),
        ]
        run = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, timeout=45)
        if run.returncode != 0 or not out.exists() or out.stat().st_size == 0:
            raise RuntimeError(f"PDF rendering failed: {run.stderr[-1000:]}")
    return out

def rpc(file_obj, ident, method, params):
    request = {"jsonrpc": "2.0", "id": ident, "method": method, "params": params}
    file_obj.write((json.dumps(request) + "\n").encode("utf-8"))
    file_obj.flush()
    line = file_obj.readline()
    if not line:
        raise RuntimeError(f"PdfCraft closed control connection during {method}")
    reply = json.loads(line.decode("utf-8"))
    if "error" in reply:
        raise RuntimeError(f"PdfCraft {method}: {reply['error'].get('message', reply['error'])}")
    return reply.get("result", {})

def open_in_pdfcraft(pdf_path):
    if not PDFCRAFT.exists():
        raise RuntimeError("PdfCraft.app is not installed in /Applications")

    # Use macOS LaunchServices instead of spawning the PdfCraft executable with
    # --new-window. LaunchServices reuses the existing application instance and
    # delivers the PDF through the normal Open Documents event, so repeated
    # exports do not create duplicate Dock icons/processes.
    subprocess.run(["/usr/bin/open", "-b", "ai.storyteller.pdfcraft", str(pdf_path)], check=True)
    subprocess.run(["/usr/bin/open", "-b", "ai.storyteller.pdfcraft"], check=True)
    subprocess.run(
        ["/usr/bin/osascript", "-e", 'tell application id "ai.storyteller.pdfcraft" to activate'],
        check=False,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )



def validate_docx_package(path):
    """Check OOXML package integrity before opening or reporting success."""
    required = {
        "[Content_Types].xml",
        "_rels/.rels",
        "word/document.xml",
        "word/_rels/document.xml.rels",
        "word/styles.xml",
    }
    with zipfile.ZipFile(path, "r") as package:
        names = set(package.namelist())
        if not required.issubset(names):
            raise RuntimeError("DOCX missing required OOXML parts")
        if package.testzip() is not None:
            raise RuntimeError("DOCX has a damaged ZIP entry")
        root = ET.fromstring(package.read("word/document.xml"))
        rel_root = ET.fromstring(package.read("word/_rels/document.xml.rels"))
        ET.fromstring(package.read("[Content_Types].xml"))
        image_rels = 0
        for rel in rel_root:
            target = rel.attrib.get("Target","")
            rel_type = rel.attrib.get("Type","")
            if rel_type.endswith("/image"):
                image_rels += 1
                if ("word/" + target) not in names:
                    raise RuntimeError("DOCX has missing image relationship: " + target)
        W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
        words = sum(len(t.text or "") for t in root.iter(W+"t"))
        if words == 0:
            raise RuntimeError("DOCX does not contain any text")
        summary = {"package":"valid","textCharacters":words,"images":image_rels}

    cli = pathlib.Path("/Applications/WordCraft.app/Contents/MacOS/wordcraft-cli")
    if cli.exists():
        try:
            result = subprocess.run(
                [str(cli),"validate",str(path),"--json"],
                check=False,capture_output=True,text=True,timeout=20
            )
            if result.returncode == 0:
                assessment = json.loads(result.stdout)
                if assessment.get("verdict") == "Pass":
                    summary["wordcraft"] = "Pass"
                else:
                    summary["wordcraft"] = assessment.get("verdict","Not verified")
            else:
                summary["wordcraft"] = "Unavailable"
                log("WordCraft validation unavailable: " + result.stderr[-350:])
        except (OSError,ValueError,subprocess.TimeoutExpired) as exc:
            summary["wordcraft"] = "Unavailable"
            log("WordCraft validation skipped: " + str(exc))
    return summary


def open_in_wordcraft(title, base64_data, destination="downloads"):
    if not WORDCRAFT_APP.exists():
        raise RuntimeError("WordCraft.app is not installed in /Applications")
    if not isinstance(base64_data, str) or not base64_data:
        raise RuntimeError("empty DOCX payload")
    try:
        data = base64.b64decode(base64_data, validate=True)
    except Exception as exc:
        raise RuntimeError(f"invalid DOCX payload: {exc}") from exc
    out = unique_docx_path(title,destination)
    out.write_bytes(data)
    if out.stat().st_size == 0:
        raise RuntimeError("DOCX write failed")
    validation = validate_docx_package(out)
    subprocess.run(["/usr/bin/open", "-b", "ai.storyteller.wordcraft", str(out)], check=True)
    subprocess.run(["/usr/bin/open", "-b", "ai.storyteller.wordcraft"], check=True)
    subprocess.run(["/usr/bin/osascript", "-e", 'tell application id "ai.storyteller.wordcraft" to activate'], check=False, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    return out, validation

def handle(message):
    if not isinstance(message,dict):
        raise RuntimeError("invalid native payload")
    action = message.get("action")
    title = safe_name(message.get("title"))
    opts = message.get("options") if isinstance(message.get("options"),dict) else {}
    destination=message.get("destination") or opts.get("destination") or "downloads"
    source=str(message.get("sourceText") or "")
    if len(source)>2_000_000:
        raise RuntimeError("Source text too large")
    if action == "art.capabilities":
        return extras.capability_report()
    if action == "art.history.list":
        return {"entries":extras.list_history(message.get("limit",30),message.get("title"))}
    if action == "art.history.compare":
        return extras.compare_versions(str(message.get("older","")),str(message.get("newer","")))
    if action == "art.archive.save":
        return extras.save_archive(title,message.get("base64"),destination,source,opts)
    if action == "art.pdf.preview":
        html_text=message.get("html")
        if not isinstance(html_text,str) or not html_text.strip():
            raise RuntimeError("empty preview document")
        if len(html_text)>20_000_000:
            raise RuntimeError("Preview HTML too large")
        return extras.preview_pdf(html_text,title,render_pdf,source)
    if action == "wordcraft.open":
        docx_path,validation = open_in_wordcraft(title,message.get("base64"),destination)
        if source:
            extracted=extras.document_text({"path":str(docx_path),"kind":"docx"})
            validation["textRecall"]=extras.text_recall(source,extracted)
        item=extras.record_export(title,"docx",docx_path,source,validation,opts)
        return {"path":str(docx_path),"openedInWordCraft":True,"validation":validation,"history":item}
    if action == "pdfcraft.open":
        html_text=message.get("html")
        if not isinstance(html_text,str) or not html_text.strip():
            raise RuntimeError("empty printable document")
        if len(html_text)>30_000_000:
            raise RuntimeError("PDF HTML too large")
        pdf_path=render_pdf(html_text,title,destination=destination)
        validation={"bytes":pdf_path.stat().st_size,"pdfHeader":pdf_path.read_bytes()[:4]==b"%PDF"}
        if not validation["pdfHeader"]:
            raise RuntimeError("Invalid rendered PDF")
        try:
            report=extras.inspect_pdf(pdf_path,max_thumbnails=0)
            extracted=report.pop("text","")
            validation["pages"]=report.get("pageCount")
            validation["blankPages"]=report.get("blankPages",[])
            validation["textRecall"]=extras.text_recall(source,extracted)
        except RuntimeError as err:
            validation["pdfKit"]="Unavailable: "+str(err)[:180]
        item=extras.record_export(title,"pdf",pdf_path,source,validation,opts)
        open_in_pdfcraft(pdf_path)
        return {"path":str(pdf_path),"openedInPdfCraft":True,"validation":validation,"history":item}
    raise RuntimeError("unsupported action")

def main():
    while True:
        message = read_message()
        if message is None:
            return
        try:
            result = handle(message)
            send_message({"ok": True, **result})
        except Exception as exc:
            log(traceback.format_exc())
            send_message({"ok": False, "error": str(exc)})

if __name__ == "__main__":
    main()
