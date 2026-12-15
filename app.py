"""Operation Secret Santa: the event app.

Run with `python app.py`. It starts a small server on this computer only
(127.0.0.1) and opens the game in the browser. No internet needed.

Options:  --port 8765   --no-browser
"""
from __future__ import annotations

import argparse
import json
import mimetypes
import os
import pathlib
import random
import sys
import threading
import time
import webbrowser
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

import game
import importer

ROOT = pathlib.Path(__file__).resolve().parent
STATIC = ROOT / "static"
DATA = ROOT / "data"
MAX_BODY = 2 * 1024 * 1024

mimetypes.add_type("font/woff2", ".woff2")
mimetypes.add_type("text/javascript", ".js")
mimetypes.add_type("text/css", ".css")


class Store:
    """Holds the game state and saves it to data/state.json after every change."""

    def __init__(self, data_dir: pathlib.Path, rng=None):
        self.dir = data_dir
        self.path = data_dir / "state.json"
        self.lock = threading.Lock()
        self.rng = rng or random.SystemRandom()
        self.notice = ""
        self.state = self._load()

    def _load(self) -> dict:
        if not self.path.exists():
            return game.new_state()
        try:
            st = json.loads(self.path.read_text(encoding="utf-8"))
            if not isinstance(st, dict) or "roster" not in st:
                raise ValueError("not a state file")
            st.setdefault("game", None)
            st.setdefault("undo", [])
            return st
        except (ValueError, OSError):
            broken = self.path.with_name(f"state.broken-{int(time.time())}.json")
            os.replace(self.path, broken)
            self.notice = f"Tệp lưu ván chơi bị hỏng nên đã được đổi tên thành {broken.name}. Hãy nhập lại danh sách."
            return game.new_state()

    def save(self) -> None:
        self.dir.mkdir(parents=True, exist_ok=True)
        tmp = self.path.with_suffix(".json.tmp")
        with open(tmp, "w", encoding="utf-8", newline="\n") as f:
            json.dump(self.state, f, ensure_ascii=False)
            f.flush()
            os.fsync(f.fileno())
        os.replace(tmp, self.path)

    def view(self) -> dict:
        v = game.view(self.state)
        if self.notice:
            v["notice"] = self.notice
        return v

    # ----- actions: each one validates, changes the state, saves, and returns extra data -----

    def act(self, name: str, body: dict) -> dict:
        with self.lock:
            fn = getattr(self, "do_" + name, None)
            if fn is None:
                raise LookupError(name)
            extra = fn(body) or {}
            self.notice = ""
            self.save()
            return {"ok": True, "view": self.view(), **extra}

    def do_import(self, body):
        if body.get("sample"):
            text = (DATA / "sample-players.csv").read_text(encoding="utf-8-sig")
        else:
            text = str(body.get("csv", ""))
        players = importer.parse_csv(text)
        if self.state["game"] is not None:
            raise game.GameError("Trò chơi đang diễn ra. Hãy chơi lại từ đầu nếu muốn đổi danh sách.")
        report = game.set_roster(self.state, players, self.rng)
        self.dir.mkdir(parents=True, exist_ok=True)
        (self.dir / "players.csv").write_text(text.lstrip("﻿"), encoding="utf-8", newline="")
        return {"report": report}

    def do_player(self, body):
        emojis = body.get("emojis")
        if not isinstance(emojis, list) or len(emojis) != 3 or not all(importer.is_emoji(str(e)) for e in emojis):
            raise game.GameError("Cần đủ 3 emoji.")
        p = game.add_player(self.state, importer.clean_name(str(body.get("name", ""))), [str(e).strip() for e in emojis], self.rng)
        return {"added": {"name": p["name"], "c": p["c"], "codename": game.codename(p["c"]), "e": p["e"]}}

    def do_attendance(self, body):
        try:
            idx = int(body.get("id"))
        except (TypeError, ValueError):
            raise game.GameError("Không tìm thấy người này.")
        game.toggle_attendance(self.state, idx)

    def do_start(self, body):
        game.start(self.state, self.rng)
        return {"spin": [p["name"] for p in self.state["game"]["ps"]]}

    def do_choose(self, body):
        num = body.get("num")
        if num is not None:
            try:
                num = int(num)
            except (TypeError, ValueError):
                raise game.GameError("Số không hợp lệ.")
        game.choose(self.state, num, self.rng)

    def do_answer(self, body):
        game.answer(self.state, bool(body.get("win")))

    def do_next(self, body):
        game.next_turn(self.state)

    def do_undo(self, body):
        game.undo(self.state)

    def do_reset(self, body):
        if body.get("confirm") is not True:
            raise game.GameError("Hãy bấm lần nữa để xác nhận chơi lại từ đầu.")
        game.reset(self.state)


