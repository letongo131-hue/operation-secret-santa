/* Shared by the guest, MC and demo pages. Needs game.js first. */
var $ = function (s) { return document.querySelector(s); };
var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return "&#" + c.charCodeAt(0) + ";"; }); };
var REDUCE = matchMedia("(prefers-reduced-motion: reduce)").matches;

var COL = ["#ffc94a", "#7cc6e8", "#ff9eb5", "#b9a5ee", "#8fd6a4", "#ffa765", "#fffaf2", "#f2685e"];
var codeHTML = function (c) { return 'Điệp viên <span class="nw">' + GAME.SHAPES[c >> 3] + '</span> <span class="nw">' + GAME.MOODS[c & 7] + '</span>'; };
var face = (x, y) => `<g fill="#34110f"><circle cx="${x - 9}" cy="${y}" r="3.6"/><circle cx="${x + 9}" cy="${y}" r="3.6"/></g><path d="M${x - 7} ${y + 8}q7 8 14 0" fill="none" stroke="#34110f" stroke-width="3" stroke-linecap="round"/>`;
var ART = [
  c => `<circle cx="50" cy="57" r="36" fill="${c}"/><circle cx="50" cy="57" r="28" fill="none" stroke="#0003" stroke-width="3"/>` + face(50, 54),
  c => `<rect x="26" y="28" width="48" height="56" fill="${c}"/><path d="M26 36l48 5M26 76l48-5M26 83l48-5" stroke="#0003" stroke-width="3"/><rect x="18" y="18" width="64" height="13" rx="5" fill="#d99a5b"/><rect x="18" y="81" width="64" height="13" rx="5" fill="#d99a5b"/>` + face(50, 53),
  c => `<path d="M30 80V44a21 21 0 0 1 42 0v5c6-10 20-5 15 7L72 74v6z" fill="${c}"/><rect x="26" y="77" width="50" height="17" rx="7" fill="#fff"/>` + face(50, 50),
  c => `<path d="M18 74c0-60 64-60 64 0z" fill="${c}"/><circle cx="50" cy="24" r="12" fill="#fff"/><rect x="12" y="70" width="76" height="20" rx="10" fill="#fff"/><path d="M28 72v16M42 72v16M58 72v16M72 72v16" stroke="#0002" stroke-width="3"/>` + face(50, 53),
  c => `<path d="M70 84q14 12 24 2" fill="none" stroke="${c}" stroke-width="5" stroke-linecap="round"/><circle cx="50" cy="56" r="36" fill="${c}"/><path d="M20 38q28-12 60 0M15 48q12-9 24-11M22 78q28 14 56 0M85 64q-8 12-24 16" fill="none" stroke="#0003" stroke-width="3"/>` + face(50, 56),
  c => `<path d="M50 78h46v16H50z" fill="#ffe9a3"/><path d="M62 78v8M72 78v11M82 78v8M91 78v11" stroke="#34110f" stroke-width="2.5"/><rect x="13" y="22" width="66" height="72" rx="26" fill="${c}"/><circle cx="46" cy="56" r="24" fill="#fff8"/>` + face(46, 54),
  c => `<path d="M42 56C22 24 4 26 7 56s18 30 35 4zM58 56c20-32 38-30 35 0s-18 30-35 4z" fill="${c}"/><path d="M42 64L30 94l15-7 5-18 5 18 15 7-12-30z" fill="${c}"/><path d="M42 64L30 94l15-7 5-18 5 18 15 7-12-30z" fill="#0002"/><rect x="31" y="40" width="38" height="34" rx="13" fill="#fff"/>` + face(50, 53),
  c => `<path d="M32 30h38v34c0 8 18 8 18 20 0 12-12 12-24 10-20-3-32-10-32-28z" fill="${c}"/><path d="M66 92c12 2 22 1 22-9 0-6-5-9-10-12-8 3-13 11-12 21z" fill="#0002"/><rect x="27" y="18" width="48" height="17" rx="7" fill="#fff"/>` + face(51, 51)];
