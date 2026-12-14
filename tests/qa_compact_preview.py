#!/usr/bin/env python3
"""Regression: compact ART preview has no nested scrollbars and supports page navigation."""
from html.parser import HTMLParser
import json
from pathlib import Path
import shutil
import subprocess
import tempfile

ROOT=Path(__file__).resolve().parents[1]
FIXTURE=(ROOT/"tests/fixture_compact_preview.html").resolve()


class PreviewResult(HTMLParser):
    def __init__(self):
        super().__init__()
        self.collecting=False
        self.chunks=[]

    def handle_starttag(self,tag,attrs):
        if tag=="pre" and dict(attrs).get("id")=="qaResult":
            self.collecting=True

    def handle_endtag(self,tag):
        if tag=="pre":
            self.collecting=False

    def handle_data(self,data):
        if self.collecting:
            self.chunks.append(data)


def chrome_path():
    for path in (
        "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
        "google-chrome","chromium","chromium-browser"
    ):
        executable=path if path.startswith("/") else shutil.which(path)
        if executable and Path(executable).exists():
            return executable
    raise RuntimeError("Chrome/Chromium not installed")


def run():
    chrome=chrome_path()
    with tempfile.TemporaryDirectory(prefix="art-craft-compact-qa-") as root:
        for width,height in ((1440,900),(1024,768),(1024,600),(500,700)):
            profile=Path(root)/(str(width)+"x"+str(height))
            args=[
                chrome,"--headless=new","--disable-gpu",
                "--disable-extensions","--no-first-run",
                "--no-default-browser-check","--disable-background-networking",
                "--force-device-scale-factor=1",
                "--window-size="+str(width)+","+str(height),
                "--user-data-dir="+str(profile),
                "--virtual-time-budget=5500","--dump-dom",
                FIXTURE.as_uri()
            ]
            call=subprocess.run(args,capture_output=True,text=True,timeout=70)
            if call.returncode and not call.stdout:
                raise RuntimeError("Chrome failed: "+call.stderr[-400:])
            output=PreviewResult()
            output.feed(call.stdout)
            value="".join(output.chunks)
            assert value.startswith("COMPACT_RESULT="),value[:450]
            result=json.loads(value.split("=",1)[1])
            assert result["view"]=="preview",result
            assert result["panelOverflow"]=="hidden",result
            assert result["outerOverflow"]=="hidden",result
            assert result["modalFullyInViewport"],result
            assert result["panelScrollHeight"]<=result["panelHeight"]+2,result
            assert result["previewScrollHeight"]<=result["previewHeight"]+2,result
            assert result["frameScrollDisabled"],result
            assert result["frameCount"]==1,result
            assert result["paneCount"]==2,result
            assert result["actualPdf"],result
            assert result["page1"]=="Strana 1 / 3",result
            assert result["page2"]=="Strana 2 / 3",result
            assert not result["error"],result
            if result["switchVisible"]:
                assert result["sourceBefore"]=="none",result
                assert result["sourceAfter"]=="flex",result
            print("COMPACT QA PASS",width,height,
                  "viewport",result["viewport"],
                  "modal",result["panelHeight"],
                  "preview",result["previewHeight"],
                  "no scrollbars")


if __name__=="__main__":
    run()
