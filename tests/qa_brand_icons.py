#!/usr/bin/env python3
"""Verify canonical ART Seed-of-Life palette and outline gear in browser toolbar."""
from html.parser import HTMLParser
from pathlib import Path
import json
import shutil
import subprocess
import tempfile
import xml.etree.ElementTree as ET

ROOT=Path(__file__).resolve().parents[1]
FIXTURE=(ROOT/"tests/fixture_brand_icons_053.html").resolve().as_uri()
PALETTE=[
  "#F2A5B5","#F3CBAB","#F6EEA2",
  "#B3EFAE","#A7D5F4","#BCB6F0","#D5B0EB"
]

class Result(HTMLParser):
    def __init__(self):
        super().__init__()
        self.reading=False;self.parts=[]
    def handle_starttag(self,tag,attrs):
        if tag=="pre" and dict(attrs).get("id")=="result":self.reading=True
    def handle_endtag(self,tag):
        if tag=="pre":self.reading=False
    def handle_data(self,data):
        if self.reading:self.parts.append(data)

def run():
    seed=ET.parse(ROOT/"assets/brand/art-seed-of-life-toolbar.svg").getroot()
    gear=ET.parse(ROOT/"assets/brand/settings-outline.svg").getroot()
    ns="{http://www.w3.org/2000/svg}"
    fills=seed.findall(f"{ns}circle")
    assert len([c for c in fills if c.get("data-art")])==7
    assert [c.get("fill") for c in fills if c.get("data-art")]==PALETTE
    assert gear.get("stroke")=="currentColor", "Gear must use currentColor outline"
    assert gear.get("fill")=="none", "Gear must not be filled"
    assert len(gear.findall(f"{ns}path"))==1
    assert len(gear.findall(f"{ns}circle"))==1
    browser="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
    if not Path(browser).exists():
        browser=shutil.which("google-chrome") or shutil.which("chromium")
    if not browser:raise RuntimeError("Browser not found")
    with tempfile.TemporaryDirectory(prefix="art-craft-icon-qa-") as profile:
        args=[
          browser,"--headless=new","--disable-gpu",
          "--disable-extensions","--no-first-run",
          "--no-default-browser-check","--disable-background-networking",
          "--user-data-dir="+profile,"--virtual-time-budget=4400",
          "--dump-dom",FIXTURE
        ]
        proc=subprocess.run(args,capture_output=True,text=True,timeout=60)
        if proc.returncode and not proc.stdout:
            raise RuntimeError(proc.stderr[-600:])
    parser=Result();parser.feed(proc.stdout)
    result="".join(parser.parts)
    assert result.startswith("ICON_QA="),result[:500]
    data=json.loads(result.split("=",1)[1])
    assert data["selectedTemplateLabel"]=="ART Šablony"
    assert data["settingsAriaLabel"]=="Nastavení ART Šablony"
    assert data["orderedColors"]==PALETTE
    assert data["seedCount"]==7
    assert data["gearStroke"] not in ("none","")
    assert data["gearFill"]=="none"
    assert data["gearShapes"]==2
    assert data["gearPathPoints"]>=24
    assert data["accessible"] and not data["error"]
    print("BRAND QA PASS: seven canonical Seed of Life palette circles; filled-color icon; outlined gear")
    print("DARK THEME STROKE:",data["darkOutlineStroke"])
if __name__=="__main__":
    run()
