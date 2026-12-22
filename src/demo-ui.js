/* Demo page: a guided try-out. Nothing is sent to the server or saved. Needs game.js, shared.js, guest-ui.js. */
(function () {
var guide = $("#guide"), stage = $("#app");
var me = null, G = null, opened = false, left = 10, tm = null, turnsPlayed = 0;

/* Invented people only: the real suggestions must stay a surprise until the party. */
var DEMO_PEOPLE = [
  { ten: "Trần Văn Thử", emoji: ["🍵", "🧪", "✅"], why: "trà (Trần) + thí nghiệm (Thử) + đạt (Văn mẫu)" },
  { ten: "Lê Thị Mẫu", emoji: ["🍐", "📋", "🖼️"], why: "quả lê + biểu mẫu + mẫu tranh" }
];
var CAST = [
  { name: "Ông Già Noel", e: ["🎅", "🛷", "🎁"] },
  { name: "Bà Tuyết", e: ["⛄", "❄️", "🧣"] },
  { name: "Tuần Lộc Đỏ Mũi", e: ["🦌", "🔴", "👃"] },
  { name: "Chú Bánh Gừng", e: ["🍪", "🏃", "🍬"] },
  { name: "Cô Kẹo Gậy", e: ["🍭", "🎄", "💃"] }
];
function key(t) { return String(t).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[đĐ]/g, "d").toLowerCase().replace(/\s+/g, " ").trim(); }
function hash(t) { var h = 7; for (var i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) >>> 0; return h; }
var fake = {
  find: function (name) {
    return new Promise(function (ok) {
      setTimeout(function () {
        var p = DEMO_PEOPLE.find(function (x) { return key(x.ten) === key(name); });
        if (p) return ok({ kq: "co", ten: p.ten, emoji: p.emoji, why: p.why });
        var h = hash(key(name)), pool = EM.slice(), e = [];
        for (var i = 0; i < 3; i++) e.push(pool.splice((h >> (i * 7)) % pool.length, 1)[0]);
        ok({ kq: "co", ten: name.replace(/\s+/g, " ").trim(), emoji: e, why: "Bản dùng thử chọn emoji ngẫu nhiên. Ở bản thật, emoji được gợi ý theo đúng tên của bạn." });
      }, 450);
    });
  },
  confirm: function (name, emoji) {
    return new Promise(function (ok) {
      setTimeout(function () { var c = Math.floor(Math.random() * 64); ok({ ten: name, c: c, codename: GAME.codename(c), emoji: emoji }); }, 500);
    });
  }
};

var TOTAL = 6;
function setGuide(n, title, body) {
  guide.innerHTML = `<div class="dots" aria-hidden="true">${Array.from({ length: TOTAL }, (_, i) => `<i class="${i < n ? "on" : ""}"></i>`).join("")}</div>
  <p class="stepno">Bước ${n}/${TOTAL}</p><h2>${title}</h2><p>${body}</p>`;
}

/* ----- step 1 ----- */
function intro() {
  stopTimer();
  setGuide(1, "Mang quà đến bàn quà", "Từ 8:00, mang món quà của bạn đặt lên bàn quà chung. Quà không cần ghi tên. Trên bàn có mã QR: mở camera điện thoại và quét.");
  stage.innerHTML = `<section class="scene" aria-hidden="true">${GIFT}${QR}</section>
  <div class="acts"><button class="go" data-a="scan">${I("qr")} Thử quét mã QR</button></div>
  <p class="lead c">Đây là bản dùng thử. Bạn có thể bấm thoải mái, không có gì được lưu lại.</p>`;
  scrollTo(0, 0);
}

/* ----- steps 2 to 5: the real sign-up screens with a fake server ----- */
var GUIDE_FOR = {
  name: [2, "Nhập họ tên đầy đủ", "Gõ họ tên có dấu, giống như trong danh sách công ty. Ở đây bạn gõ tên bất kỳ cũng được, ví dụ: <b>Trần Văn Thử</b>."],
  found: [3, "Xem 3 emoji gợi ý", "Hệ thống gợi ý 3 emoji theo tên bạn, như một câu đố chữ. Bấm <b>Giữ 3 emoji này</b>, hoặc <b>Đổi emoji</b> để chọn theo ý thích."],
  pick: [3, "Đổi emoji theo ý bạn", "Chạm vào ô phía trên để bỏ emoji, chạm emoji bên dưới để thêm. Đủ 3 emoji thì bấm <b>Xong, xem lại</b>."],
  confirm: [4, "Xác nhận tham gia", "Kiểm tra tên và emoji rồi bấm <b>Xác nhận tham gia</b>. Chỉ khi xác nhận, tên bạn mới vào danh sách chơi."],
  done: [5, "Nhận mật danh bí mật", "Mỗi người có một mật danh. Ở bản thật, hãy <b>chụp màn hình</b> và giữ bí mật. Khi mật danh này hiện lên màn hình lúc 12:30, bạn là Secret Santa bước ra trao quà."]
};
/* A fresh element each time, so an earlier sign-up's listeners never fire again. */
function freshStage() { var f = stage.cloneNode(false); stage.replaceWith(f); stage = f; }
function signup() {
  freshStage();
  GuestUI(fake, {
    root: stage,
    onStep: function (step, s) { var g = GUIDE_FOR[step]; if (g) setGuide(g[0], g[1], g[2]); if (step === "done") me = s.res; },
    demoDone: function () { return `<div class="acts"><button class="go" data-a="play">Tiếp: chơi thử lúc 12:30 ${I("arrow")}</button></div>`; }
  });
}

/* ----- step 6: a small practice game ----- */
function startGame() {
  var used = {}; used[me.c] = 1;
  var players = [{ name: me.ten, c: me.c, e: me.emoji }].concat(CAST.map(function (p) {
    var c; do { c = Math.floor(Math.random() * 64); } while (used[c]); used[c] = 1;
    return { name: p.name, c: c, e: p.e };
  }));
  G = { game: null, undo: [] };
  GAME.start(G, players);
  G.game.elf = [2];  // in the demo the naughty elf always visits on turn 2
  turnsPlayed = 0; opened = false;
  game();
}
function v() { return GAME.view(G); }
function game() {
  stopTimer();
  var V = v(), you = me.ten;
  if (V.phase === "pick") {
    setGuide(6, "Chơi thử: chọn món quà", (V.turn === 1 ? `Hệ thống quay ngẫu nhiên người mở màn: <b>${esc(V.player)}</b>. ` : `Đến lượt <b>${esc(V.player)}</b>. `) + (V.player === you ? "Đó là bạn! " : "") + "Người đến lượt chọn một chiếc cúc áo có số, hoặc bấm Chọn ngẫu nhiên.");
    stage.innerHTML = `<div class="mini-turn"><p>${V.turn === 1 ? "Người mở màn" : "Đến lượt"}</p><h2>${esc(V.player)}</h2></div>
    <div class="mini-board">${V.board.map(b => b.used ? `<i aria-hidden="true"></i>` : `<button data-a="num" data-v="${b.n}" aria-label="Quà số ${b.n}" style="--b:${COL[(b.n - 1) * 3 % 8]}">${b.n}</button>`).join("")}</div>
    <div class="acts"><button class="btn" data-a="rand">${I("dice")} Chọn ngẫu nhiên</button></div>`;
  } else if (V.phase === "clue") {
    setGuide(6, "Chơi thử: đoán Secret Santa", opened ? `Bạn có <b>10 giây</b> và <b>một lần đoán</b>: 3 emoji này là của ai? Nói to tên người đó, rồi MC bấm Đoán đúng hoặc Chưa đúng.` : `Màn hình hiện mật danh của Secret Santa. MC bấm mở 3 emoji và bắt đầu đếm 10 giây.`);
    stage.innerHTML = `<p class="c lead" style="margin:0 0 12px"><b>${esc(V.player)}</b> nhận món quà số <b>${V.num}</b></p>
    <section class="card c" style="margin-top:0">${av(V.c)}<h2>${codeHTML(V.c)}</h2>
    ${opened ? `<div class="em">${V.emojis.map(x => `<span>${esc(x)}</span>`).join("")}</div>
      <div class="timer"><span id="sec">${left}</span><span class="pips">${Array.from({ length: 10 }, (_, i) => `<i class="${i < left ? "" : "x"}"></i>`).join("")}</span></div>`
      : `<div class="em hide"><span>?</span><span>?</span><span>?</span></div>`}</section>
    <div class="acts">${opened ? `<button class="go" data-a="win">${I("check")} Đoán đúng</button><button class="btn" data-a="lose">${I("x")} Chưa đúng</button>`
      : `<button class="go" data-a="open">${I("eye")} Mở 3 emoji và đếm 10 giây</button>`}</div>
    <p class="lead">Gợi ý: còn ${V.suspects.length} người chưa trao quà: ${V.suspects.map(esc).join(", ")}.</p>`;
    if (opened && left === 10) startTimer();
    if (V.from != null && !G.elfShown) { G.elfShown = true; showElf(V); }
  } else if (V.phase === "reveal") {
    var mine = V.santa === you;
    setGuide(6, "Chơi thử: Secret Santa lộ diện", mine ? "Đó là bạn! Ở bữa tiệc, bạn bước lên trao quà và trở thành người chơi tiếp theo." : `Dù đoán đúng hay chưa, Secret Santa <b>${esc(V.santa)}</b> bước lên trao quà, rồi trở thành người chơi tiếp theo. Đoán đúng được thêm một món quà nhỏ.`);
    stage.innerHTML = `<h2 class="c gold">${V.win ? "Chính xác!" : "Secret Santa lộ diện!"}</h2>
    <section class="card c">${av(V.c)}<p class="k">${codeHTML(V.c)} chính là</p><h2 class="big">${esc(V.santa)}</h2></section>
    <p class="lead c">Mời ${esc(V.santa)} lên trao quà cho ${esc(V.player)}.</p>
    <div class="acts">${turnsPlayed >= 2 && !V.final ? `<button class="go" data-a="finish">Tôi hiểu rồi ${I("check")}</button><button class="btn" data-a="next">Chơi tiếp lượt nữa</button>`
      : `<button class="go" data-a="next">${V.final ? "Kết thúc" : `Đến lượt ${esc(V.santa)} ${I("arrow")}`}</button>`}</div>`;
  } else summary();
  scrollTo(0, 0);
}
function showElf(V) {
  SFX.elf();
  $("#ov").innerHTML = `<div class="elf" role="dialog" aria-modal="true" aria-labelledby="elft"><div>${ELF}<h2 id="elft">Yêu tinh nghịch ngợm đã tráo số!</h2>
  <p class="swap"><s>${V.from}</s> ${I("arrow")} ${V.num}</p><p>Cả buổi chơi, yêu tinh sẽ lẻn vào tráo số 5 lần. Bạn nhận món quà yêu tinh chọn.</p>
  <button class="go" data-a="elfok">Nhận quà số ${V.num}</button></div></div>`;
  $("#ov button").focus();
}
function stopTimer() { clearInterval(tm); tm = null; }
function startTimer() {
  stopTimer();
  tm = setInterval(function () {
    left--; SFX.tick(left);
    if (left <= 0) { left = 0; stopTimer(); SFX.out(); }
    var s = $("#sec"); if (!s) return stopTimer();
    s.textContent = left || "Hết giờ!";
    document.querySelectorAll(".pips i").forEach(function (x, i) { x.className = i < left ? "" : "x"; });
  }, 1000);
}
function summary() {
  stopTimer();
  setGuide(6, "Bạn đã sẵn sàng!", "Tóm tắt những việc cần làm trong ngày:");
  stage.innerHTML = `<ol class="recap">
  <li><b>Từ 8:00</b>Mang quà đặt lên bàn quà chung và quét mã QR trên bàn.</li>
  <li><b>Xác nhận tham gia</b>Nhập họ tên, giữ hoặc đổi 3 emoji gợi ý, rồi bấm xác nhận.</li>
  <li><b>Chụp màn hình mật danh</b>Giữ bí mật, không kể cho ai.</li>
  <li><b>12:30</b>Có mặt lúc trò chơi bắt đầu. Khi mật danh của bạn hiện lên, bước ra trao quà.</li>
  <li><b>Khi đến lượt bạn</b>Chọn một cúc áo, xem 3 emoji và đoán Secret Santa trong 10 giây.</li></ol>
  <div class="acts"><button class="btn" data-a="replay">${I("restart")} Chơi thử lại từ đầu</button></div>
  <p class="lead c">Bản dùng thử không đăng ký thật. Hãy quét mã QR trên bàn quà để xác nhận tham gia.</p>`;
}

var GIFT = `<svg class="gift" viewBox="0 0 120 120"><rect x="16" y="50" width="88" height="58" rx="6" fill="#0f4a3c"/><rect x="10" y="34" width="100" height="22" rx="6" fill="#16604f"/><rect x="52" y="34" width="16" height="74" fill="#ffc94a"/><path d="M60 34C48 10 24 16 34 30c4 5 26 4 26 4zm0 0c12-24 36-18 26-4-4 5-26 4-26 4z" fill="#ffc94a"/></svg>`;
var QR = `<svg class="qrpic" viewBox="0 0 120 120"><rect width="120" height="120" rx="14" fill="#fffaf2"/><g fill="#34110f"><path d="M14 14h32v32H14zM22 22v16h16V22zM74 14h32v32H74zM82 22v16h16V22zM14 74h32v32H14zM22 82v16h16V82z"/><path d="M27 27h6v6h-6zM87 27h6v6h-6zM27 87h6v6h-6zM56 14h8v8h-8zM56 30h8v14h-8zM56 56h8v8h-8zM70 56h12v8H70zM90 56h16v8H90zM74 74h8v8h-8zM90 74h16v8H90zM74 90h16v8H74zM98 90h8v16h-8zM56 74h8v32h-8z"/></g></svg>`;

var ACT = {
  scan() { signup(); scrollTo(0, 0); },
  play() { startGame(); },
  num(n) { GAME.choose(G, +n); opened = false; left = 10; turnsPlayed++; if (v().from == null) SFX.pick(); game(); },
  rand() { GAME.choose(G, null); opened = false; left = 10; turnsPlayed++; if (v().from == null) SFX.pick(); game(); },
  open() { opened = true; left = 10; SFX.open(); game(); },
  win() { GAME.answer(G, true); SFX.win(); game(); },
  lose() { GAME.answer(G, false); SFX.lose(); game(); },
  next() { GAME.next(G); opened = false; game(); },
  elfok() { $("#ov").innerHTML = ""; },
  finish: summary,
  replay() { me = null; intro(); }
};
document.addEventListener("click", function (e) {
  var b = e.target.closest("[data-a]");
  if (b && !b.disabled && ACT[b.dataset.a]) { e.preventDefault(); e.stopPropagation(); ACT[b.dataset.a](b.dataset.v); }
}, true);
intro();
})();
