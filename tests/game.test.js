const test = require("node:test");
const assert = require("node:assert");
const GAME = require("../src/game.js");

function rng(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const players = n => Array.from({ length: n }, (_, i) => ({ name: "Khách " + String(i).padStart(2, "0"), c: i, e: ["😀", "🌸", "🧋"] }));

function play(n, r, strategy = "random", checkViews = false) {
  const st = { game: null, undo: [] };
  const g = GAME.start(st, players(n), r);
  let elves = 0;
  while (g.phase !== "end") {
    const left = g.ps.filter(p => !p.done);
    const num = strategy === "first" ? g.ps[g.first].num : strategy === "button" ? null : left[Math.floor(r() * left.length)].num;
    const cur = g.cur;
    GAME.choose(st, num, r);
    if (g.from !== null) { elves++; assert.notStrictEqual(g.t, g.first, "elf never lands on the first player's gift"); }
    assert.notStrictEqual(g.t, cur, "nobody gets their own gift");
    if (checkViews) checkView(st);
    GAME.answer(st, r() < 0.5);
    GAME.next(st);
  }
  return { st, elves };
}
function checkView(st) {
  const g = st.game, v = GAME.view(st);
  for (const k of ["first", "elf", "ps", "t", "log", "santa", "why"]) assert.ok(!(k in v), "view must not carry " + k);
  const santa = g.ps[g.t].name;
  const shown = JSON.stringify(Object.fromEntries(Object.entries(v).filter(([k]) => k !== "suspects")));
  assert.ok(!shown.includes(santa), "clue screen must not name the Santa");
}
function checkGame(st, n) {
  const g = st.game, log = g.log;
  assert.strictEqual(g.phase, "end");
  assert.strictEqual(log.length, n);
  assert.deepStrictEqual(log.map(x => x.p).sort((a, b) => a - b), [...Array(n).keys()], "everyone plays once");
  assert.deepStrictEqual(log.map(x => x.s).sort((a, b) => a - b), [...Array(n).keys()], "every gift is given once");
  assert.strictEqual(log[0].p, g.first);
  assert.strictEqual(log[n - 1].s, g.first, "the first player's gift is given last");
  for (let i = 1; i < n; i++) assert.strictEqual(log[i].p, log[i - 1].s, "the Santa who just gave plays next");
}

test("1,000+ games per group size, including always grabbing the first player's gift", () => {
  const r = rng(1);
  for (const n of [2, 3, 12, 46, 50, 64])
    for (const [strategy, times] of [["random", 1000], ["first", 1000], ["button", 300]])
      for (let i = 0; i < times; i++) checkGame(play(n, r, strategy).st, n);
});

test("the elf appears exactly 5 times in every 46- and 50-player game", () => {
  const r = rng(2);
  for (const n of [46, 50]) for (const s of ["random", "first"]) for (let i = 0; i < 1000; i++) {
    const { st, elves } = play(n, r, s);
    assert.strictEqual(elves, 5);
    assert.strictEqual(new Set(st.game.elf).size, 5);
    assert.ok(st.game.elf.every(t => t >= 2 && t <= n - 2));
  }
});

test("small groups get min(5, (N-2)//3) elves", () => {
  const r = rng(3);
  for (let n = 2; n < 20; n++) for (let i = 0; i < 100; i++) assert.strictEqual(play(n, r).elves, GAME.elfCount(n));
});

test("views never reveal an upcoming Santa", () => {
  const r = rng(4);
  for (const n of [2, 12, 46]) for (let i = 0; i < 50; i++) play(n, r, "first", true);
});

test("actions in the wrong phase are refused", () => {
  const st = { game: null, undo: [] }, r = rng(5);
  GAME.start(st, players(5), r);
  assert.throws(() => GAME.answer(st, true), /bước khác/);
  assert.throws(() => GAME.next(st), /bước khác/);
  GAME.choose(st, null, r);
  assert.throws(() => GAME.choose(st, null, r), /bước khác/, "double click on the board");
  GAME.answer(st, true);
  assert.throws(() => GAME.answer(st, false), /bước khác/, "double click on the answer");
  assert.throws(() => GAME.start(st, players(5), r), /đang diễn ra/);
});

test("a used or unknown number is refused", () => {
  const st = { game: null, undo: [] }, r = rng(6);
  const g = GAME.start(st, players(6), r);
  GAME.choose(st, null, r);
  const used = g.ps[g.t].num;
  GAME.answer(st, false); GAME.next(st);
  assert.throws(() => GAME.choose(st, used, r), /đã được mở/);
  assert.throws(() => GAME.choose(st, 99, r), /đã được mở/);
});

test("undo restores the exact previous state, including silent swaps", () => {
  const r = rng(7);
  for (let k = 0; k < 200; k++) {
    const st = { game: null, undo: [] };
    const g = GAME.start(st, players(8), r);
    const before = JSON.stringify(g);
    GAME.choose(st, g.ps[g.first].num, r);  // forces a silent swap
    GAME.undo(st);
    assert.strictEqual(JSON.stringify(st.game), before);
    GAME.choose(st, null, r); GAME.answer(st, true); GAME.next(st);
    const mid = JSON.stringify(st.game);
    GAME.choose(st, null, r); GAME.answer(st, false);
    GAME.undo(st); GAME.undo(st);
    assert.strictEqual(JSON.stringify(st.game), mid);
  }
  const st = { game: null, undo: [] };
  assert.throws(() => GAME.undo(st), /quay lại/);
});

test("codenames match the 64-name scheme", () => {
  assert.strictEqual(GAME.codename(0), "Điệp viên Cúc Áo Nhí Nhảnh");
  assert.strictEqual(GAME.codename(63), "Điệp viên Chiếc Vớ Tinh Nghịch");
  assert.strictEqual(new Set(Array.from({ length: 64 }, (_, c) => GAME.codename(c))).size, 64);
});

test("the MC can choose who opens", () => {
  const r = rng(9);
  for (let k = 0; k < 6; k++) {
    const st = { game: null, undo: [] };
    const g = GAME.start(st, players(6), r, k);
    assert.strictEqual(g.first, k); assert.strictEqual(g.cur, k);
    while (g.phase !== "end") { GAME.choose(st, null, r); GAME.answer(st, true); GAME.next(st); }
    assert.strictEqual(g.log[5].s, k, "the chosen opener's gift is still given last");
  }
});

/* Stand-ins: the MC lets someone else play while the current player is away (a customer visit). */
function playWithStandIns(n, r, rate, strategy = "random") {
  const st = { game: null, undo: [] };
  const g = GAME.start(st, players(n), r);
  let switches = 0;
  while (g.phase !== "end") {
    if (r() < rate) {
      const v = GAME.view(st);
      if (v.others.length) {
        const away = g.cur, pick = v.others[Math.floor(r() * v.others.length)];
        GAME.switchPlayer(st, pick.i); switches++;
        assert.strictEqual(g.cur, pick.i);
        assert.strictEqual(g.queue[0], away, "the person who was away waits at the front");
        assert.ok(GAME.view(st).pending.includes(g.ps[away].name));
        if (r() < 0.2) { GAME.undo(st); assert.strictEqual(g.cur, away, "undo brings the original player back"); GAME.switchPlayer(st, pick.i); }
        // the stand-in plays; then the person who was away comes next
        const left = g.ps.filter(p => !p.done);
        GAME.choose(st, strategy === "own" && !g.ps[g.cur].done ? g.ps[g.cur].num : left[Math.floor(r() * left.length)].num, r);
        assert.notStrictEqual(g.t, g.cur, "a stand-in never draws their own gift");
        GAME.answer(st, r() < .5);
        GAME.next(st, r);
        if (g.phase !== "end" && !g.ps[away].played) assert.strictEqual(g.cur, away, "the person who was away plays right after the stand-in");
        continue;
      }
    }
    const left = g.ps.filter(p => !p.done);
    GAME.choose(st, strategy === "own" && !g.ps[g.cur].done ? g.ps[g.cur].num : left[Math.floor(r() * left.length)].num, r);
    assert.notStrictEqual(g.t, g.cur, "nobody draws their own gift");
    GAME.answer(st, r() < .5);
    GAME.next(st, r);
  }
  return { g, switches };
}

test("stand-ins: thousands of games, everyone plays once, every gift once, nobody gets their own", () => {
  const r = rng(11);
  let total = 0;
  for (const n of [2, 3, 5, 12, 46, 64])
    for (const rate of [0.05, 0.2, 0.5])
      for (const strategy of ["random", "own"])
        for (let k = 0; k < 250; k++) {
          const { g, switches } = playWithStandIns(n, r, rate, strategy);
          total += switches;
          const log = g.log;
          assert.strictEqual(log.length, n);
          assert.deepStrictEqual(log.map(x => x.p).sort((a, b) => a - b), [...Array(n).keys()], "everyone plays once");
          assert.deepStrictEqual(log.map(x => x.s).sort((a, b) => a - b), [...Array(n).keys()], "every gift is given once");
          assert.ok(log.every(x => x.p !== x.s), "nobody receives their own gift");
        }
  assert.ok(total > 10000, "stand-ins were exercised: " + total);
});

test("stand-ins: the views still never name an upcoming Santa", () => {
  const r = rng(12);
  for (let k = 0; k < 100; k++) {
    const st = { game: null, undo: [] };
    const g = GAME.start(st, players(20), r);
    while (g.phase !== "end") {
      const v = GAME.view(st);
      if (v.others.length && r() < 0.3) GAME.switchPlayer(st, v.others[0].i);
      GAME.choose(st, null, r);
      checkView(st);
      GAME.answer(st, true); GAME.next(st, r);
    }
  }
});

test("switching is refused outside the pick step and for someone who already played", () => {
  const r = rng(13);
  const st = { game: null, undo: [] };
  const g = GAME.start(st, players(6), r);
  GAME.choose(st, null, r);
  assert.throws(() => GAME.switchPlayer(st, (g.cur + 1) % 6), /bước khác/);
  GAME.answer(st, true); GAME.next(st, r);
  const done = g.log[0].p;
  assert.throws(() => GAME.switchPlayer(st, done), /đã nhận quà/);
});

test("stand-ins: the elf still visits exactly 5 times in a 46-person game", () => {
  const r = rng(21);
  for (let k = 0; k < 1000; k++) {
    const st = { game: null, undo: [] };
    const g = GAME.start(st, players(46), r);
    let elves = 0;
    while (g.phase !== "end") {
      const v = GAME.view(st);
      if (v.others.length && r() < 0.15) GAME.switchPlayer(st, v.others[Math.floor(r() * v.others.length)].i);
      GAME.choose(st, null, r);
      if (g.from !== null) elves++;
      assert.notStrictEqual(g.t, g.cur);
      GAME.answer(st, true); GAME.next(st, r);
    }
    assert.strictEqual(elves, 5);
  }
});
