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
