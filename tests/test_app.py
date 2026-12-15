import json
import pathlib
import random
import tempfile
import threading
import unittest
import urllib.error
import urllib.request
from http.server import ThreadingHTTPServer

import app
import game


class StoreTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.dir = pathlib.Path(self.tmp.name)

    def tearDown(self):
        self.tmp.cleanup()

    def test_restart_resumes_same_turn(self):
        s = app.Store(self.dir, random.Random(1))
        s.act("import", {"sample": True})
        s.act("start", {})
        for _ in range(7):
            s.act("choose", {"num": None})
            s.act("answer", {"win": True})
            s.act("next", {})
        s.act("choose", {"num": None})
        before = s.view()
        self.assertEqual(before["phase"], "clue")
        # A new Store reads data/state.json, as after closing and reopening the app.
        again = app.Store(self.dir, random.Random(2))
        self.assertEqual(again.view(), before)
        again.act("answer", {"win": False})
        again.act("undo", {})
        self.assertEqual(again.view(), before)
        self.assertTrue((self.dir / "players.csv").read_text(encoding="utf-8").startswith("Thời gian,Tên"))

    def test_wrong_phase_is_rejected(self):
        s = app.Store(self.dir, random.Random(3))
        s.act("import", {"sample": True})
        with self.assertRaises(game.GameError):
            s.act("choose", {"num": 1})
        s.act("start", {})
        saved = (self.dir / "state.json").read_text(encoding="utf-8")
        for bad in ("answer", "next", "start", "import", "attendance"):
            with self.assertRaises(game.GameError):
                s.act(bad, {"sample": True, "id": 0, "win": True})
        self.assertEqual((self.dir / "state.json").read_text(encoding="utf-8"), saved)

    def test_reset_needs_confirmation_and_keeps_players(self):
        s = app.Store(self.dir, random.Random(4))
        s.act("import", {"sample": True})
        s.act("attendance", {"id": 0})
        s.act("start", {})
        with self.assertRaises(game.GameError):
            s.act("reset", {})
        s.act("reset", {"confirm": True})
        v = s.view()
        self.assertEqual(v["phase"], "setup")
        self.assertEqual(len(v["players"]), 50)
        self.assertEqual(v["present"], 49)

    def test_late_guest(self):
        s = app.Store(self.dir, random.Random(5))
        s.act("import", {"sample": True})
        r = s.act("player", {"name": "Bé Na", "emojis": ["🎄", "🎅", "⛄"]})
        self.assertTrue(r["added"]["codename"].startswith("Điệp viên"))
        used = {p["c"] for p in s.state["roster"][:-1]}
        self.assertNotIn(r["added"]["c"], used)
        with self.assertRaises(game.GameError):
            s.act("player", {"name": "Bé Mi", "emojis": ["a", "🎅", "⛄"]})

    def test_corrupt_state_file(self):
        (self.dir / "state.json").write_text("{half a file", encoding="utf-8")
        s = app.Store(self.dir)
        self.assertEqual(s.view()["phase"], "setup")
        self.assertIn("notice", s.view())
        self.assertTrue(list(self.dir.glob("state.broken-*.json")))


class HttpTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.TemporaryDirectory()
        app.Handler.store = app.Store(pathlib.Path(cls.tmp.name), random.Random(6))
        cls.httpd = ThreadingHTTPServer(("127.0.0.1", 0), app.Handler)
        cls.base = f"http://127.0.0.1:{cls.httpd.server_address[1]}"
        threading.Thread(target=cls.httpd.serve_forever, daemon=True).start()

    @classmethod
    def tearDownClass(cls):
        cls.httpd.shutdown()
        cls.httpd.server_close()
        cls.tmp.cleanup()

    def req(self, path, body=None, ctype="application/json"):
        data = None if body is None else json.dumps(body).encode()
        r = urllib.request.Request(self.base + path, data=data, method="GET" if body is None else "POST")
        if body is not None:
            r.add_header("Content-Type", ctype)
        try:
            with urllib.request.urlopen(r) as res:
                return res.status, res.read()
        except urllib.error.HTTPError as e:
            return e.code, e.read()

    def test_full_game_over_http(self):
        code, _ = self.req("/api/import", {"sample": True})
        self.assertEqual(code, 200)
        code, body = self.req("/api/start", {})
        self.assertEqual(code, 200)
        # A double click on the answer must not skip a turn.
        self.assertEqual(self.req("/api/answer", {"win": True})[0], 409)
        g = app.Handler.store.state["game"]
        while True:
            for path, body in (("/api/choose", {"num": None}), ("/api/answer", {"win": False}), ("/api/next", {})):
                code, raw = self.req(path, body)
                self.assertEqual(code, 200, raw)
                v = json.loads(raw)["view"]
                self.assertFalse({"first", "elf", "ps", "t", "roster", "undo"} & set(v))
                if v["phase"] == "clue":
                    santa = g["ps"][g["t"]]["name"]
                    shown = json.dumps({k: x for k, x in v.items() if k != "suspects"}, ensure_ascii=False)
                    self.assertNotIn(santa, shown)
            if v["phase"] == "end":
                break
        self.assertEqual(len(v["log"]), 50)

    def test_guards(self):
        self.assertEqual(self.req("/api/state")[0], 200)
        self.assertEqual(self.req("/api/start", {}, ctype="text/plain")[0], 415)
        self.assertEqual(self.req("/api/nope", {})[0], 404)
        self.assertEqual(self.req("/../app.py")[0], 404)
        self.assertEqual(self.req("/%2e%2e/app.py")[0], 404)
        code, body = self.req("/")
        self.assertEqual(code, 200)
        self.assertIn(b"Operation Secret Santa", body)
        code, body = self.req("/api/import", {"csv": "Tên,Mã mật danh,Emoji 1,Emoji 2,Emoji 3\nLan,99,😀,🌸,🧋\n"})
        self.assertEqual(code, 422)
        self.assertIn("Dòng 2", json.loads(body)["errors"][0])


if __name__ == "__main__":
    unittest.main()
