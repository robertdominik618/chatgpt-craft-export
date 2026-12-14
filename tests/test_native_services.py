#!/usr/bin/env python3
"""Regression tests for local ART Craft Export Native Messaging services."""
import base64
import io
import json
from pathlib import Path
import sys
import tempfile
import unittest
import zipfile

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/"native"))
import export_services as service


class LocalServiceTests(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory(prefix="art-craft-native-qa-")
        self.addCleanup(self.temp.cleanup)
        self.root=Path(self.temp.name)
        self.old_history=service.HISTORY_PATH
        self.old_icloud=service.ICLOUD_ROOT
        service.HISTORY_PATH=self.root/"data"/"history.json"
        service.ICLOUD_ROOT=self.root/"fake-iCloud"
        service.ICLOUD_ROOT.mkdir()
        self.addCleanup(self.restore)

    def restore(self):
        service.HISTORY_PATH=self.old_history
        service.ICLOUD_ROOT=self.old_icloud

    @staticmethod
    def docx(path,content):
        ns="http://schemas.openxmlformats.org/wordprocessingml/2006/main"
        esc=content.replace("&","&amp;").replace("<","&lt;")
        with zipfile.ZipFile(path,"w") as archive:
            archive.writestr("word/document.xml",
                '<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="'+ns+
                '"><w:body><w:p><w:r><w:t>'+esc+'</w:t></w:r></w:p></w:body></w:document>')

    def test_version_history_and_diff(self):
        a=self.root/"first.docx";b=self.root/"second.docx"
        self.docx(a,"První verze dokumentu.\nCena 100 Kč.")
        self.docx(b,"První verze dokumentu.\nCena 200 Kč.")
        one=service.record_export("ART Šablony test","docx",a,"Zdrojový text",{},{})
        two=service.record_export("ART Šablony test","docx",b,"Změněný text",{},{})
        self.assertEqual((one["version"],two["version"]),(1,2))
        listing=service.list_history(limit=5)
        self.assertEqual(len(listing),2)
        diff=service.compare_versions(one["id"],two["id"])
        self.assertTrue(diff["changed"])
        self.assertGreater(diff["addedCount"],0)
        self.assertEqual(len(one["sha256"]),64)
        self.assertEqual(service.HISTORY_PATH.stat().st_mode & 0o777,0o600)

    def test_icloud_opt_in_archive_and_cryptographic_integrity(self):
        memory=io.BytesIO()
        with zipfile.ZipFile(memory,"w") as archive:
            archive.writestr("manifest.json",json.dumps({"title":"Test","sha256Text":"x"}))
            archive.writestr("document.html","<html><body>Obsah archivu</body></html>")
            archive.writestr("data/tabulka-01.csv","Název;Cena\nTest;100 Kč\n")
        payload=base64.b64encode(memory.getvalue()).decode("ascii")
        result=service.save_archive("ART Dokument",payload,
            destination="icloud",source_text="Obsah archivu",options={"template":"analysis","destination":"icloud"})
        path=Path(result["path"])
        self.assertTrue(path.is_file())
        self.assertTrue(str(path).startswith(str(service.ICLOUD_ROOT)))
        with zipfile.ZipFile(path) as archive:
            self.assertIsNone(archive.testzip())
            self.assertIn("data/tabulka-01.csv",archive.namelist())
        self.assertEqual(result["history"]["version"],1)

    def test_redirection_blocked(self):
        with self.assertRaises(RuntimeError):
            service.destination_folder("../etc")
        self.assertTrue(service.capability_report().get("icloud"))

    def test_text_recall_does_not_depend_on_paragraph_order(self):
        self.assertEqual(service.text_recall("Ahoj světe 100 Kč","Kč 100 světe Ahoj"),1.0)
        self.assertLess(service.text_recall("Ahoj světe 100 Kč","Ahoj světe"),1.0)


if __name__=="__main__":
    unittest.main()
