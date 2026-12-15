import pathlib
import unittest

from importer import CsvError, is_emoji, parse_csv

HEAD = "Thời gian,Tên,Mã mật danh,Emoji 1,Emoji 2,Emoji 3\n"
ROOT = pathlib.Path(__file__).resolve().parents[1]


class Importer(unittest.TestCase):
    def errors(self, text):
        with self.assertRaises(CsvError) as cm:
            parse_csv(text)
        return cm.exception.errors

    def test_good_file(self):
        p = parse_csv(HEAD + "15/12/2026 10:00:00,Lan Anh,0,😀,🌸,🧋\n15/12/2026 10:01:00,Minh Tuấn,63,👨‍👩‍👧,🇻🇳,❤️\n")
        self.assertEqual(p[0], {"name": "Lan Anh", "c": 0, "e": ["😀", "🌸", "🧋"]})
        self.assertEqual(p[1]["c"], 63)
        self.assertEqual(p[1]["e"], ["👨‍👩‍👧", "🇻🇳", "❤️"])

    def test_bom_and_blank_lines(self):
        p = parse_csv("﻿" + HEAD + "t,Lan Anh,5,😀,🌸,🧋\n,,,,,\n\n")
        self.assertEqual(len(p), 1)
        self.assertEqual(p[0]["name"], "Lan Anh")

    def test_bom_read_from_file(self):
        path = ROOT / "data" / "_bom_test.csv"
        path.write_text(HEAD + "t,Lan Anh,5,😀,🌸,🧋\n", encoding="utf-8-sig")
        try:
            self.assertEqual(len(parse_csv(path.read_text(encoding="utf-8-sig"))), 1)
        finally:
            path.unlink()

    def test_reordered_columns(self):
        p = parse_csv("Emoji 3,Mã mật danh,Tên,Emoji 1,Thời gian,Emoji 2\n🧋,7,Thu Hà,😀,t,🌸\n")
        self.assertEqual(p, [{"name": "Thu Hà", "c": 7, "e": ["😀", "🌸", "🧋"]}])

    def test_missing_emoji(self):
        e = self.errors(HEAD + "t,Lan Anh,1,😀,,🧋\nt,Thu Hà,2,😀,abc,🧋\n")
        self.assertEqual(len(e), 2)
        self.assertIn("Dòng 2 (Lan Anh)", e[0])
        self.assertIn("Emoji 2", e[0])
        self.assertIn("Dòng 3", e[1])

    def test_duplicates(self):
        e = self.errors(HEAD + "t,Lan Anh,1,😀,🌸,🧋\nt,lan  anh,2,😀,🌸,🧋\nt,Thu Hà,1,😀,🌸,🧋\n")
        self.assertTrue(any("Dòng 3" in x and "trùng tên với dòng 2" in x for x in e))
        self.assertTrue(any("Dòng 4" in x and "trùng mã mật danh với dòng 2" in x for x in e))

    def test_bad_codename(self):
        for bad in ("64", "-1", "abc", "", "2.5"):
            e = self.errors(HEAD + f"t,Lan Anh,{bad},😀,🌸,🧋\n")
            self.assertIn("mã mật danh", e[0])
        self.assertEqual(parse_csv(HEAD + "t,Lan Anh,12.0,😀,🌸,🧋\n")[0]["c"], 12)

    def test_missing_name_and_columns(self):
        self.assertIn("thiếu tên", self.errors(HEAD + "t,,1,😀,🌸,🧋\n")[0])
        self.assertIn("Thiếu cột", self.errors("Tên,Emoji 1\nLan,😀\n")[0])
        self.assertIn("trống", self.errors("")[0])

    def test_nothing_imported_on_error(self):
        # One bad row means an error, never a partial list.
        with self.assertRaises(CsvError):
            parse_csv(HEAD + "t,Lan Anh,1,😀,🌸,🧋\nt,Thu Hà,99,😀,🌸,🧋\n")

    def test_formula_prefix_is_stripped(self):
        self.assertEqual(parse_csv(HEAD + "t,=Lan Anh,1,😀,🌸,🧋\n")[0]["name"], "Lan Anh")

    def test_is_emoji(self):
        for ok in ("😀", "❤️", "👍🏽", "🇻🇳", "#️⃣", "👨‍👩‍👧", "⛄"):
            self.assertTrue(is_emoji(ok), ok)
        for bad in ("", "a", "😀a", "<b>", "=1+1", "12"):
            self.assertFalse(is_emoji(bad), bad)

    def test_sample_file(self):
        p = parse_csv((ROOT / "data" / "sample-players.csv").read_text(encoding="utf-8-sig"))
        self.assertEqual(len(p), 50)


if __name__ == "__main__":
    unittest.main()
