"""Build registration/Code.gs from Code.src.gs and guest.html.

The guest page is embedded as an array of JS string literals with every
non-ASCII character written as an escape (\\uXXXX, or \\u{...} for emojis),
so Code.gs is pure ASCII and the Apps Script editor cannot mangle it.

Run:  python registration/build.py
"""
import json
import pathlib

HERE = pathlib.Path(__file__).resolve().parent


def js_string(line: str) -> str:
    out = []
    for ch in line:
        o = ord(ch)
        if ch == "\\":
            out.append("\\\\")
        elif ch == '"':
            out.append('\\"')
        elif o < 0x20:
            out.append(json.dumps(ch)[1:-1])
        elif o < 0x7F:
            out.append(ch)
        elif o <= 0xFFFF:
            out.append(f"\\u{o:04x}")
        else:
            out.append(f"\\u{{{o:X}}}")
    return '"' + "".join(out) + '"'


def build() -> str:
    src = (HERE / "Code.src.gs").read_text(encoding="utf-8")
    # Non-ASCII in the server code only appears inside string literals.
    src = "".join(c if ord(c) < 0x7F else js_string(c)[1:-1] for c in src)
    page = (HERE / "guest.html").read_text(encoding="utf-8").rstrip("\n").split("\n")
    body = ",\n".join(js_string(l) for l in page)
    gs = src.replace("/*TRANG*/", "const TRANG = [\n" + body + "\n];")
    gs.encode("ascii")  # fails loudly if anything non-ASCII slipped through
    return gs


if __name__ == "__main__":
    (HERE / "Code.gs").write_text(build(), encoding="utf-8", newline="\n")
    print("Wrote", HERE / "Code.gs")
