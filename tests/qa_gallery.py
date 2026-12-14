#!/usr/bin/env python3
"""Chrome UI regression for restored settings gear and 11 visual ART templates."""
from html.parser import HTMLParser
import json
from pathlib import Path
import shutil
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[1]
FIXTURE = ROOT / "tests" / "fixture_gallery_051.html"


class ResultParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.in_result = False
        self.content = []

    def handle_starttag(self, tag, attrs):
        self.in_result = tag == "pre" and dict(attrs).get("id") == "qaResult"

    def handle_endtag(self, tag):
        if tag == "pre":
            self.in_result = False

    def handle_data(self, data):
        if self.in_result:
            self.content.append(data)


def chrome():
    for path in (
        "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
        "google-chrome", "chromium", "chromium-browser"
    ):
        executable = path if path.startswith("/") else shutil.which(path)
        if executable and Path(executable).exists():
            return executable
    raise RuntimeError("UI test requires Chrome/Chromium")


def run():
    target = FIXTURE.resolve().as_uri()
    with tempfile.TemporaryDirectory(prefix="art-craft-gallery-051-") as home:
        for mode in ("settings", "gallery"):
            profile = Path(home) / mode
            call = subprocess.run(
                [chrome(), "--headless=new", "--disable-gpu",
                 "--disable-extensions", "--no-first-run",
                 "--no-default-browser-check", "--disable-background-networking",
                 "--user-data-dir=" + str(profile),
                 "--virtual-time-budget=4800", "--dump-dom",
                 target + "?view=" + mode],
                capture_output=True, text=True, timeout=70,
            )
            if call.returncode != 0 and not call.stdout:
                raise RuntimeError("Chrome failed: " + call.stderr[-900:])
            parser = ResultParser()
            parser.feed(call.stdout)
            value = "".join(parser.content)
            assert value.startswith("GALLERY_RESULT="), value[:600]
            result = json.loads(value.split("=", 1)[1])
            assert result["view"] == mode, result
            assert result["hasGear"], result
            assert result["cards"] == 11, result
            assert result["selectedTemplate"] == "art-units", result
            assert result["selected"] == "true", result
            assert result["previousDeselected"], result
            assert result["hasContractPreview"], result
            assert result["hasAnalysisPreview"], result
            assert result["hasKidsPreview"], result
            assert result["hasPicsPreview"], result
            assert result["filterCount"] == 3, result
            assert result["settingsVisible"] == (mode == "settings"), result
            assert result["display"] == ("flex" if mode == "settings" else "grid"), result
            assert not result["error"], result
            print("GALLERY UI PASS", mode, "11 templates; gear available; card selection and mode switch verified")


if __name__ == "__main__":
    run()
