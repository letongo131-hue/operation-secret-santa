/* MC page. The database keeps confirmations and the saved game; this page runs the rules. Needs game.js and shared.js. */
(function () {
var V = null, busy = false, arm = false, armT = null, msg = "";
var opened = null, left = 10, tm = null, spinning = false, lastKey = "", poll = null, stopLive = null, liveT = null;
var pre = null;          /* before the game: { mode: "guide", step } or { mode: "first" } */
var seenIds = null, fresh = {};  /* who arrived since the last look, for the lobby greeting */
var elfSeen = new Set();
var PASS_KEY = "oss-mc";
var pass = "";
try { pass = sessionStorage.getItem(PASS_KEY) || ""; } catch (e) {}

function toast(t, ms) { var e = $("#toast"); e.textContent = t; e.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(function () { e.hidden = true; }, ms || 4200); }

/* The database keeps the confirmations and the saved game; the rules run here (src/game.js).
   Every step is saved with a version number, so two open MC screens cannot overwrite each other. */
var D = null, S = null, ver = 0;
function setupView() {
  var players = D.players.map(function (p) { return { id: p.id, name: p.name }; });
  return { phase: "setup", players: players, present: players.length, waiting: D.waiting, listTotal: D.listTotal };
}
function computeView() { V = S.game ? GAME.view(S) : setupView(); }
async function load(p) {
  D = await api("mc_load", { p_pass: p || pass });
  S = D.state || {}; S.absent = S.absent || []; S.undo = S.undo || []; S.game = S.game || null;
  ver = D.version; computeView();
  var ids = D.players.map(function (p) { return p.id; }), now = Date.now();
  if (seenIds) {
    var arrived = D.players.filter(function (p) { return !seenIds.has(p.id); });
    arrived.forEach(function (p) { fresh[p.id] = now; });
    if (arrived.length && V.phase === "setup" && !pre) greet(arrived.map(function (p) { return p.name; }));
  }
  seenIds = new Set(ids);
}
var LOCAL = {
  batDau(st, du) {
    var ps = D.players.map(function (p) { return { name: p.name, c: p.c, e: p.e, why: p.why, dept: p.dept }; });
    var first = du.first ? D.players.findIndex(function (p) { return p.id === du.first; }) : -1;
    if (du.first && first < 0) throw new Error("Người này vừa rời danh sách. Hãy chọn lại.");
    st.absent = [];
    GAME.start(st, ps, undefined, first >= 0 ? first : undefined);
    return { spin: ps.map(function (p) { return p.name; }) };
  },
  chon(st, du) { GAME.choose(st, du.num == null ? null : +du.num); },
  tra(st, du) { GAME.answer(st, !!du.win); },
  tiep(st) { GAME.next(st); },
  lui(st) { GAME.undo(st); },
  doi(st, du) { GAME.switchPlayer(st, +du.i); },
  lamLai(st, du) { if (du.confirm !== true) throw new Error("Hãy bấm lần nữa để xác nhận."); GAME.reset(st); }
};
/* Every step shows at once: the rules run here, so the screen never waits for the network.
   Saving happens behind the scenes, one save at a time and always of the newest state;
   if the network drops, it keeps retrying and the bar says so. */
var saving = null, unsaved = null, saveFails = 0;
function saveSoon(state) {
  unsaved = state;
  if (!saving) saving = saveLoop().finally(function () { saving = null; if (V && V.phase === "setup" && !pre) refresh(true); });
  return saving;
}
async function saveLoop() {
  while (unsaved) {
    var st = unsaved; unsaved = null;
    for (;;) {
      try {
        ver = await api("mc_save", { p_pass: pass, p_state: st, p_version: ver });
        if (saveFails) { saveFails = 0; saveState(); }
        break;
      } catch (e) {
        if (/mật khẩu/.test(e.message || "")) { toast(e.message); logout(); return; }
        if (/màn hình MC khác/.test(e.message || "")) {
          toast("Một màn hình MC khác vừa thay đổi ván chơi. Đang tải lại…", 7000);
          unsaved = null; try { await load(); render(); } catch (x) {} return;
        }
        saveFails++; saveState();
        await new Promise(function (r) { setTimeout(r, Math.min(1000 * saveFails, 5000)); });
        if (unsaved) { st = unsaved; unsaved = null; }  // a newer step replaces the one still waiting
      }
    }
  }
}
function saveState() {
  var el = $("#savestate"); if (!el) return;
  el.hidden = !saveFails;
  el.textContent = saveFails > 2 ? "Mất mạng: đang lưu lại…" : "Đang lưu…";
}
addEventListener("beforeunload", function (e) { if (saving || unsaved) { e.preventDefault(); e.returnValue = ""; } });
window.ossSaving = function () { return !!(saving || unsaved); };  /* for the browser tests */

async function call(viec, du) {
  try {
    if (viec === "batDau") {           // the only step that waits: it needs the newest list of people
      if (busy) return null;
      busy = true; document.body.setAttribute("aria-busy", "true");
      try { if (saving) await saving; await load(); } finally { busy = false; document.body.removeAttribute("aria-busy"); }
    }
    var next = JSON.parse(JSON.stringify(S));
    var extra = LOCAL[viec](next, du || {}) || {};
    S = next; computeView();
    saveSoon(JSON.parse(JSON.stringify(next)));
    return extra;
  } catch (e) {
    // A double click on a step that already happened is simply ignored.
    if (e.name === "GameError" && /bước khác/.test(e.message)) return null;
    toast(e.message || "Có lỗi. Hãy thử lại.");
    if (/mật khẩu/.test(e.message || "")) logout();
    else if (e.name !== "GameError") { try { await load(); } catch (x) {} render(); }
    return null;
  }
}
async function refresh(quiet) {
  if (saving || unsaved) return;
  try { await load(); render(); }
  catch (e) { if (!quiet) toast(e.message || "Chưa kết nối được. Kiểm tra mạng rồi thử lại.", 7000); if (/mật khẩu/.test(e.message || "")) logout(); }
}
function logout() { pass = ""; try { sessionStorage.removeItem(PASS_KEY); } catch (e) {} V = null; gate(""); }

/* ----- password gate ----- */
function gate(err) {
  clearInterval(poll); if (stopLive) { stopLive(); stopLive = null; }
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
    startLive(); render();
  } catch (e) { gate(e.message); }
}
/* The lobby updates the moment someone confirms (a live message from the database).
   A slow check every 60 seconds covers a dropped connection. */
function lobbyIdle() { return V && V.phase === "setup" && !pre && !busy && !spinning && !$("dialog[open]"); }
function startLive() {
  if (!stopLive) stopLive = lobbyListen(function () {
    clearTimeout(liveT);
    liveT = setTimeout(function again() { if (lobbyIdle()) refresh(true); else if (V && V.phase === "setup") liveT = setTimeout(again, 1500); }, 300);
  });
  clearInterval(poll);
  poll = setInterval(function () { if (lobbyIdle()) refresh(true); }, 60000);
}
function greet(names) {
  var g = $("#greet"); if (!g) return;
  var t = names.length === 1 ? names[0] : names.slice(0, 2).join(", ") + (names.length > 2 ? ` và ${names.length - 2} người nữa` : "");
  g.innerHTML = `${I("gift")}<span>Chào mừng <b>${esc(t)}</b> đã gia nhập!</span>`;
  g.hidden = false; g.classList.remove("show"); void g.offsetWidth; g.classList.add("show");
  tune([784, 988, 1175], .1, .25);
  clearTimeout(greet.t); greet.t = setTimeout(function () { g.hidden = true; }, 4500);
}

/* ----- host bar ----- */
function bar() {
  var g = V && V.phase !== "setup";
  if (pre) {
    $("#bar").innerHTML = `<div class="brand">${av(9, "")}<span>Operation Secret Santa</span></div>
    <span class="stat">${pre.mode === "guide" ? "Hướng dẫn cách chơi" : "Chọn người mở màn"} · <b>${V.present}</b> điệp viên</span>
    <button class="tool" data-a="lobby">${I("back")}Về sảnh chờ</button>
    <button class="tool icon" data-a="sound" aria-label="${SOUND.on ? "Tắt âm thanh" : "Bật âm thanh"}">${I(SOUND.on ? "on" : "off")}</button>`;
    return;
  }
  var turn = g ? (V.phase === "reveal" || V.phase === "end" ? V.given : V.given + 1) : 0;
  $("#bar").innerHTML = `<div class="brand">${av(9, "")}<span>Operation Secret Santa</span></div>
  ${g ? `<span class="savestate" id="savestate" role="status" ${saveFails ? "" : "hidden"}>${saveFails > 2 ? "Mất mạng: đang lưu lại…" : "Đang lưu…"}</span><span class="stat">Lượt <b>${turn}/${V.total}</b> · Đoán đúng <b>${V.wins}</b></span>
  <button class="tool" data-a="undo" ${V.canUndo ? "" : "disabled"} title="Quay lại một bước">${I("undo")}Quay lại</button>` : `<button class="tool" data-a="qr">${I("qr")}Mã QR</button>`}
  <button class="tool icon" data-a="sound" aria-pressed="${SOUND.on}" title="${SOUND.on ? "Tắt âm thanh" : "Bật âm thanh"}" aria-label="${SOUND.on ? "Tắt âm thanh" : "Bật âm thanh"}">${I(SOUND.on ? "on" : "off")}</button>
  ${g ? `<button class="tool ${arm ? "armed" : ""}" data-a="reset">${I("restart")}${arm ? "Bấm lần nữa để xóa ván này" : "Chơi lại từ đầu"}</button>` : ""}`;
}

/* ----- screens ----- */
var ORN = ["#ffc94a", "#8fd6a4", "#7cc6e8", "#ff9eb5", "#b9a5ee", "#ffa765"];
var ornament = c => `<svg class="orn" viewBox="0 0 24 30" aria-hidden="true"><path d="M12 0v5" stroke="#ffc94a" stroke-width="1.6"/><rect x="8.5" y="4.5" width="7" height="4" rx="1.2" fill="#d9a441"/><circle cx="12" cy="18.5" r="10" fill="${c}"/><path d="M3.5 16.5q8.5 4 17 0" stroke="#fff8" stroke-width="1.6" fill="none"/><circle cx="8.5" cy="14.5" r="2.2" fill="#fff9"/></svg>`;
function lights() {
  var n = 26, cols = ["#ffc94a", "#8fd6a4", "#fffaf2", "#ff9eb5", "#7cc6e8"], pts = [], out = "";
  for (var i = 0; i < n; i++) pts.push([12 + i * (1176 / (n - 1)), 10 + 9 * Math.sin(i * 1.1)]);
  pts.forEach(function (q, i) {
    out += `<g transform="translate(${q[0].toFixed(1)} ${q[1].toFixed(1)}) rotate(${(Math.cos(i * 1.1) * 18).toFixed(0)})"><rect x="-3.5" y="-1" width="7" height="6" rx="1.5" fill="#0b3a2f"/><path d="M0 4c-6 4-6 14 0 18 6-4 6-14 0-18z" fill="${cols[i % cols.length]}" class="bulb" style="animation-delay:${(i % 5) * .45}s"/></g>`;
  });
  return `<svg class="lights" viewBox="0 0 1200 44" preserveAspectRatio="none" aria-hidden="true"><path d="M0 8${pts.map(q => ` L${q[0].toFixed(1)} ${q[1].toFixed(1)}`).join("")} L1200 8" fill="none" stroke="#0b3a2f" stroke-width="2.5"/>${out}</svg>`;
}
var SNOW = Array.from({ length: 18 }, (_, i) => `<i style="left:${(i * 37 + 11) % 100}%;--d:${9 + (i * 7) % 9}s;--w:${(i * 3) % 7 + 5}px;animation-delay:-${((i * 1.7) % 9).toFixed(1)}s"></i>`).join("");
function qrSvg(text) {
  var q = qrcode(0, "M"); q.addData(text); q.make();
  return q.createSvgTag({ cellSize: 6, margin: 2, scalable: true });
}
var signupUrl = () => new URL("./", location.href).href;

/* ----- the lobby: "Trụ sở Đặc vụ Santa" (agent Santa's HQ) ----- */
function agentSanta(w) {
  return `<svg width="${w}" height="${Math.round(w * 1.2)}" viewBox="0 0 200 240" role="img" aria-label="Đặc vụ Santa đeo kính đen cầm hồ sơ" class="santa">
<path d="M34 238 Q30 150 100 140 Q170 150 166 238 Z" fill="#a81c2b"/><path d="M100 142 L84 238 M100 142 L116 238" stroke="#7d101d" stroke-width="3"/>
<rect x="36" y="196" width="128" height="16" fill="#34110f"/><rect x="88" y="192" width="24" height="24" rx="4" fill="none" stroke="#ffc94a" stroke-width="5"/>
<path d="M60 118 Q100 210 140 118 Q132 150 100 152 Q68 150 60 118 Z" fill="#fffaf2"/><circle cx="100" cy="92" r="40" fill="#ffc79b"/>
<path d="M54 98 Q62 150 100 164 Q138 150 146 98 Q140 120 122 118 Q100 136 78 118 Q60 120 54 98 Z" fill="#fffaf2"/>
<path d="M78 112 Q90 104 100 112 Q110 104 122 112 Q112 122 100 116 Q88 122 78 112 Z" fill="#f4ece4"/><path d="M92 124 Q100 130 108 124" stroke="#34110f" stroke-width="3" fill="none" stroke-linecap="round"/>
<g class="shades"><rect x="66" y="80" width="30" height="18" rx="7" fill="#34110f"/><rect x="104" y="80" width="30" height="18" rx="7" fill="#34110f"/><path d="M96 86 h8" stroke="#34110f" stroke-width="3"/><path d="M72 85 l8 -3 M110 85 l8 -3" stroke="#fffaf2" stroke-width="2.5" stroke-linecap="round"/></g>
<path d="M58 70 Q70 18 130 26 Q172 34 176 76 L160 70 Q150 44 120 46 Z" fill="#a81c2b"/><circle cx="174" cy="80" r="11" fill="#fffaf2"/><rect x="54" y="60" width="92" height="18" rx="9" fill="#fffaf2"/>
<path d="M142 96 q10 4 6 16 q-4 12 6 20 q8 6 4 18" fill="none" stroke="#34110f" stroke-width="2.5" stroke-linecap="round"/><circle cx="141" cy="94" r="4" fill="#34110f"/>
<g transform="rotate(12 169 179)"><rect x="146" y="150" width="46" height="58" rx="6" fill="#fffaf2"/><path d="M156 170 h26 M156 180 h22 M156 190 h18" stroke="#a81c2b" stroke-width="3"/></g></svg>`;
}
function xmasTree(w) {
  var orns = [[150, 105, "#ffc94a"], [110, 135, "#ff9eb5"], [190, 140, "#7cc6e8"], [95, 215, "#ffc94a"], [150, 200, "#fffaf2"], [205, 225, "#ff9eb5"], [70, 310, "#7cc6e8"], [125, 290, "#ffa765"], [180, 305, "#ffc94a"], [235, 325, "#b9a5ee"], [150, 345, "#ff9eb5"]];
  var bulbs = [[130, 80], [170, 92], [120, 170], [180, 180], [80, 250], [230, 262], [100, 330], [205, 350], [50, 352], [255, 360]];
  return `<svg width="${w}" height="${Math.round(w * 1.4)}" viewBox="0 0 300 420" aria-hidden="true" class="tree">
<rect x="132" y="368" width="36" height="44" rx="4" fill="#7a4a2a"/>
<path d="M150 150 L18 372 Q150 392 282 372 Z" fill="#0b3a2f"/><path d="M150 80 L44 262 Q150 280 256 262 Z" fill="#16604f"/><path d="M150 22 L68 158 Q150 172 232 158 Z" fill="#1f7a63"/>
<path d="M92 128 Q150 150 212 122 M66 230 Q150 262 238 222 M40 335 Q150 372 262 330" fill="none" stroke="#ffc94a" stroke-width="3" stroke-dasharray="2 7" stroke-linecap="round"/>
${orns.map(o => `<circle cx="${o[0]}" cy="${o[1]}" r="10" fill="${o[2]}"/><circle cx="${o[0] - 3}" cy="${o[1] - 3}" r="2.6" fill="#fff9"/>`).join("")}
${bulbs.map((q, i) => `<circle class="bulb" style="animation-delay:${(i % 4) * .5}s" cx="${q[0]}" cy="${q[1]}" r="4" fill="#fffaf2"/>`).join("")}
<path d="M150 0 l8 17 18 2 -13 13 4 18 -17 -9 -17 9 4 -18 -13 -13 18 -2z" fill="#ffc94a" stroke="#d9a441" stroke-width="2" stroke-linejoin="round"/></svg>`;
}
var HAT = `<svg class="hat" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 20c0-9 6-15 15-15l-2 6 4 2c-2 5-7 7-17 7z" fill="#a81c2b"/><path d="M2 19.5h14" stroke="#fffaf2" stroke-width="3" stroke-linecap="round"/><circle cx="19" cy="6" r="3" fill="#fffaf2" stroke="#d9a441"/></svg>`;

/* On a projector nobody scrolls: a long list of badges glides down and back by itself.
   It pauses at both ends, stops while the mouse is over it, and stays still under reduced motion. */
var glide = { raf: 0, el: null, dir: 1, wait: 0, last: 0, pos: 0 };
function startGlide() {
  cancelAnimationFrame(glide.raf);
  var el = document.querySelector(".lobby.hq .badges");
  if (!el || REDUCE) return;
  glide.el = el; glide.pos = el.scrollTop; glide.last = 0;
  var hover = false;
  el.addEventListener("pointerenter", function () { hover = true; });
  el.addEventListener("pointerleave", function () { hover = false; glide.pos = el.scrollTop; });
  (function step(t) {
    if (!document.body.contains(el)) return;
    var dt = glide.last ? Math.min(t - glide.last, 100) : 0; glide.last = t;
    var max = el.scrollHeight - el.clientHeight;
    if (max > 4 && !hover) {
      if (glide.wait > 0) glide.wait -= dt;
      else {
        glide.pos += glide.dir * dt * 0.018;   // about 18 px a second
        if (glide.pos >= max) { glide.pos = max; glide.dir = -1; glide.wait = 3500; }
        if (glide.pos <= 0) { glide.pos = 0; glide.dir = 1; glide.wait = 3500; }
        el.scrollTop = glide.pos;
      }
    }
    glide.raf = requestAnimationFrame(step);
  })(performance.now());
}

/* The waiting room: confirmed agents as ID badges, who has not confirmed yet, the QR code and the start button. */
function setup() {
  var ps = V.players, waiting = V.waiting || [], now = Date.now();
  var badges = ps.length ? ps.map((p, i) => `<button class="badge${fresh[p.id] && now - fresh[p.id] < 8000 ? " new" : ""}" data-a="rm" data-v="${esc(p.id)}" data-n="${esc(p.name)}" title="Đưa về danh sách chưa xác nhận"><span class="bh"><span>Điệp viên</span><span>${String(i + 1).padStart(2, "0")}</span></span><span class="bn">${HAT}<span>${esc(p.name)}</span></span></button>`).join("")
    : `<div class="lobby-empty"><p>Chưa có điệp viên nào điểm danh.</p><p>Quét mã mật lệnh bên phải để là người đầu tiên!</p></div>`;
  return `<div class="lobby hq"><div class="snow" aria-hidden="true">${SNOW}</div>
  <section class="hero">
    <div class="hero-santa">${agentSanta(164)}</div>
    <div class="hero-text"><h1>Đặc vụ Santa đang điểm danh!</h1><p>Quét mã, xác nhận, nhận mật danh. 12:30 nhiệm vụ bắt đầu.</p></div>
    <div class="hero-tree">${xmasTree(96)}</div>
    <p class="hero-count"><b>${ps.length}</b>${V.listTotal ? `<small>/${V.listTotal}</small>` : ""}<span>điệp viên đã có mặt</span></p>
  </section>
  <section class="lobby-main">
    <div class="badges" role="group" aria-label="Điệp viên đã xác nhận">${badges}</div>
    ${waiting.length ? `<div class="waitrow${ps.length ? "" : " roomy"}"><span class="wl">Chưa xác nhận (${waiting.length})</span>${waiting.map(n => `<span class="wt">${esc(n)}</span>`).join("")}</div>` : V.listTotal ? `<p class="allin">${I("check")}Mọi người trong danh sách đã điểm danh!</p>` : ""}
  </section>
  <aside class="lobby-side">
    <figure class="qrcard"><p class="qrlabel">Mật lệnh</p><div class="code">${qrSvg(signupUrl())}</div><figcaption>Quét để xác nhận tham gia</figcaption><span class="stamp">Tuyệt mật</span></figure>
    <button class="go big" data-a="start" data-primary ${ps.length < 2 ? "disabled" : ""}>${I("gift")}Bắt đầu nhiệm vụ</button>
    <button class="btn" data-a="add">${I("plus")}Thêm người</button>
  </aside></div>`;
}

/* ----- the walkthrough before the game: one example turn with Hiếu Thứ Hai ----- */
var EX = { name: "Hiếu Thứ Hai", c: 30, e: ["🙇", "📅", "✌️"], why: "hiếu (hiếu thảo) + thứ (ngày trong tuần) + hai", dept: "Âm nhạc", player: "Ông Già Noel", num: 7, to: 12 };
var GUIDE = [
  { t: "Cách chơi Secret Santa", d: `Cùng xem một lượt chơi mẫu. Trong ví dụ này, <b>${EX.name}</b> là Secret Santa đã mang món quà đến.`,
    scene: () => `<div class="g-hello">${line()}<div class="g-pair"><span class="g-chip">${ornament("#ffc94a")}${EX.player}</span><span class="g-chip santa">${ornament("#8fd6a4")}${EX.name}</span></div><p>Ai là Secret Santa của ai? Không ai biết… cho đến khi trò chơi bắt đầu!</p></div>` },
  { t: "1. Chọn một cúc áo", d: `Đến lượt <b>${EX.player}</b>. Người chơi chọn một chiếc cúc áo có số, hoặc bấm Chọn ngẫu nhiên. Mỗi số là một món quà trên bàn.`,
    scene: () => `<div class="g-board">${Array.from({ length: 12 }, (_, i) => `<span class="${i + 1 === EX.num ? "pickme" : ""}" style="--b:${COL[i * 3 % 8]}">${i + 1}</span>`).join("")}</div>` },
  { t: "2. Mật danh và 3 emoji", d: "Màn hình hiện mật danh và 3 emoji của người đã mang món quà đó. 3 emoji là một câu đố về tên của Secret Santa.",
    scene: () => `<div class="g-card card"><div class="who-row">${av(EX.c)}<h2>${codeHTML(EX.c)}</h2></div><div class="em open">${EX.e.map(x => `<span>${x}</span>`).join("")}</div></div>` },
  { t: "3. 10 giây để đoán", d: "Cả phòng cùng đếm 10 giây. Khi còn 5 giây, gợi ý bộ phận sẽ hiện ra. Người chơi chỉ được đoán một lần!",
    scene: () => `<div class="g-card card"><div class="em open small">${EX.e.map(x => `<span>${x}</span>`).join("")}</div><div class="timer"><span class="sec" id="gsec">10</span><span class="pips">${Array.from({ length: 10 }, () => "<i></i>").join("")}</span></div><div class="hintrow" id="ghint"></div></div>`,
    run: guideTimer },
  { t: "4. Secret Santa lộ diện", d: "Dù đoán đúng hay chưa, Secret Santa bước lên trao quà. Đoán đúng được thêm một món quà nhỏ!",
    scene: () => `<div class="reveal g-reveal"><div class="card">${av(EX.c)}<p>${codeHTML(EX.c)} chính là</p><div class="name display">${EX.name}</div><div class="mini">${EX.e.map(x => `<span>${x}</span>`).join("")}</div><p class="why">Giải mã: ${EX.why}</p></div></div>` },
  { t: "5. Người trao quà chơi tiếp", d: `<b>${EX.name}</b> vừa trao quà, nên ${EX.name} sẽ là người chọn cúc áo tiếp theo. Cứ thế cho đến món quà cuối cùng.`,
    scene: () => `<div><div class="g-pass"><span class="g-chip santa">${ornament("#8fd6a4")}${EX.name}</span><span class="g-gift">${I("gift")}</span><span class="g-chip">${ornament("#ffc94a")}${EX.player}</span></div><p class="g-next">${I("arrow")}Đến lượt <b>${EX.name}</b></p></div>` },
  { t: "6. Coi chừng yêu tinh!", d: () => `Yêu tinh nghịch ngợm sẽ lẻn vào tráo số <b>${GAME.elfCount(V.present)} lần</b> trong cả buổi chơi. Bạn nhận món quà yêu tinh chọn!`,
    scene: () => `<div class="g-elf">${ELF}<div class="swap"><s>${EX.num}</s>${I("arrow")}<span>${EX.to}</span></div></div>` }
];
var guideT = null;
function guideTimer() {
  var l = 10;
  clearInterval(guideT);
  guideT = setInterval(function () {
    var s = $("#gsec"); if (!s) return clearInterval(guideT);
    l--; s.textContent = l || "Hết giờ!"; s.classList.toggle("out", !l);
    document.querySelectorAll(".g-card .pips i").forEach(function (x, i) { x.className = i < l ? "" : "x"; });
    if (l === 5) $("#ghint").innerHTML = `<p class="hinttext">Gợi ý: ${EX.dept}</p>`;
    if (l <= 0) clearInterval(guideT);
  }, 700);
}
function guide() {
  var k = pre.step, g = GUIDE[k], last = k === GUIDE.length - 1;
  return `<div class="stage"><div class="guide-wrap">
  <section class="g-text"><div class="g-dots" aria-hidden="true">${GUIDE.map((_, i) => `<i class="${i <= k ? "on" : ""}"></i>`).join("")}</div>
    <h1>${g.t}</h1><p>${typeof g.d === "function" ? g.d() : g.d}</p>
    <div class="g-acts"><button class="go big" data-a="gnext" data-primary>${last ? `${I("arrow")}Chọn người mở màn` : `Tiếp ${I("arrow")}`}</button>
    ${k ? `<button class="btn" data-a="gprev">${I("back")}Quay lại</button>` : ""}</div>
    ${last ? "" : `<button class="link skip" data-a="gskip">Bỏ qua hướng dẫn</button>`}</section>
  <section class="g-scene" aria-hidden="true">${g.scene()}</section></div></div>`;
}
function firstPick() {
  return `<div class="stage"><div class="first-wrap"><header><h1>Ai sẽ mở màn?</h1><p class="sub">Quay ngẫu nhiên, hoặc bấm vào tên người mở màn.</p></header>
  <div class="first-acts"><button class="go big" data-a="firstrand" data-primary>${I("spin")}Quay ngẫu nhiên</button><button class="btn" data-a="gprev">${I("back")}Xem lại hướng dẫn</button></div>
  <div class="tags pickable" role="group" aria-label="Chọn người mở màn">${V.players.map((p, i) => `<button class="tag" data-a="first" data-v="${esc(p.id)}">${ornament(ORN[i % ORN.length])}<span>${esc(p.name)}</span></button>`).join("")}</div></div></div>`;
}

function pick() {
  var label = V.turn === 1 ? "Người mở màn" : V.last ? "Món quà cuối cùng thuộc về" : V.auto ? "Hệ thống chọn ngẫu nhiên: đến lượt" : "Đến lượt";
  return `<div class="stage"><div class="turn"><div><p>${label}</p><h1>${esc(V.player)}</h1>
  ${V.pending.length ? `<p class="pending">${I("clock")}Chờ đến lượt ngay sau: <b>${V.pending.map(esc).join(", ")}</b></p>` : ""}</div>
  <div class="turn-acts">${V.others.length ? `<button class="btn" data-a="swap">${I("refresh")}Đổi người chơi</button>` : ""}<button class="go big" data-a="rand" data-primary>${I("dice")}Chọn ngẫu nhiên</button></div></div>
  <div class="board" id="board" role="group" aria-label="Chọn món quà">${V.board.map(b => b.used ? `<i aria-hidden="true"></i>` : `<button data-a="num" data-v="${b.n}" aria-label="Quà số ${b.n}" style="--b:${COL[(b.n - 1) * 3 % 8]}">${b.n}</button>`).join("")}</div></div>`;
}

function clueKey() { return V.turn + "-" + V.num; }
function clue() {
  var open = opened === clueKey();
  var hint = V.dept && left <= 5 ? `<p class="hinttext">Gợi ý: ${esc(V.dept)}</p>` : "";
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
  <button class="go big" data-a="next" data-primary>${V.final ? `${I("gift")}Kết thúc chiến dịch` : V.nextName ? `Đã trao quà, đến lượt ${esc(V.nextName)}${I("arrow")}` : `Đã trao quà, chọn người chơi tiếp${I("arrow")}`}</button></div></div>`;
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
  if (V.phase !== "setup") pre = null;
  clearInterval(guideT);
  $("#app").innerHTML = pre ? (pre.mode === "guide" ? guide() : firstPick()) : { setup, pick, clue, reveal, end }[V.phase]();
  if (pre && pre.mode === "guide" && GUIDE[pre.step].run) GUIDE[pre.step].run();
  if (V.phase === "pick") fitBoard();
  if (V.phase === "setup" && !pre) {
    var keep = glide.pos, nb = document.querySelector(".lobby.hq .badge.new");
    startGlide();
    var bl = document.querySelector(".lobby.hq .badges");
    if (bl) { bl.scrollTop = keep; glide.pos = bl.scrollTop; }
    if (nb && bl) { glide.pos = Math.max(0, Math.min(nb.offsetTop - bl.offsetTop - 8, bl.scrollHeight - bl.clientHeight)); bl.scrollTop = glide.pos; glide.wait = 5000; }
  }
  var key = V.phase + ":" + (V.turn || "") + ":" + (V.given || 0) + ":" + (pre ? pre.mode + (pre.step || 0) : "");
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
    var h = $(".hintrow");
    if (left === 5 && h && V.dept) { h.innerHTML = `<p class="hinttext">Gợi ý: ${esc(V.dept)}</p>`; tune([660, 880], .1, .2); }
    document.querySelectorAll(".pips i").forEach(function (x, i) { x.className = i < left ? "" : "x"; });
  }, 1000);
}

/* ----- spin for the first player ----- */
function spin(names, target) {
  spinning = true; bar();
  $("#app").innerHTML = `<div class="stage"><div class="spin" aria-live="off"><p>Người mở màn là…</p><div class="who display" id="who"></div>${line()}</div></div>`;
  var steps = REDUCE ? 6 : 26, k = 0;
  if (!names) steps = 1;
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
  try { if (busy) return; busy = true; r = await api("mc_add", { p_pass: pass, p_key: GAME.fullKey(name), p_base: GAME.nameKey(name) || GAME.fullKey(name), p_name: name, p_emoji: add.e }); await load(); }
  catch (e) { err.textContent = e.message; return; }
  finally { busy = false; }
  var a = r; msg = `Đã thêm ${a.ten}.`; render();
  $("#dlg").innerHTML = `<div class="dlg"><h2>Đã thêm ${esc(a.ten)}</h2>
  <p class="note">Hãy cho ${esc(a.ten)} xem mật danh riêng, không chiếu lên màn hình. Nhớ chụp màn hình lại.</p>
  <button class="btn" data-a="peek">${I("eye")}Hiện mật danh</button>
  <div class="secret" id="sec2" hidden>${av(a.c)}<h3>${codeHTML(a.c)}</h3><div class="em">${a.emoji.map(x => `<span>${esc(x)}</span>`).join("")}</div></div>
  <div class="acts"><button class="go" data-a="close">Xong</button></div></div>`;
}
function qrDialog() {
  var u = signupUrl();
  dialog(`<div class="dlg"><h2>Mã QR cho bàn quà</h2><p class="note noprint">In trang này (Ctrl + P) hoặc chụp màn hình để đặt lên bàn quà.</p>
  <div class="qrs one"><figure><div class="code">${qrSvg(u)}</div><figcaption>Quét để xác nhận tham gia</figcaption><p class="url">${esc(u)}</p></figure></div>
  <div class="acts noprint"><button class="btn" data-a="print">In</button><button class="go" data-a="close">Xong</button></div></div>`);
}
/* Someone is away (a customer visit): the MC picks who plays now; the current player plays right after. */
function swapDialog() {
  dialog(`<div class="dlg swapdlg"><h2>Đổi người chơi</h2>
  <p class="note"><b>${esc(V.player)}</b> đang bận? Chọn người chơi thay. ${esc(V.player)} sẽ được ưu tiên chơi ngay sau lượt này.</p>
  <label for="sq">Tìm tên</label><input id="sq" autocomplete="off" placeholder="Gõ vài chữ của tên, không cần dấu">
  <div class="swaplist" id="sl" role="listbox" aria-label="Những người chưa chơi"></div>
  <div class="acts"><button class="btn" data-a="close">Hủy</button></div></div>`);
  swapList(""); $("#sq").focus();
}
function swapList(q) {
  var k = GAME.nameKey(q), list = V.others.filter(function (o) { return !k || GAME.nameKey(o.name).indexOf(k) >= 0; });
  $("#sl").innerHTML = list.length ? list.map(o => `<button class="swapitem" data-a="swapto" data-v="${o.i}" role="option">${esc(o.name)}${o.waiting ? `<span>đang chờ</span>` : ""}</button>`).join("")
    : `<p class="note">Không tìm thấy ai chưa chơi có tên này.</p>`;
}
function removeDialog(id, name) {
  dialog(`<div class="dlg"><h2>Đưa ${esc(name)} về danh sách chưa xác nhận?</h2>
  <p class="note">Dùng khi người này vắng mặt hoặc xác nhận nhầm. Họ có thể quét mã QR để xác nhận lại bất cứ lúc nào trước khi trò chơi bắt đầu.</p>
  <p class="err" id="rerr" role="status"></p>
  <div class="acts"><button class="btn" data-a="close">Hủy</button><button class="go" data-a="rmok" data-v="${esc(id)}">Đưa về chưa xác nhận</button></div></div>`);
}

/* ----- actions ----- */
function pressed(b) { if (b) b.classList.add("pressed"); }
var ACT = {
  add: addDialog, qr: qrDialog,
  close() { var d = $("#dlg"); if (d) d.close(); },
  print() { try { window.print(); } catch (e) { toast("Trình duyệt không cho in ở đây. Hãy chụp màn hình."); } },
  aem(v) { aAdd(v); }, aclear() { add.e = []; aslots(); },
  peek() { $("#sec2").hidden = false; $("[data-a=peek]").hidden = true; },
  rm(v, b) { removeDialog(v, b.dataset.n); },
  async rmok(v) {
    if (busy) return; busy = true;
    try { await api("mc_remove", { p_pass: pass, p_key: v }); lobbyPing("removed"); await load(); ACT.close(); render(); }
    catch (e) { var r = $("#rerr"); if (r) r.textContent = e.message; }
    finally { busy = false; }
  },
  async start() { await refresh(true); if (V.phase === "setup" && V.present >= 2) { pre = { mode: "guide", step: 0 }; render(); } },
  gnext() { if (pre.step < GUIDE.length - 1) pre.step++; else pre = { mode: "first" }; render(); },
  gprev() { pre = pre.mode === "first" ? { mode: "guide", step: GUIDE.length - 1 } : { mode: "guide", step: Math.max(0, pre.step - 1) }; render(); },
  gskip() { pre = { mode: "first" }; render(); },
  lobby() { pre = null; lastKey = ""; render(); refresh(true); },
  async firstrand() { var r = await call("batDau", {}); if (r) { pre = null; msg = ""; spin(r.spin, V.player); } },
  async first(v) { var r = await call("batDau", { first: v }); if (r) { pre = null; msg = ""; spin(null, V.player); } },
  swap: swapDialog,
  async swapto(v) {
    var away = V.player, now = (V.others.find(function (o) { return String(o.i) === String(v); }) || {}).name;
    ACT.close();
    if (await call("doi", { i: +v })) { render(); toast(`Đến lượt ${now}. ${away} sẽ chơi ngay sau.`, 5000); }
  },
  async rand() { if (await call("chon", { num: null })) { opened = null; stopTimer(); left = 10; if (V.from == null) SFX.pick(); render(); } },
  async num(v) { if (await call("chon", { num: +v })) { opened = null; stopTimer(); left = 10; if (V.from == null) SFX.pick(); render(); } },
  elfok() { $("#ov").innerHTML = ""; var b = $("[data-primary]"); if (b) b.focus(); },
  open() { opened = clueKey(); left = 10; SFX.open(); render(); startTimer(); },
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
  if (b && !b.disabled && ACT[b.dataset.a]) { e.preventDefault(); if (busy) return; pressed(b); ACT[b.dataset.a](b.dataset.v, b); }
});
addEventListener("submit", function (e) {
  e.preventDefault();
  if (e.target.id === "addf") addSubmit();
  if (e.target.id === "gatef") login();
});
addEventListener("keydown", function (e) {
  if (!pre || pre.mode !== "guide" || $("dialog[open]") || /INPUT|TEXTAREA/.test(document.activeElement.tagName)) return;
  if (e.key === "ArrowRight") { e.preventDefault(); ACT.gnext(); }
  if (e.key === "ArrowLeft" && pre.step) { e.preventDefault(); ACT.gprev(); }
});
addEventListener("input", function (e) {
  if (e.target.id === "sq") swapList(e.target.value);
  if (e.target.id === "ae") { var m = e.target.value.match(EMRE) || []; if (m.length) { m.forEach(aAdd); e.target.value = ""; } }
});

if (pass) { $("#app").innerHTML = `<p class="loading">Đang tải…</p>`; refresh().then(function () { if (V) startLive(); }); }
else gate("");
})();