var av = (c, k = "av") => `<svg class="${k}" viewBox="0 0 100 100" aria-hidden="true"><path d="M50 0v20" stroke="#ffc94a" stroke-width="3"/>${ART[c >> 3](COL[c & 7])}</svg>`;
var line = () => `<div class="line" aria-hidden="true">${[0, 9, 18, 27, 36, 45, 54, 63].map(c => av(c, "")).join("")}</div>`;
var ELF = `<svg viewBox="0 0 200 190" aria-hidden="true"><path d="M45 92L4 70l34 48zM155 92l41-22-34 48z" fill="#e9a878"/><circle cx="100" cy="108" r="58" fill="#ffc79b"/><path d="M38 88C58 8 120 0 178 20c-20 4-26 14-16 68z" fill="#a81c2b"/><circle cx="178" cy="20" r="12" fill="#ffc94a"/><rect x="32" y="78" width="136" height="20" rx="10" fill="#fffaf2"/><circle cx="80" cy="114" r="8" fill="#34110f"/><path d="M110 115q10-11 20 0M72 134q32 34 58-2z" stroke="#34110f" stroke-width="5" fill="#fffaf2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

/* Icons: one 24px grid, 2px stroke. */
var ICON_PATHS = {
  undo: "M9 14L4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11",
  on: "M11 5L6 9H3v6h3l5 4zM15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13",
  off: "M11 5L6 9H3v6h3l5 4zM22 9l-6 6M16 9l6 6",
  restart: "M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5",
  plus: "M16 19v-1a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v1M9 10a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM20 8v6M23 11h-6",
  dice: "M4 4h16v16H4zM8.5 8.5h.01M15.5 8.5h.01M12 12h.01M8.5 15.5h.01M15.5 15.5h.01",
  spin: "M21 12a9 9 0 1 1-2.6-6.4M21 4v5h-5",
  eye: "M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
  check: "M5 12.5l4.5 4.5L19 7.5",
  x: "M6 6l12 12M18 6L6 18",
  arrow: "M5 12h14M13 6l6 6-6 6",
  back: "M19 12H5M11 6l-6 6 6 6",
  gift: "M4 11h16v9H4zM3 7h18v4H3zM12 7v13M12 7C10 3 6 4 7.5 6.5 8.5 7 12 7 12 7zm0 0c2-4 6-3 4.5-.5C15.5 7 12 7 12 7z",
  cam: "M3 8h4l2-3h6l2 3h4v12H3zM12 17a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z",
  lock: "M5 11h14v10H5zM8 11V8a4 4 0 0 1 8 0v3",
  qr: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 14h2M14 18h2v2M18 18h2v2h-2",
  refresh: "M20 11a8 8 0 0 0-14.5-4.5L4 8M4 4v4h4M4 13a8 8 0 0 0 14.5 4.5L20 16M20 20v-4h-4",
  hint: "M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z",
  edit: "M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4",
  clock: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2"
};
var I = (n, cls = "i") => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON_PATHS[n]}"/></svg>`;

/* Emojis: a cluster regex that keeps ZWJ families, skin tones, flags and variation selectors together. */
var EMRE = /\p{RI}\p{RI}|\p{Extended_Pictographic}(\p{EMod}|\u{FE0F})?(\u{200D}\p{Extended_Pictographic}(\p{EMod}|\u{FE0F})?)*/gu;
var EM = [..."😀😂😍😎🤓😴🤪😇🥳🤗🤭😋🤩😜🥰🙈🐶🐱🐰🐼🐷🐸🐔🦋🐝🐟🐯🦄🌸🌻🌵🌈🔥⭐🌙☕🧋🍜🍕🍰🍫🍦🍉🥭🍓🍔🍗🦐🍺🎂🎤🎸🎧🎬🎮📚📸🎨💃🕺⚽🏸🏊🚴🎣🛵🚗🏖🏠🪴💄👗👠👓🎀💍💰💪🧘🛒📱👶👑💎💖🎁🎄🎅⛄"];

