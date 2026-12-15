import json
import random
import unittest

import game


def roster(n):
    return [{"name": f"Khách {i:02d}", "c": i, "e": ["😀", "🌸", "🧋"], "on": True, "man": False} for i in range(n)]


def play(n, rng, strategy="random", check_views=False):
    """Play a whole game. Returns the final state and the number of elf swaps."""
    st = game.new_state()
    st["roster"] = roster(n)
    g = game.start(st, rng)
    first = g["first"]
    first_num = None
    elves = 0
    while g["phase"] != "end":
        assert g["phase"] == "pick"
        left = [p for p in g["ps"] if not p["done"]]
        if strategy == "first":
            num = g["ps"][first]["num"]  # always try to grab the first player's gift
        elif strategy == "random-button":
            num = None
        else:
            num = rng.choice(left)["num"]
        cur = g["cur"]
        game.choose(st, num, rng)
        if g["from"] is not None:
            elves += 1
            assert g["t"] != first, "the elf must never land on the first player's gift"
        assert g["t"] != cur, "nobody may get their own gift"
        assert not g["ps"][g["t"]]["done"]
        if check_views:
            check_view_secrets(st)
        game.answer(st, rng.random() < 0.5)
        game.next_turn(st)
    return st, elves


def check_view_secrets(st):
    g = st["game"]
    v = game.view(st)
    blob = json.dumps(v, ensure_ascii=False)
    for key in ("first", "elf", "ps", "t"):
        assert key not in v
    assert "num\": " not in json.dumps(v.get("board", [])), "board must not carry owners"
    santa = g["ps"][g["t"]]["name"]
    others = {k: val for k, val in v.items() if k != "suspects"}
    assert santa not in json.dumps(others, ensure_ascii=False), "clue screen must not name the Santa"
    assert "santa" not in v and "log" not in v
    assert blob  # view is JSON-serialisable


class GameRules(unittest.TestCase):
    def check_game(self, st, n):
        g = st["game"]
        self.assertEqual(g["phase"], "end")
        log = g["log"]
        self.assertEqual(len(log), n)
        players = [x["p"] for x in log]
        santas = [x["s"] for x in log]
        self.assertEqual(sorted(players), list(range(n)), "everyone plays once")
        self.assertEqual(sorted(santas), list(range(n)), "every gift is given once")
        self.assertTrue(all(x["p"] != x["s"] for x in log), "nobody gets their own gift")
        self.assertEqual(log[0]["p"], g["first"])
        self.assertEqual(log[-1]["s"], g["first"], "the first player's gift is given last")
        for a, b in zip(log, log[1:]):
            self.assertEqual(b["p"], a["s"], "the Santa who just gave plays next")

    def test_many_games(self):
        rng = random.Random(1)
        for n in (2, 3, 12, 50, 64):
            for strategy in ("random", "first", "random-button"):
                for _ in range(300 if strategy == "random-button" else 1000):
                    st, _ = play(n, rng, strategy)
                    self.check_game(st, n)

    def test_elf_exactly_five_in_50(self):
        rng = random.Random(2)
        for strategy in ("random", "first"):
            for _ in range(1000):
                st, elves = play(50, rng, strategy)
                self.assertEqual(elves, 5)
                turns = sorted(st["game"]["elf"])
                self.assertEqual(len(set(turns)), 5)
                self.assertTrue(all(2 <= t <= 48 for t in turns))

    def test_elf_small_groups(self):
        rng = random.Random(3)
        for n in range(2, 20):
            for _ in range(100):
                _, elves = play(n, rng)
                self.assertEqual(elves, game.elf_count(n))

    def test_views_never_leak(self):
        rng = random.Random(4)
        for n in (2, 12, 50):
            for _ in range(50):
                play(n, rng, "first", check_views=True)

    def test_phase_guards(self):
        st = game.new_state()
        st["roster"] = roster(5)
        game.start(st, random.Random(5))
        with self.assertRaises(game.GameError):
            game.answer(st, True)
        with self.assertRaises(game.GameError):
            game.next_turn(st)
        game.choose(st, None)
        with self.assertRaises(game.GameError):
            game.choose(st, None)  # double click on the board
        game.answer(st, True)
        with self.assertRaises(game.GameError):
            game.answer(st, False)  # double click on the answer
        with self.assertRaises(game.GameError):
            game.start(st)

    def test_used_number_is_rejected(self):
        st = game.new_state()
        st["roster"] = roster(6)
        g = game.start(st, random.Random(6))
        game.choose(st, None)
        num = g["ps"][g["t"]]["num"]
        game.answer(st, False)
        game.next_turn(st)
        with self.assertRaises(game.GameError):
            game.choose(st, num)
        with self.assertRaises(game.GameError):
            game.choose(st, 99)

    def test_undo_and_reset(self):
        rng = random.Random(7)
        st = game.new_state()
        st["roster"] = roster(8)
        g = game.start(st, rng)
        before = json.dumps(st["game"])
        game.choose(st, None, rng)
        game.undo(st)
        self.assertEqual(json.dumps(st["game"]), before)
        with self.assertRaises(game.GameError):
            game.undo(st)
        game.choose(st, None, rng)
        game.answer(st, True)
        game.undo(st)
        self.assertEqual(st["game"]["phase"], "clue")
        game.reset(st)
        self.assertIsNone(st["game"])
        self.assertEqual(len(st["roster"]), 8)

    def test_roster(self):
        rng = random.Random(8)
        st = game.new_state()
        st["roster"] = roster(3)
        p = game.add_player(st, "  Bé   Na ", ["🎄", "🎅", "⛄"], rng)
        self.assertEqual(p["name"], "Bé Na")
        self.assertNotIn(p["c"], {0, 1, 2})
        with self.assertRaises(game.GameError):
            game.add_player(st, "bé na", ["🎄", "🎅", "⛄"], rng)
        game.toggle_attendance(st, 0)
        self.assertEqual(game.view(st)["present"], 3)
        self.assertEqual({k for q in game.view(st)["players"] for k in q}, {"id", "name", "on"})
        # Re-import keeps the hand-added guest and the absence mark.
        rep = game.set_roster(st, [{"name": "Khách 00", "c": p["c"], "e": ["😀"] * 3}], rng)
        self.assertEqual(rep["kept"], 1)
        names = {q["name"]: q for q in st["roster"]}
        self.assertFalse(names["Khách 00"]["on"])
        self.assertNotEqual(names["Bé Na"]["c"], p["c"], "codename clash is resolved")
        game.toggle_attendance(st, 0)
        game.start(st, rng)
        with self.assertRaises(game.GameError):
            game.add_player(st, "Muộn", ["🎄", "🎅", "⛄"], rng)

    def test_codenames_match_registration_page(self):
        import pathlib, re
        page = (pathlib.Path(__file__).resolve().parents[1] / "registration" / "guest.html").read_text(encoding="utf-8")
        for name, lst in (("SHAPES", game.SHAPES), ("MOODS", game.MOODS)):
            js = re.search(name + r"=\[([^\]]+)\]", page).group(1)
            self.assertEqual([s.strip('"') for s in js.split(",")], lst)
        self.assertEqual(game.codename(0), "Điệp viên Cúc Áo Nhí Nhảnh")
        self.assertEqual(game.codename(63), "Điệp viên Chiếc Vớ Tinh Nghịch")


if __name__ == "__main__":
    unittest.main()
