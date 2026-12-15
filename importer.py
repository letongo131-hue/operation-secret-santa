"""Read and check the CSV downloaded from the registration sheet (tab DangKy).

Columns are matched by header name, so their order does not matter.
Errors are Vietnamese, with the row number as shown in Google Sheets.
"""
from __future__ import annotations

import csv
import io
import unicodedata

from game import CODENAMES, name_key

COL_NAME = "Tên"
COL_CODE = "Mã mật danh"
COL_EMOJI = ["Emoji 1", "Emoji 2", "Emoji 3"]
MAX_PLAYERS = CODENAMES


class CsvError(Exception):
    def __init__(self, errors: list[str]):
        super().__init__("\n".join(errors))
        self.errors = errors


def is_emoji(s: str) -> bool:
    """True for one short emoji (a single emoji, a ZWJ family, a flag, a keycap...)."""
    s = s.strip()
    if not s or len(s) > 24:
        return False
    if any(ch in "<>=+@&\"'" for ch in s):
        return False
    has_pict = False
    for ch in s:
        o = ord(ch)
        if (0x1F000 <= o <= 0x1FAFF or 0x2600 <= o <= 0x27BF or 0x2300 <= o <= 0x23FF
                or 0x2B00 <= o <= 0x2BFF or 0x2190 <= o <= 0x21FF or 0x1F1E6 <= o <= 0x1F1FF
                or o in (0x00A9, 0x00AE, 0x203C, 0x2049, 0x2122, 0x2139, 0x3030, 0x303D, 0x3297, 0x3299, 0x20E3)):
            has_pict = True
        elif o in (0x200D, 0xFE0F, 0xFE0E) or 0x1F3FB <= o <= 0x1F3FF or 0xE0020 <= o <= 0xE007F:
            continue
        elif ch in "#*0123456789":
            continue  # keycap bases
        else:
            return False
    return has_pict


def clean_name(s: str) -> str:
    s = unicodedata.normalize("NFC", s)
    s = " ".join(s.split())
    return s.lstrip("=+-@'").strip()[:40]


def _norm_header(h: str) -> str:
    return unicodedata.normalize("NFC", h).strip().casefold()


def parse_csv(text: str) -> list[dict]:
    """Return [{name, c, e}] or raise CsvError with every problem found."""
    if text.startswith("﻿"):
        text = text[1:]
    rows = list(csv.reader(io.StringIO(text)))
    if not rows or not any(cell.strip() for cell in rows[0]):
        raise CsvError(["Tệp trống. Hãy tải lại tệp CSV từ trang tính DangKy."])
    head = {_norm_header(h): i for i, h in enumerate(rows[0])}
    need = [COL_NAME, COL_CODE] + COL_EMOJI
    missing = [h for h in need if _norm_header(h) not in head]
    if missing:
        raise CsvError([
            "Thiếu cột: " + ", ".join(missing)
            + ". Hãy tải tệp CSV khi đang mở thẻ DangKy (Tệp → Tải xuống → CSV)."
        ])
    col = {h: head[_norm_header(h)] for h in need}

    def cell(row, h):
        i = col[h]
        return row[i] if i < len(row) else ""

    errors, players = [], []
    seen_names, seen_codes = {}, {}
    for line, row in enumerate(rows[1:], start=2):
        if not any(c.strip() for c in row):
            continue
        name = clean_name(cell(row, COL_NAME))
        where = f"Dòng {line}"
        if not name:
            errors.append(f"{where}: thiếu tên.")
        label = f"{where} ({name})" if name else where
        emojis = [cell(row, h).strip() for h in COL_EMOJI]
        n_ok = sum(1 for e in emojis if is_emoji(e))
        if n_ok < 3:
            bad = [h for h, e in zip(COL_EMOJI, emojis) if not is_emoji(e)]
            errors.append(f"{label}: cần đủ 3 emoji, cột {', '.join(bad)} trống hoặc không phải emoji.")
        raw = cell(row, COL_CODE).strip()
        code = None
        try:
            f = float(raw)
            if f.is_integer() and 0 <= int(f) < CODENAMES:
                code = int(f)
        except ValueError:
            pass
        if code is None:
            errors.append(f"{label}: mã mật danh “{raw}” không hợp lệ (phải là số từ 0 đến {CODENAMES - 1}).")
        if name:
            k = name_key(name)
            if k in seen_names:
                errors.append(f"{label}: trùng tên với dòng {seen_names[k]}. Hãy ghi thêm họ cho một người.")
            else:
                seen_names[k] = line
        if code is not None:
            if code in seen_codes:
                errors.append(f"{label}: trùng mã mật danh với dòng {seen_codes[code]}.")
            else:
                seen_codes[code] = line
        players.append({"name": name, "c": code, "e": emojis})
    if not players and not errors:
        errors.append("Tệp chưa có ai đăng ký.")
    if len(players) > MAX_PLAYERS:
        errors.append(f"Tệp có {len(players)} người, trò chơi nhận tối đa {MAX_PLAYERS}.")
    if errors:
        raise CsvError(errors)
    return players
