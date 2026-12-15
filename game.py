"""Game rules for Operation Secret Santa. Pure logic: no files, no network.

The whole state is plain JSON-friendly dicts and lists, so the server can save
it after every action and load it again after a restart.

Phases: setup -> pick -> clue -> reveal -> pick ... -> end
"""
from __future__ import annotations

import random as _random

# The order of these lists must match registration/guest.html exactly.
SHAPES = ["Cúc Áo", "Cuộn Chỉ", "Găng Tay", "Mũ Len", "Cuộn Len", "Thước Dây", "Chiếc Nơ", "Chiếc Vớ"]
MOODS = ["Nhí Nhảnh", "Bí Ẩn", "Hảo Ngọt", "Mơ Mộng", "Lém Lỉnh", "Ngủ Nướng", "Hay Cười", "Tinh Nghịch"]
CODENAMES = 64
UNDO_LIMIT = 60


class GameError(Exception):
    """An action that does not fit the current state. The message is Vietnamese, for the host."""


def codename(c: int) -> str:
    return f"Điệp viên {SHAPES[c // 8]} {MOODS[c % 8]}"


def elf_count(n: int) -> int:
    return min(5, max(0, (n - 2) // 3))


def elf_turns(n: int, rng=_random) -> list[int]:
    """One random turn in each of k equal sections of turns 2 .. n-2."""
    k = elf_count(n)
    lo, hi = 2, n - 2
    turns = []
    for i in range(k):
        w = (hi - lo + 1) / k
        a = lo + int(i * w)
        b = lo + int((i + 1) * w)
        turns.append(a + rng.randrange(b - a))
    return turns


# ----- roster (before the game) -----

def new_state() -> dict:
    return {"roster": [], "game": None, "undo": []}


def free_codenames(roster: list[dict]) -> list[int]:
    used = {p["c"] for p in roster}
    return [c for c in range(CODENAMES) if c not in used]


def name_key(name: str) -> str:
    import unicodedata
    return unicodedata.normalize("NFC", name).casefold().strip()


def _need_setup(state: dict) -> None:
    if state["game"] is not None:
        raise GameError("Trò chơi đang diễn ra. Hãy chơi lại từ đầu nếu muốn đổi danh sách.")


def set_roster(state: dict, players: list[dict], rng=_random) -> dict:
    """Replace the roster with imported players. Keeps hand-added guests who do not clash.

    Returns a small report: how many were imported, kept and dropped.
    """
    _need_setup(state)
    absent = {name_key(p["name"]) for p in state["roster"] if not p.get("on", True)}
    roster = [
        {"name": p["name"], "c": p["c"], "e": list(p["e"]), "on": name_key(p["name"]) not in absent, "man": False}
        for p in players
    ]
    names = {name_key(p["name"]) for p in roster}
    kept, dropped = 0, []
    for p in state["roster"]:
        if not p.get("man"):
            continue
        if name_key(p["name"]) in names:
            dropped.append(p["name"])
            continue
        q = dict(p)
        if q["c"] in {r["c"] for r in roster}:
            free = free_codenames(roster)
            if not free:
                dropped.append(p["name"])
                continue
            q["c"] = rng.choice(free)
        roster.append(q)
        names.add(name_key(q["name"]))
        kept += 1
    state["roster"] = roster
    return {"imported": len(players), "kept": kept, "dropped": dropped}


def add_player(state: dict, name: str, emojis: list[str], rng=_random) -> dict:
    """Add a late guest by hand and give them an unused codename."""
    _need_setup(state)
    name = " ".join(str(name).split())[:40]
    if not name:
        raise GameError("Bạn chưa nhập tên.")
    if len(emojis) != 3:
        raise GameError("Cần đủ 3 emoji.")
    if any(name_key(p["name"]) == name_key(name) for p in state["roster"]):
        raise GameError("Tên này đã có trong danh sách. Hãy ghi thêm họ.")
    free = free_codenames(state["roster"])
    if not free:
        raise GameError("Đã đủ 64 mật danh, không thêm được nữa.")
    p = {"name": name, "c": rng.choice(free), "e": list(emojis), "on": True, "man": True}
    state["roster"].append(p)
    return p


def toggle_attendance(state: dict, index: int) -> None:
    _need_setup(state)
    if not 0 <= index < len(state["roster"]):
        raise GameError("Không tìm thấy người này.")
    p = state["roster"][index]
    p["on"] = not p.get("on", True)


# ----- the game -----

def start(state: dict, rng=_random) -> dict:
    _need_setup(state)
    present = [p for p in state["roster"] if p.get("on", True)]
    n = len(present)
    if n < 2:
        raise GameError("Cần ít nhất 2 người có mặt để bắt đầu.")
    nums = list(range(1, n + 1))
    rng.shuffle(nums)
    first = rng.randrange(n)
    state["game"] = {
        "ps": [{"name": p["name"], "c": p["c"], "e": list(p["e"]), "num": nums[i], "done": False}
               for i, p in enumerate(present)],
        "first": first,
        "cur": first,
        "turn": 1,
        "elf": elf_turns(n, rng),
        "phase": "pick",
        "log": [],
        "t": None,
        "from": None,
    }
    state["undo"] = []
    return state["game"]


def _need_phase(state: dict, phase: str) -> dict:
    g = state["game"]
    if g is None or g["phase"] != phase:
        raise GameError("Màn hình đã chuyển sang bước khác. Hãy xem lại màn hình.")
    return g


def _snapshot(state: dict) -> None:
    g = state["game"]
    # Log entries are never changed after they are written, so a shallow copy of the list is enough.
    state["undo"].append({**g, "ps": [dict(p, e=list(p["e"])) for p in g["ps"]],
                          "elf": list(g["elf"]), "log": list(g["log"])})
    del state["undo"][:-UNDO_LIMIT]


def choose(state: dict, num: int | None = None, rng=_random) -> dict:
    """The current player picks a gift number, or None for a random one."""
    g = _need_phase(state, "pick")
    ps = g["ps"]
    left = [i for i, p in enumerate(ps) if not p["done"]]
    ok = [i for i in left if i != g["first"]] if len(left) > 1 else left
    if num is None:
        num = ps[rng.choice(ok)]["num"]
    target = next((i for i in left if ps[i]["num"] == num), None)
    if target is None:
        raise GameError("Món quà số này đã được mở rồi. Hãy chọn số khác.")
    _snapshot(state)
    others = [i for i in ok if i != target]
    g["from"] = None
    if g["turn"] in g["elf"] and others:
        # The naughty elf swaps the pick for another available gift and shows both numbers.
        g["from"] = num
        target = rng.choice(others)
    elif target not in ok:
        # The first player's gift must be the last one given. Swap numbers silently.
        other = rng.choice(ok)
        ps[other]["num"], ps[target]["num"] = ps[target]["num"], ps[other]["num"]
        target = other
    g["t"] = target
    g["phase"] = "clue"
    return g


def answer(state: dict, win: bool) -> dict:
    g = _need_phase(state, "clue")
    _snapshot(state)
    g["ps"][g["t"]]["done"] = True
    g["log"].append({"p": g["cur"], "s": g["t"], "win": bool(win)})
    g["phase"] = "reveal"
    return g


def next_turn(state: dict) -> dict:
    g = _need_phase(state, "reveal")
    _snapshot(state)
    if len(g["log"]) == len(g["ps"]):
        g["phase"] = "end"
    else:
        g["cur"] = g["t"]
        g["turn"] += 1
        g["t"] = None
        g["from"] = None
        g["phase"] = "pick"
    return g


def undo(state: dict) -> None:
    if not state["undo"]:
        raise GameError("Không còn bước nào để quay lại.")
    state["game"] = state["undo"].pop()


def reset(state: dict) -> None:
    """Back to the start screen. The player list and attendance stay."""
    state["game"] = None
    state["undo"] = []


# ----- what the browser may see -----


def view(state: dict) -> dict:
    """Only what the current screen needs. Never the number-to-person mapping,
    the elf turns, or which gift belongs to the first player."""
    g = state["game"]
    if g is None:
        roster = state["roster"]
        return {
            "phase": "setup",
            "players": [{"id": i, "name": p["name"], "on": p.get("on", True)} for i, p in enumerate(roster)],
            "present": sum(1 for p in roster if p.get("on", True)),
        }
    ps = g["ps"]
    n = len(ps)
    out = {
        "phase": g["phase"],
        "total": n,
        "given": len(g["log"]),
        "wins": sum(1 for x in g["log"] if x["win"]),
        "canUndo": bool(state["undo"]),
    }
    if g["phase"] == "pick":
        done = {p["num"] for p in ps if p["done"]}
        out.update({
            "turn": g["turn"],
            "player": ps[g["cur"]]["name"],
            "last": len(g["log"]) == n - 1,
            "board": [{"n": k, "used": k in done} for k in range(1, n + 1)],
        })
    elif g["phase"] == "clue":
        s = ps[g["t"]]
        suspects = sorted(p["name"] for i, p in enumerate(ps) if not p["done"] and i != g["cur"])
        out.update({
            "turn": g["turn"],
            "player": ps[g["cur"]]["name"],
            "num": s["num"],
            "from": g["from"],
            "c": s["c"],
            "codename": codename(s["c"]),
            "emojis": s["e"],
            "suspects": suspects,
        })
    elif g["phase"] == "reveal":
        s = ps[g["t"]]
        out.update({
            "turn": g["turn"],
            "player": ps[g["cur"]]["name"],
            "santa": s["name"],
            "c": s["c"],
            "codename": codename(s["c"]),
            "win": g["log"][-1]["win"],
            "final": len(g["log"]) == n,
        })
    else:
        out["log"] = [{"santa": ps[x["s"]]["name"], "player": ps[x["p"]]["name"], "win": x["win"]} for x in g["log"]]
    return out
