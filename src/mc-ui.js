/* MC page: the server owns the game; this page shows it and sends actions. Needs game.js and shared.js. */
(function () {
var V = null, busy = false, arm = false, armT = null, msg = "";
var opened = null, left = 10, tm = null, spinning = false, lastKey = "", hintFor = null, poll = null;
var elfSeen = new Set(), onQueue = Promise.resolve();
var PASS_KEY = "oss-mc";
var pass = "";
try { pass = sessionStorage.getItem(PASS_KEY) || ""; } catch (e) {}

function toast(t, ms) { var e = $("#toast"); e.textContent = t; e.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(function () { e.hidden = true; }, ms || 4200); }

/* The database keeps the confirmations and the saved game; the rules run here (src/game.js).
   Every step is saved with a version number, so two open MC screens cannot overwrite each other. */
var D = null, S = null, ver = 0;
function setupView() {
  var abs = new Set(S.absent || []);
  var players = D.players.map(function (p) { return { id: p.id, name: p.name, on: !abs.has(p.id) }; });
  return { phase: "setup", players: players, present: players.filter(function (p) { return p.on; }).length, waiting: D.waiting, listTotal: D.listTotal };
}
function computeView() { V = S.game ? GAME.view(S) : setupView(); }
async function load(p) {
  D = await api("mc_load", { p_pass: p || pass });
  S = D.state || {}; S.absent = S.absent || []; S.undo = S.undo || []; S.game = S.game || null;
  ver = D.version; computeView();
}
var LOCAL = {
  vang(st, du) { if (st.game) throw new Error("Trò chơi đang diễn ra."); var i = st.absent.indexOf(du.id); if (i >= 0) st.absent.splice(i, 1); else st.absent.push(du.id); },
  batDau(st) {
    var abs = new Set(st.absent);
    var ps = D.players.filter(function (p) { return !abs.has(p.id); }).map(function (p) { return { name: p.name, c: p.c, e: p.e, why: p.why, dept: p.dept }; });
    GAME.start(st, ps);
    return { spin: ps.map(function (p) { return p.name; }) };
  },
  chon(st, du) { GAME.choose(st, du.num == null ? null : +du.num); },
  tra(st, du) { GAME.answer(st, !!du.win); },
  tiep(st) { GAME.next(st); },
  lui(st) { GAME.undo(st); },
  lamLai(st, du) { if (du.confirm !== true) throw new Error("Hãy bấm lần nữa để xác nhận."); GAME.reset(st); }
};
async function call(viec, du) {
  if (busy) return null;
  busy = true; document.body.setAttribute("aria-busy", "true");
  try {
    if (viec === "batDau") await load();  // pick up the latest confirmations first
    var next = JSON.parse(JSON.stringify(S));
    var extra = LOCAL[viec](next, du || {}) || {};
    ver = await api("mc_save", { p_pass: pass, p_state: next, p_version: ver });
    S = next; computeView();
    return extra;
  } catch (e) {
    toast(e.message || "Có lỗi. Hãy thử lại.");
    if (/mật khẩu/.test(e.message || "")) logout();
    else if (e.name !== "GameError") { try { await load(); } catch (x) {} render(); }
    return null;
  } finally { busy = false; document.body.removeAttribute("aria-busy"); }
}
async function refresh(quiet) {
  try { await load(); render(); }
  catch (e) { if (!quiet) toast(e.message || "Chưa kết nối được. Kiểm tra mạng rồi thử lại.", 7000); if (/mật khẩu/.test(e.message || "")) logout(); }
}
function logout() { pass = ""; try { sessionStorage.removeItem(PASS_KEY); } catch (e) {} V = null; gate(""); }

/* ----- password gate ----- */
function gate(err) {
  clearInterval(poll);
  $("#bar").innerHTML = `<div class="brand">${av(9, "")}<span>Operation Secret Santa</span></div>`;
  $("#app").innerHTML = `<div class="stage"><div class="gate"><form id="gatef" class="card" novalidate>${I("lock", "i big")}
  <h1>Màn hình MC</h1><p>Nhập mật khẩu MC để điều khiển trò chơi.</p>
  <input id="pw" type="password" aria-label="Mật khẩu MC" autocomplete="current-password" placeholder="Mật khẩu">
  <p class="err" role="status">${esc(err || "")}</p><button class="go" type="submit">Vào màn hình MC</button></form></div></div>`;
  $("#pw").focus();
}
async function login() {
  var v = $("#pw").value;
  if (!v) { $(".gate .err").textContent = "Bạn chưa nhập mật khẩu."; return; }
  $(".gate .go").disabled = true; $(".gate .go").textContent = "Đang kiểm tra…";
  try {
    await load(v);
    pass = v; try { sessionStorage.setItem(PASS_KEY, v); } catch (e) {}
    startPoll(); render();
  } catch (e) { gate(e.message); }
}
/* While on the start screen, pick up new confirmations every 15 seconds. */
function startPoll() {
  clearInterval(poll);
  poll = setInterval(function () { if (V && V.phase === "setup" && !busy && !spinning && !$("dialog[open]")) refresh(true); }, 15000);
}

/* ----- host bar ----- */
function bar() {
  var g = V && V.phase !== "setup";
  var turn = g ? (V.phase === "reveal" || V.phase === "end" ? V.given : V.given + 1) : 0;
  $("#bar").innerHTML = `<div class="brand">${av(9, "")}<span>Operation Secret Santa</span></div>
  ${g ? `<span class="stat">Lượt <b>${turn}/${V.total}</b> · Đoán đúng <b>${V.wins}</b></span>
  <button class="tool" data-a="undo" ${V.canUndo ? "" : "disabled"} title="Quay lại một bước">${I("undo")}Quay lại</button>` : `<button class="tool" data-a="qr">${I("qr")}Mã QR</button>`}
  <button class="tool icon" data-a="sound" aria-pressed="${SOUND.on}" title="${SOUND.on ? "Tắt âm thanh" : "Bật âm thanh"}" aria-label="${SOUND.on ? "Tắt âm thanh" : "Bật âm thanh"}">${I(SOUND.on ? "on" : "off")}</button>
  ${g ? `<button class="tool ${arm ? "armed" : ""}" data-a="reset">${I("restart")}${arm ? "Bấm lần nữa để xóa ván này" : "Chơi lại từ đầu"}</button>` : ""}`;
}

/* ----- screens ----- */
var RULES = () => `<details class="rules"><summary>Luật chơi (MC đọc cho mọi người)</summary><ol>
<li>Hệ thống quay ngẫu nhiên một người mở màn.</li>
<li>Người chơi chọn một chiếc cúc áo có số, hoặc bấm chọn ngẫu nhiên.</li>
<li>Màn hình hiện mật danh và 3 emoji của Secret Santa. Bạn có 10 giây và một lần đoán.</li>
<li>Đoán đúng: Secret Santa bước ra trao quà, bạn nhận thêm một món quà nhỏ.</li>
<li>Đoán chưa đúng: Secret Santa lộ diện và vẫn trao quà cho bạn.</li>
<li>Secret Santa vừa trao quà là người chơi tiếp theo.</li>
<li>Coi chừng yêu tinh nghịch ngợm! Cả buổi chơi nó sẽ lẻn vào tráo số ${GAME.elfCount(V.present || 0)} lần.</li></ol></details>`;

function setup() {
  var ps = V.players, waiting = V.waiting || [];
  var waitBox = V.listTotal ? `<details class="waiting"><summary>Chưa xác nhận: ${waiting.length}/${V.listTotal} người trong danh sách</summary><p>${waiting.length ? waiting.map(esc).join(", ") : "Mọi người trong danh sách đã xác nhận."}</p></details>` : "";
  var head = `<div class="setup-head"><div><h1>Operation Secret Santa</h1><p class="sub">Bí mật ở Xưởng May Giáng Sinh</p></div>
  ${ps.length ? `<div><p class="count"><span>${V.present}</span> điệp viên có mặt</p><button class="go big" data-a="start" data-primary ${V.present < 2 ? "disabled" : ""}>${I("spin")}Quay chọn người mở màn</button></div>` : ""}</div>${line()}`;
  if (!ps.length) return `<div class="stage">${head}<div class="empty"><div class="card"><h2>Chưa có ai xác nhận tham gia</h2>
  <p>Mọi người quét mã QR trên bàn quà, nhập họ tên và xác nhận. Danh sách ở đây tự cập nhật mỗi 15 giây.</p>
  <div class="row"><button class="go" data-a="qr" data-primary>${I("qr")}Hiện mã QR</button><button class="btn" data-a="add">${I("plus")}Thêm người</button></div></div></div>${waitBox}</div>`;
  return `<div class="stage">${head}
  <div class="setup-tools"><button class="btn" data-a="refresh">${I("refresh")}Làm mới</button><button class="btn" data-a="add">${I("plus")}Thêm người đến muộn</button>
  <span class="live">${ps.length} người đã xác nhận · tự cập nhật</span>${msg ? `<span role="status">${esc(msg)}</span>` : ""}<span class="hint">Bấm vào tên người vắng mặt để bỏ ra.</span></div>
  <div class="names" role="group" aria-label="Danh sách điệp viên">${ps.map(p => `<button data-a="on" data-v="${esc(p.id)}" aria-pressed="${p.on}">${esc(p.name)}</button>`).join("")}</div>
  ${waitBox}${RULES()}</div>`;
}

function pick() {
  var label = V.turn === 1 ? "Người mở màn" : V.last ? "Món quà cuối cùng thuộc về" : "Đến lượt";
  return `<div class="stage"><div class="turn"><div><p>${label}</p><h1>${esc(V.player)}</h1></div>
  <button class="go big" data-a="rand" data-primary>${I("dice")}Chọn ngẫu nhiên</button></div>
  <div class="board" id="board" role="group" aria-label="Chọn món quà">${V.board.map(b => b.used ? `<i aria-hidden="true"></i>` : `<button data-a="num" data-v="${b.n}" aria-label="Quà số ${b.n}" style="--b:${COL[(b.n - 1) * 3 % 8]}">${b.n}</button>`).join("")}</div></div>`;
}

function clueKey() { return V.turn + "-" + V.num; }
function clue() {
  var open = opened === clueKey();
  var hint = V.dept ? (hintFor === clueKey() ? `<p class="hinttext">Gợi ý: ${esc(V.dept)}</p>` : `<button class="hintbtn" data-a="hint">${I("hint")}Gợi ý bộ phận</button>`) : "";
  return `<div class="stage"><div class="clue"><p class="for"><b>${esc(V.player)}</b> nhận món quà số <b>${V.num}</b></p>
  <div class="card"><div class="who-row">${av(V.c)}<h2>${codeHTML(V.c)}</h2></div>
  ${open ? `<div class="em open">${V.emojis.map(x => `<span>${esc(x)}</span>`).join("")}</div>
    <div class="timer${left < 4 ? " hurry" : ""}" aria-hidden="true"><span class="sec${left ? "" : " out"}" id="sec">${left || "Hết giờ!"}</span><span class="pips">${[...Array(10)].map((_, i) => `<i class="${i < left ? "" : "x"}"></i>`).join("")}</span></div>
    <div class="answer"><button class="go" data-a="win" data-primary>${I("check")}Đoán đúng</button><button class="go light" data-a="lose">${I("x")}Chưa đúng</button></div>
    <div class="hintrow">${hint}</div>`
    : `<div class="em hide" aria-label="3 emoji đang ẩn"><span>?</span><span>?</span><span>?</span></div>
    <button class="go big" data-a="open" data-primary>${I("eye")}Mở 3 emoji và đếm 10 giây</button>`}
  </div>
  <details class="suspects"><summary>Những ai còn trong vòng nghi vấn? (${V.suspects.length})</summary><div class="list"><b>Còn ${V.suspects.length} người chưa trao quà</b>${V.suspects.map(esc).join(", ")}</div></details>
  </div></div>`;
}

function reveal() {
  return `<div class="stage"><div class="reveal"><h2>${V.win ? "Chính xác!" : "Secret Santa lộ diện!"}</h2>
  <div class="card">${av(V.c)}<p>${codeHTML(V.c)} chính là</p><div class="name display">${esc(V.santa)}</div>
  <div class="mini" aria-hidden="true">${V.emojis.map(x => `<span>${esc(x)}</span>`).join("")}</div>${V.why ? `<p class="why">Giải mã: ${esc(V.why)}</p>` : ""}</div>
  <p class="say">Mời <b>${esc(V.santa)}</b> lên trao quà cho <b>${esc(V.player)}</b>.${V.win ? ` ${esc(V.player)} nhận thêm một món quà nhỏ!` : ""}</p>
  <button class="go big" data-a="next" data-primary>${V.final ? `${I("gift")}Kết thúc chiến dịch` : `Đã trao quà, đến lượt ${esc(V.santa)}${I("arrow")}`}</button></div></div>`;
}

function end() {
  return `<div class="stage"><div class="end"><h1>Chiến dịch thành công!</h1>${line()}
  <p class="sum">${V.total} món quà đã đến tay chủ nhân. <b>${V.wins}</b> người đoán đúng Secret Santa.</p><h2>Giáng Sinh an lành!</h2>
  <details><summary>Xem lại ai tặng quà cho ai</summary><ol class="log">${V.log.map((x, i) => `<li><span>${i + 1}.</span><span><b>${esc(x.santa)}</b> tặng ${esc(x.player)}${x.win ? ` <span class="win">đoán đúng</span>` : ""}</span></li>`).join("")}</ol></details></div></div>`;
}

function render() {
  if (!V) return;
  bar();
  if (spinning) return;
  var y = $("#app").scrollTop;
  $("#app").innerHTML = { setup, pick, clue, reveal, end }[V.phase]();
  if (V.phase === "pick") fitBoard();
  var key = V.phase + ":" + (V.turn || "") + ":" + (V.given || 0);
  if (key !== lastKey) {
    lastKey = key;
    var b = $("[data-primary]"); if (b && !$("dialog[open]")) b.focus({ preventScroll: true });
  } else $("#app").scrollTop = y;
  if (V.phase === "clue" && V.from != null && !elfSeen.has(clueKey())) showElf();
}

function fitBoard() {
  var b = $("#board"); if (!b) return;
  var n = b.children.length, W = b.clientWidth, H = b.clientHeight, g = Math.max(8, Math.min(16, W / 80));
  var best = 0, cols = 1;
  for (var c = 1; c <= n; c++) { var r = Math.ceil(n / c), s = Math.min((W - (c - 1) * g) / c, (H - (r - 1) * g) / r); if (s > best) { best = s; cols = c; } }
  best = Math.max(36, Math.min(Math.floor(best), 130));
  b.style.setProperty("--cols", cols); b.style.setProperty("--s", best + "px"); b.style.setProperty("--g", g + "px");
}
addEventListener("resize", function () { if (V && V.phase === "pick") fitBoard(); });

function showElf() {
  elfSeen.add(clueKey()); SFX.elf();
  $("#ov").innerHTML = `<div class="elf" role="dialog" aria-modal="true" aria-labelledby="elft"><div>${ELF}<h1 id="elft">Yêu tinh nghịch ngợm đã tráo số!</h1>
  <div class="swap"><s>${V.from}</s>${I("arrow")}<span>${V.num}</span></div><p>Hi hi! Món quà này vui hơn đó.</p>
  <button class="go big" data-a="elfok">Nhận quà số ${V.num}</button></div></div>`;
  $("#ov button").focus();
}

/* ----- countdown ----- */
function stopTimer() { clearInterval(tm); tm = null; }
function startTimer() {
  stopTimer(); left = 10;
  tm = setInterval(function () {
    left--; SFX.tick(left);
    if (left <= 0) { left = 0; stopTimer(); SFX.out(); }
    var s = $("#sec"); if (!s) return stopTimer();
    s.textContent = left || "Hết giờ!"; s.classList.toggle("out", !left);
    $(".timer").classList.toggle("hurry", left < 4);
    document.querySelectorAll(".pips i").forEach(function (x, i) { x.className = i < left ? "" : "x"; });
  }, 1000);
}

/* ----- spin for the first player ----- */
function spin(names, target) {
  spinning = true; bar();
  $("#app").innerHTML = `<div class="stage"><div class="spin" aria-live="off"><p>Người mở màn là…</p><div class="who display" id="who"></div>${line()}</div></div>`;
  var steps = REDUCE ? 6 : 26, k = 0;
  var it = setInterval(function () {
    k++; var done = k >= steps, w = $("#who");
    if (w) w.textContent = done ? target : names[Math.floor(Math.random() * names.length)];
    beep(300 + k * 12, .06);
    if (done) { clearInterval(it); SFX.first(); if (w) w.setAttribute("aria-live", "polite"); setTimeout(function () { spinning = false; render(); }, 1600); }
  }, REDUCE ? 220 : 90);
}

/* ----- dialogs ----- */
function dialog(html, wide) {
  $("#ov").innerHTML = `<dialog id="dlg" class="${wide ? "wide" : ""}">${html}</dialog>`;
  var d = $("#dlg"); d.showModal(); d.addEventListener("close", function () { $("#ov").innerHTML = ""; });
}
var add = { e: [] };
function addDialog() {
  add = { e: [] };
  dialog(`<form class="dlg" id="addf" novalidate><h2>Thêm người tham gia</h2>
  <p class="note">Dành cho người chưa quét mã QR. Màn hình có thể đang chiếu: mật danh chỉ hiện khi bạn bấm xem.</p>
  <label for="an">Họ và tên đầy đủ</label><input id="an" maxlength="60" autocomplete="off">
  <label for="ae">3 emoji <span style="font-weight:400;color:var(--muted)">(để trống nếu người này có trong danh sách: dùng emoji gợi ý)</span></label>
  <input id="ae" autocomplete="off" placeholder="Gõ, dán, hoặc chọn bên dưới (Windows + . mở bảng emoji)">
  <div class="slots" id="aslots"></div>
  <div class="pick">${EM.map(x => `<button type="button" data-a="aem" data-v="${x}" aria-label="${x}">${x}</button>`).join("")}</div>
  <p class="err" id="aerr" role="status"></p>
  <div class="acts"><button type="button" class="btn" data-a="close">Hủy</button><button class="go" type="submit">Thêm vào danh sách</button></div></form>`);
  aslots(); $("#an").focus();
}
function aslots() { $("#aslots").innerHTML = [0, 1, 2].map(i => add.e[i] ? `<span>${esc(add.e[i])}</span>` : `<span class="empty">${i + 1}</span>`).join("") + (add.e.length ? `<button type="button" class="btn" data-a="aclear" style="margin-left:auto">Xóa emoji</button>` : ""); }
function aAdd(x) { if (add.e.length < 3 && add.e.indexOf(x) < 0) { add.e.push(x); aslots(); } }
async function addSubmit() {
  var name = $("#an").value.trim(), err = $("#aerr");
  if (!name) { err.textContent = "Bạn chưa nhập họ tên."; $("#an").focus(); return; }
  if (add.e.length && add.e.length < 3) { err.textContent = `Cần đủ 3 emoji (còn thiếu ${3 - add.e.length}), hoặc để trống.`; return; }
  err.textContent = "Đang thêm…";
  var r;
  try { if (busy) return; busy = true; r = await api("mc_add", { p_pass: pass, p_key: GAME.nameKey(name) || GAME.nameAlias(name), p_name: name, p_emoji: add.e }); await load(); }
  catch (e) { err.textContent = e.message; return; }
  finally { busy = false; }
  var a = r; msg = `Đã thêm ${a.ten}.`; render();
  $("#dlg").innerHTML = `<div class="dlg"><h2>Đã thêm ${esc(a.ten)}</h2>
  <p class="note">Hãy cho ${esc(a.ten)} xem mật danh riêng, không chiếu lên màn hình. Nhớ chụp màn hình lại.</p>
  <button class="btn" data-a="peek">${I("eye")}Hiện mật danh</button>
  <div class="secret" id="sec2" hidden>${av(a.c)}<h3>${codeHTML(a.c)}</h3><div class="em">${a.emoji.map(x => `<span>${esc(x)}</span>`).join("")}</div></div>
  <div class="acts"><button class="go" data-a="close">Xong</button></div></div>`;
}
function qrSvg(text) {
  var q = qrcode(0, "M"); q.addData(text); q.make();
  return q.createSvgTag({ cellSize: 6, margin: 2, scalable: true });
}
function qrDialog() {
  var u = new URL("./", location.href).href, demo = new URL("demo.html", location.href).href;
  dialog(`<div class="dlg"><h2>Mã QR cho bàn quà</h2><p class="note noprint">In trang này (Ctrl + P) hoặc chụp màn hình để đặt lên bàn quà.</p>
  <div class="qrs"><figure><div class="code">${qrSvg(u)}</div><figcaption>Quét để xác nhận tham gia</figcaption><p class="url">${esc(u)}</p></figure>
  <figure><div class="code">${qrSvg(demo)}</div><figcaption>Chơi thử trước (bản dùng thử)</figcaption><p class="url">${esc(demo)}</p></figure></div>
  <div class="acts noprint"><button class="btn" data-a="print">In</button><button class="go" data-a="close">Xong</button></div></div>`, true);
}

/* ----- actions ----- */
function pressed(b) { if (b) b.classList.add("pressed"); }
var ACT = {
  add: addDialog, qr: qrDialog,
  close() { var d = $("#dlg"); if (d) d.close(); },
  print() { try { window.print(); } catch (e) { toast("Trình duyệt không cho in ở đây. Hãy chụp màn hình."); } },
  aem(v) { aAdd(v); }, aclear() { add.e = []; aslots(); },
  peek() { $("#sec2").hidden = false; $("[data-a=peek]").hidden = true; },
  async refresh() { await refresh(); toast("Đã cập nhật danh sách."); },
  /* Absence taps are queued, so tapping several names quickly never loses one. */
  on(v) {
    var b0 = $(`[data-a=on][data-v="${CSS.escape(v)}"]`); if (b0) b0.setAttribute("aria-pressed", b0.getAttribute("aria-pressed") !== "true");
    onQueue = onQueue.then(async function () {
      while (busy) await new Promise(function (r) { setTimeout(r, 60); });
      if (await call("vang", { id: v })) { render(); var b = $(`[data-a=on][data-v="${CSS.escape(v)}"]`); if (b) b.focus(); }
    });
  },
  async start() { var r = await call("batDau"); if (r) { msg = ""; spin(r.spin, V.player); } },
  async rand() { if (await call("chon", { num: null })) { opened = null; stopTimer(); left = 10; if (V.from == null) SFX.pick(); render(); } },
  async num(v) { if (await call("chon", { num: +v })) { opened = null; stopTimer(); left = 10; if (V.from == null) SFX.pick(); render(); } },
  elfok() { $("#ov").innerHTML = ""; var b = $("[data-primary]"); if (b) b.focus(); },
  open() { opened = clueKey(); left = 10; SFX.open(); render(); startTimer(); },
  hint() { hintFor = clueKey(); render(); },
  async win() { stopTimer(); if (await call("tra", { win: true })) { SFX.win(); render(); } },
  async lose() { stopTimer(); if (await call("tra", { win: false })) { SFX.lose(); render(); } },
  async next() { if (await call("tiep")) { opened = null; left = 10; if (V.phase === "end") SFX.end(); render(); } },
  async undo() { stopTimer(); if (await call("lui")) { opened = null; left = 10; render(); toast("Đã quay lại một bước."); } },
  sound() { SOUND.on = !SOUND.on; try { localStorage.setItem("oss-sound", SOUND.on ? "on" : "off"); } catch (e) {} bar(); if (SOUND.on) beep(660, .1); },
  async reset() {
    if (!arm) { arm = true; bar(); clearTimeout(armT); armT = setTimeout(function () { arm = false; bar(); }, 4000); return; }
    arm = false; clearTimeout(armT); stopTimer();
    if (await call("lamLai", { confirm: true })) { opened = null; elfSeen.clear(); lastKey = ""; render(); toast("Đã xóa ván chơi. Danh sách vẫn được giữ."); }
    else bar();
  }
};
addEventListener("click", function (e) {
  var b = e.target.closest("[data-a]");
  if (b && !b.disabled && ACT[b.dataset.a]) { e.preventDefault(); if (busy && b.dataset.a !== "on") return; pressed(b); ACT[b.dataset.a](b.dataset.v); }
});
addEventListener("submit", function (e) {
  e.preventDefault();
  if (e.target.id === "addf") addSubmit();
  if (e.target.id === "gatef") login();
});
addEventListener("input", function (e) {
  if (e.target.id === "ae") { var m = e.target.value.match(EMRE) || []; if (m.length) { m.forEach(aAdd); e.target.value = ""; } }
});

if (pass) { $("#app").innerHTML = `<p class="loading">Đang tải…</p>`; refresh().then(function () { if (V) startPoll(); }); }
else gate("");
})();
