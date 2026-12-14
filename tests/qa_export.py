#!/usr/bin/env python3
"""Real-browser DOCX and PDF regression checks; standard library only."""
import argparse
import base64
import io
import json
import os
from html.parser import HTMLParser
from pathlib import Path
import re
import shutil
import subprocess
import tempfile
import xml.etree.ElementTree as ET
import zipfile

ROOT = Path(__file__).resolve().parents[1]
W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
R = "{http://schemas.openxmlformats.org/package/2006/relationships}"
DOC_REL = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}"


class Extract(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.active = None
        self.chunks = {"result": [], "payload": [], "docxpayload": [], "pdfpayload": []}

    def handle_starttag(self, tag, attrs):
        info = dict(attrs)
        if tag in {"pre", "textarea"} and info.get("id") in self.chunks:
            self.active = info["id"]

    def handle_endtag(self, tag):
        if tag in {"pre", "textarea"}:
            self.active = None

    def handle_data(self, data):
        if self.active:
            self.chunks[self.active].append(data)

    def get(self, name):
        return "".join(self.chunks[name]).strip()


def browser():
    for candidate in (
        "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
        "google-chrome", "google-chrome-stable", "chromium", "chromium-browser",
    ):
        exe = candidate if candidate.startswith("/") else shutil.which(candidate)
        if exe and Path(exe).exists():
            return str(exe)
    raise RuntimeError("QA needs Chrome or Chromium; no browser executable found")


def chrome_run(exe, work, extra, source):
    profile = work / ("profile-" + str(len(list(work.glob("profile-*")))))
    cmd = [
        exe, "--headless=new", "--disable-gpu", "--no-first-run",
        "--no-default-browser-check", "--disable-extensions",
        "--no-pdf-header-footer", "--hide-scrollbars",
        "--virtual-time-budget=9000",
        "--user-data-dir=" + str(profile),
    ]
    if os.geteuid() == 0:
        cmd.append("--no-sandbox")
    cmd.extend(extra)
    cmd.append(source.as_uri())
    result = subprocess.run(cmd, capture_output=True, text=True, timeout=70)
    if result.returncode != 0 and not result.stdout:
        raise RuntimeError("Chrome failed: " + result.stderr[-1500:])
    return result.stdout


def docx_check(data, *, wide):
    assert data.startswith(b"PK\x03\x04"), "Not a DOCX ZIP"
    with zipfile.ZipFile(io.BytesIO(data)) as archive:
        assert archive.testzip() is None, "DOCX contains corrupt data"
        names = archive.namelist()
        media = [n for n in names if n.startswith("word/media/")]
        assert len(media) >= (2 if wide else 3), "Generated diagram/image/canvas missing from DOCX"
        document = ET.fromstring(archive.read("word/document.xml"))
        styles = ET.fromstring(archive.read("word/styles.xml"))
        normal = next(style for style in styles.findall(W + "style") if style.attrib.get(W + "styleId") == "Normal")
        font = normal.find(W + "rPr").find(W + "rFonts")
        assert font.attrib.get(W + "ascii") == "Arial", "DOCX font must match the installed cross-application font"
        rels = ET.fromstring(archive.read("word/_rels/document.xml.rels"))
        for name in names:
            if name.endswith((".xml", ".rels")):
                ET.fromstring(archive.read(name))
        text = "".join((t.text or "") for t in document.iter(W + "t"))
        assert "PRUBEZNE HLASENI NEEXPORTOVAT" not in text
        assert "Uzavrel posouzeni" not in text
        assert len(list(document.iter(W + "drawing"))) >= len(media)
        tables = list(document.iter(W + "tbl"))
        assert len(tables) >= (2 if wide else 1), "Table lost"
        expected_width = 14003 if wide else 9072
        for table in tables:
            grid = table.find(W + "tblGrid")
            widths = [int(col.attrib[W + "w"]) for col in grid.findall(W + "gridCol")]
            assert sum(widths) == expected_width, "DOCX table exceeds printable width"
            assert all(w > 0 for w in widths), "Invalid column"
            layout = table.find(W + "tblPr").find(W + "tblW")
            assert int(layout.attrib[W + "w"]) == expected_width, "DOCX width does not fit A4 orientation"
        result = {
            "docx_bytes": len(data), "media": len(media),
            "tables": len(tables), "characters": len(text),
        }
        if wide:
            assert len(list(tables[1].find(W + "tblGrid").findall(W + "gridCol"))) == 8
            assert "SOUČET A VYHODNOCENÍ" in text.replace("\u00a0", " ")
            assert "Obrázek 2" in text, "Linked figure caption lost"
            assert "podkladu nájemní smlouvy" in text
            assert "https://example.org" not in text, "Visible link labels were modified"
            assert "14.\u00a012.\u00a02026" in text, "Czech date must not be broken"
            links = [node for node in rels if node.tag == R + "Relationship" and node.attrib.get("Type", "").endswith("/hyperlink")]
            assert len(links) >= 2, "DOCX hyperlink relationships missing"
            assert all(node.attrib.get("TargetMode") == "External" for node in links)
            assert all("&" in node.attrib.get("Target", "") for node in links), "Querystring was damaged"
            assert len(list(document.iter(W + "hyperlink"))) >= 2, "Linked image/text lost"
            result["hyperlinks"] = len(links)
        else:
            assert "Hlavni vysledek" in text and "Druhy finalni odstavec" in text
        return result


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--output", type=Path, help="Keep QA DOCX/PDF in this folder")
    args = parser.parse_args()
    exe = browser()
    results = {}
    with tempfile.TemporaryDirectory(prefix="craft-export-qa-") as tmp:
        work = Path(tmp)
        for label, fixture in (
            ("simple", "fixture.html"), ("wide", "fixture_a4_tables.html"),
        ):
            html = chrome_run(exe, work, ["--dump-dom"], ROOT / "tests" / fixture)
            captured = Extract()
            captured.feed(html)
            report = captured.get("result")
            assert "RESULT=" in report and "BUTTONS_NOT_FOUND" not in report, (label, report[:200])
            result = json.loads(report.split("RESULT=", 1)[1])
            assert result["word"] and result["pdf"], (label, report)
            if label == "simple":
                assert result["word"]["heading"] and result["word"]["complete"] and result["word"]["progressExcluded"]
                assert result["pdf"]["complete"] and result["pdf"]["images"] >= 3
            else:
                assert result["word"]["progressExcluded"] and result["word"]["hasWide"]
                assert result["pdf"]["hasWide"] and result["pdf"]["hasRules"] and result["pdf"]["hasCssPages"]
            base64payload = captured.get("docxpayload") if label == "wide" else captured.get("payload")
            docxdata = base64.b64decode(base64payload, validate=True)
            results[label] = docx_check(docxdata, wide=label == "wide")
            if args.output:
                args.output.expanduser().mkdir(parents=True, exist_ok=True)
                (args.output.expanduser() / (label + ".docx")).write_bytes(docxdata)

            if label == "wide":
                printable = base64.b64decode(captured.get("pdfpayload"), validate=True).decode("utf-8")
                assert "@page" in printable and "A4 landscape" in printable
                assert "data:image/png;base64" in printable
                assert "https://example.org/diagram" in printable
                assert "Obrázek 2" in printable
                assert "PRUBEZNE HLASENI" not in printable
                source = work / "qa_print.html"
                target = work / "qa_print.pdf"
                source.write_text(printable, encoding="utf-8")
                chrome_run(exe, work, ["--print-to-pdf=" + str(target)], source)
                pdf = target.read_bytes()
                assert pdf.startswith(b"%PDF-") and len(pdf) > 4000, "Invalid PDF output"
                pages = len(re.findall(rb"/Type\s*/Page\b", pdf))
                assert pages >= 2, f"Multipage report expected, got {pages}"
                results[label]["pdf_bytes"] = len(pdf)
                results[label]["pdf_pages"] = pages
                if args.output:
                    (args.output.expanduser() / "wide.pdf").write_bytes(pdf)
                    (args.output.expanduser() / "wide.html").write_text(printable, encoding="utf-8")
    print("Craft Export QA PASS:", json.dumps(results, ensure_ascii=False))
    if args.output:
        print("QA artifacts:", args.output.expanduser())


if __name__ == "__main__":
    main()