/* Sound: generated with Web Audio, no files. */
var SOUND = { on: true, ac: null };
try { SOUND.on = localStorage.getItem("oss-sound") !== "off"; } catch (e) {}
function beep(f, d, w) {
  d = d || .12; w = w || 0;
  if (!SOUND.on) return;
  try {
    SOUND.ac = SOUND.ac || new AudioContext();
    var a = SOUND.ac, o = a.createOscillator(), v = a.createGain(), t = a.currentTime + w;
    o.type = "triangle"; o.frequency.value = f;
    v.gain.setValueAtTime(.22, t); v.gain.exponentialRampToValueAtTime(.001, t + d);
    o.connect(v).connect(a.destination); o.start(t); o.stop(t + d + .02);
  } catch (e) {}
}
var tune = (a, step = .13, d = .3) => a.forEach((f, i) => beep(f, d, i * step));
var SFX = {
  pick: () => tune([520, 660]), elf: () => tune([700, 520, 700, 390], .14), win: () => tune([523, 659, 784, 1046]), lose: () => tune([392, 523]),
  open: () => tune([440, 554, 659], .08, .18), tick: l => beep(l < 4 ? 880 : 600, .09), out: () => tune([330, 262], .18, .4),
  first: () => tune([523, 659, 784]), end: () => tune([523, 659, 784, 1046, 784, 1046, 1318], .14, .35)
};

/* Calls a database function on Supabase (PostgREST RPC). Settings come from config.js. */
async function api(fn, args) {
  var c = window.OSS_CONFIG || {};
  if (!c.url || !c.key || /YOUR-/.test(c.url + c.key)) throw new Error("Trang chưa được nối với cơ sở dữ liệu (config.js). Hãy báo ban tổ chức.");
  var r;
  try {
    r = await fetch(c.url.replace(/\/+$/, "") + "/rest/v1/rpc/" + fn, {
      method: "POST",
      // New "publishable" keys go only in the apikey header; old "anon" keys (JWTs, starting with eyJ) also as a Bearer token.
      headers: Object.assign({ "Content-Type": "application/json", apikey: c.key }, /^eyJ/.test(c.key) ? { Authorization: "Bearer " + c.key } : {}),
      body: JSON.stringify(args || {})
    });
  } catch (e) {
    console.error("Supabase call failed:", fn, c.url, e);
    var host = String(c.url).replace(/^https?:\/\//, "").replace(/\/.*$/, "");
    throw new Error("Chưa kết nối được tới " + host + ". Kiểm tra mạng rồi thử lại.");
  }
  var t = await r.text(), j = null;
  try { j = t ? JSON.parse(t) : null; } catch (e) {}
  if (!r.ok) throw new Error((j && j.message) || "Có lỗi (" + r.status + "). Hãy thử lại.");
  return j;
}

/* Live updates (Supabase Realtime, public broadcast channel "oss-lobby"). Messages carry no names:
   they only say "the list changed", and the MC screen then reloads it with the password. */
function lobbyPing(event) {
  var c = window.OSS_CONFIG || {};
  if (!c.url) return;
  fetch(c.url.replace(/\/+$/, "") + "/realtime/v1/api/broadcast", {
    method: "POST", headers: { apikey: c.key, "Content-Type": "application/json" },
    body: JSON.stringify({ messages: [{ topic: "oss-lobby", event: event || "confirmed", payload: { at: Date.now() }, private: false }] })
  }).catch(function () {});
}
function lobbyListen(onChange) {
  var c = window.OSS_CONFIG || {}, ws = null, ref = 0, hb = null, wait = 1000, stopped = false;
  if (!c.url || typeof WebSocket === "undefined") return function () {};
  var url = c.url.replace(/\/+$/, "").replace(/^http/, "ws") + "/realtime/v1/websocket?apikey=" + encodeURIComponent(c.key) + "&vsn=1.0.0";
  function send(topic, event, payload) { if (ws && ws.readyState === 1) ws.send(JSON.stringify({ topic: topic, event: event, payload: payload, ref: String(++ref) })); }
  function open() {
    try { ws = new WebSocket(url); } catch (e) { return; }
    ws.onopen = function () {
      wait = 1000;
      send("realtime:oss-lobby", "phx_join", { config: { broadcast: { self: false }, presence: { key: "" }, postgres_changes: [], private: false } });
      clearInterval(hb); hb = setInterval(function () { send("phoenix", "heartbeat", {}); }, 25000);
    };
    ws.onmessage = function (e) { try { var m = JSON.parse(e.data); if (m.event === "broadcast") onChange(m.payload && m.payload.event); } catch (x) {} };
    ws.onclose = function () { clearInterval(hb); if (!stopped) setTimeout(open, wait = Math.min(wait * 2, 30000)); };
  }
  open();
  return function () { stopped = true; clearInterval(hb); if (ws) ws.close(); };
}