class Handler(BaseHTTPRequestHandler):
    store: Store = None  # set in serve()
    server_version = "SecretSanta/1"

    def log_message(self, fmt, *args):  # keep the console quiet
        pass

    def _send(self, status, body: bytes, ctype: str, cache="no-store"):
        self.send_response(status)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", cache)
        self.send_header("X-Content-Type-Options", "nosniff")
        self.end_headers()
        self.wfile.write(body)

    def _json(self, status, obj):
        self._send(status, json.dumps(obj, ensure_ascii=False).encode("utf-8"), "application/json; charset=utf-8")

    def do_GET(self):
        path = self.path.split("?", 1)[0]
        if path == "/api/state":
            with self.store.lock:
                return self._json(200, {"ok": True, "view": self.store.view()})
        if path == "/":
            path = "/index.html"
        target = (STATIC / path.lstrip("/")).resolve()
        if STATIC.resolve() not in target.parents or not target.is_file():
            return self._send(404, b"Not found", "text/plain; charset=utf-8")
        ctype = mimetypes.guess_type(target.name)[0] or "application/octet-stream"
        if ctype.startswith("text/"):
            ctype += "; charset=utf-8"
        self._send(200, target.read_bytes(), ctype, cache="no-cache")

    def do_POST(self):
        path = self.path.split("?", 1)[0]
        if not path.startswith("/api/"):
            return self._json(404, {"ok": False, "error": "Không có trang này."})
        # A JSON content type means other websites cannot post here without a CORS preflight.
        if not self.headers.get("Content-Type", "").startswith("application/json"):
            return self._json(415, {"ok": False, "error": "Yêu cầu không hợp lệ."})
        length = int(self.headers.get("Content-Length") or 0)
        if length > MAX_BODY:
            return self._json(413, {"ok": False, "error": "Tệp quá lớn."})
        try:
            body = json.loads(self.rfile.read(length).decode("utf-8") or "{}")
            if not isinstance(body, dict):
                raise ValueError
        except (ValueError, UnicodeDecodeError):
            return self._json(400, {"ok": False, "error": "Yêu cầu không hợp lệ."})
        try:
            self._json(200, self.store.act(path[5:], body))
        except LookupError:
            self._json(404, {"ok": False, "error": "Không có thao tác này."})
        except importer.CsvError as e:
            self._json(422, {"ok": False, "error": "Chưa nhập được danh sách. Hãy sửa các lỗi dưới đây rồi nhập lại.", "errors": e.errors})
        except game.GameError as e:
            with self.store.lock:
                view = self.store.view()
            self._json(409, {"ok": False, "error": str(e), "view": view})


def serve(port: int, open_browser: bool) -> None:
    Handler.store = Store(DATA)
    httpd = None
    for p in range(port, port + 20):
        try:
            httpd = ThreadingHTTPServer(("127.0.0.1", p), Handler)
            break
        except OSError:
            continue
    if httpd is None:
        sys.exit(f"Could not find a free port from {port} to {port + 19}.")
    url = f"http://127.0.0.1:{httpd.server_address[1]}/"
    print("Operation Secret Santa")
    print(f"  Open: {url}")
    print("  Stop: press Ctrl+C in this window. The game is saved after every step.")
    if open_browser:
        threading.Timer(0.6, webbrowser.open, args=(url,)).start()
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("\nStopped. Run python app.py again to continue where you left off.")
    finally:
        httpd.server_close()


def main() -> None:
    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    except (AttributeError, ValueError):
        pass
    ap = argparse.ArgumentParser(description="Operation Secret Santa event app")
    ap.add_argument("--port", type=int, default=8765)
    ap.add_argument("--no-browser", action="store_true")
    a = ap.parse_args()
    serve(a.port, not a.no_browser)


if __name__ == "__main__":
    main()
