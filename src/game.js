/* Game rules for Operation Secret Santa. Pure logic, no I/O.
 * Used by the MC screen (the real event) and by the demo page. The database only stores the result.
 * Phases: setup -> pick -> clue -> reveal -> pick ... -> end
 */
var GAME = (function () {
  // The order of these lists decides every codename. Never reorder them.
  var SHAPES = ["Cúc Áo", "Cuộn Chỉ", "Găng Tay", "Mũ Len", "Cuộn Len", "Thước Dây", "Chiếc Nơ", "Chiếc Vớ"];
  var MOODS = ["Nhí Nhảnh", "Bí Ẩn", "Hảo Ngọt", "Mơ Mộng", "Lém Lỉnh", "Ngủ Nướng", "Hay Cười", "Tinh Nghịch"];
  var CODENAMES = 64;
  var UNDO_LIMIT = 40;

  function fail(msg) { var e = new Error(msg); e.name = "GameError"; throw e; }
  function codename(c) { return "Điệp viên " + SHAPES[c >> 3] + " " + MOODS[c & 7]; }
  function pickOne(a, rnd) { return a[Math.floor(rnd() * a.length)]; }
  function shuffle(a, rnd) {
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function elfCount(n) { return Math.min(5, Math.max(0, Math.floor((n - 2) / 3))); }
  /* One random turn in each of k equal sections of turns 2 .. n-2. */
  function elfTurns(n, rnd) {
    var k = elfCount(n), lo = 2, hi = n - 2, out = [];
    for (var i = 0; i < k; i++) {
      var w = (hi - lo + 1) / k, a = lo + Math.floor(i * w), b = lo + Math.floor((i + 1) * w);
      out.push(a + Math.floor(rnd() * (b - a)));
    }
    return out;
  }

  /* players: [{name, c, e:[3], why?, dept?}] (present players only). */
  /* first: index of the player who opens the game, or undefined for a random one. */
  function start(st, players, rnd, first) {
    rnd = rnd || Math.random;
    if (st.game) fail("Trò chơi đang diễn ra.");
    var n = players.length;
    if (n < 2) fail("Cần ít nhất 2 người có mặt để bắt đầu.");
    var nums = shuffle(players.map(function (_, i) { return i + 1; }), rnd);
    if (!(first >= 0 && first < n)) first = Math.floor(rnd() * n);
    st.game = {
      ps: players.map(function (p, i) {
        return { name: p.name, c: p.c, e: p.e.slice(), why: p.why || "", dept: p.dept || "", num: nums[i], done: false };
      }),
      first: first, cur: first, turn: 1, elf: elfTurns(n, rnd),
      phase: "pick", log: [], t: null, from: null
    };
    st.undo = [];
    return st.game;
  }

  function need(st, phase) {
    var g = st.game;
    if (!g || g.phase !== phase) fail("Màn hình đã chuyển sang bước khác. Hãy xem lại màn hình.");
    return g;
  }
  /* Players' names and emojis never change during a game, and the log only grows,
     so a snapshot needs only the numbers, the done flags and the pointers. */
  function snapshot(st) {
    var g = st.game;
    st.undo.push({
      nums: g.ps.map(function (p) { return p.num; }),
      done: g.ps.map(function (p) { return p.done ? 1 : 0; }),
      cur: g.cur, turn: g.turn, phase: g.phase, t: g.t, from: g.from, logLen: g.log.length
    });
    if (st.undo.length > UNDO_LIMIT) st.undo.splice(0, st.undo.length - UNDO_LIMIT);
  }

  function choose(st, num, rnd) {
    rnd = rnd || Math.random;
    var g = need(st, "pick"), ps = g.ps;
    var left = [], i;
    for (i = 0; i < ps.length; i++) if (!ps[i].done) left.push(i);
    var ok = left.length > 1 ? left.filter(function (j) { return j !== g.first; }) : left;
    if (num == null) num = ps[pickOne(ok, rnd)].num;
    var target = null;
    for (i = 0; i < left.length; i++) if (ps[left[i]].num === num) target = left[i];
    if (target === null) fail("Món quà số này đã được mở rồi. Hãy chọn số khác.");
    snapshot(st);
    var others = ok.filter(function (j) { return j !== target; });
    g.from = null;
    if (g.elf.indexOf(g.turn) >= 0 && others.length) {
      // The naughty elf swaps the pick for another available gift and shows both numbers.
      g.from = num;
      target = pickOne(others, rnd);
    } else if (ok.indexOf(target) < 0) {
      // The first player's gift must be the last one given: swap numbers silently.
      var other = pickOne(ok, rnd), t = ps[other].num;
      ps[other].num = ps[target].num; ps[target].num = t;
      target = other;
    }
    g.t = target;
    g.phase = "clue";
    return g;
  }

  function answer(st, win) {
    var g = need(st, "clue");
    snapshot(st);
    g.ps[g.t].done = true;
    g.log.push({ p: g.cur, s: g.t, win: !!win });
    g.phase = "reveal";
    return g;
  }

  function next(st) {
    var g = need(st, "reveal");
    snapshot(st);
    if (g.log.length === g.ps.length) g.phase = "end";
    else { g.cur = g.t; g.turn++; g.t = null; g.from = null; g.phase = "pick"; }
    return g;
  }

  function undo(st) {
    if (!st.game || !st.undo.length) fail("Không còn bước nào để quay lại.");
    var s = st.undo.pop(), g = st.game;
    g.ps.forEach(function (p, i) { p.num = s.nums[i]; p.done = !!s.done[i]; });
    g.cur = s.cur; g.turn = s.turn; g.phase = s.phase; g.t = s.t; g.from = s.from;
    g.log.length = s.logLen;
  }

  function reset(st) { st.game = null; st.undo = []; }

  /* Name matching: no accents, no case, single spaces; a nickname in brackets is matched separately. */
  function plain(t) {
    return String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[đĐ]/g, "d")
      .toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
  }
  function nameKey(t) { return plain(String(t || "").replace(/\([^)]*\)/g, " ")); }
  function nameAlias(t) { var m = String(t || "").match(/\(([^)]+)\)/); return m ? plain(m[1]) : ""; }

  /* Only what the current screen needs. Never the number-to-person mapping,
     the elf turns, or which gift belongs to the first player. */
  function view(st) {
    var g = st.game;
    if (!g) return { phase: "setup" };
    var ps = g.ps, n = ps.length;
    var v = {
      phase: g.phase, total: n, given: g.log.length,
      wins: g.log.filter(function (x) { return x.win; }).length,
      canUndo: st.undo.length > 0
    };
    if (g.phase === "pick") {
      var used = {};
      ps.forEach(function (p) { if (p.done) used[p.num] = 1; });
      v.turn = g.turn; v.player = ps[g.cur].name; v.last = g.log.length === n - 1;
      v.board = [];
      for (var k = 1; k <= n; k++) v.board.push({ n: k, used: !!used[k] });
    } else if (g.phase === "clue") {
      var s = ps[g.t];
      v.turn = g.turn; v.player = ps[g.cur].name; v.num = s.num; v.from = g.from;
      v.c = s.c; v.codename = codename(s.c); v.emojis = s.e.slice(); v.dept = s.dept;
      v.suspects = ps.filter(function (p, i) { return !p.done && i !== g.cur; })
        .map(function (p) { return p.name; }).sort(function (a, b) { return a.localeCompare(b, "vi"); });
    } else if (g.phase === "reveal") {
      var r = ps[g.t];
      v.turn = g.turn; v.player = ps[g.cur].name; v.santa = r.name; v.c = r.c; v.codename = codename(r.c);
      v.emojis = r.e.slice(); v.why = r.why; v.win = g.log[g.log.length - 1].win; v.final = g.log.length === n;
    } else {
      v.log = g.log.map(function (x) { return { santa: ps[x.s].name, player: ps[x.p].name, win: x.win }; });
    }
    return v;
  }

  return {
    SHAPES: SHAPES, MOODS: MOODS, CODENAMES: CODENAMES, codename: codename, elfCount: elfCount, elfTurns: elfTurns,
    nameKey: nameKey, nameAlias: nameAlias, start: start, choose: choose, answer: answer, next: next, undo: undo, reset: reset, view: view, shuffle: shuffle
  };
})();
if (typeof module !== "undefined") module.exports = GAME;
