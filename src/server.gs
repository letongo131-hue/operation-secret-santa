/**
 * OPERATION SECRET SANTA
 *
 * File nay duoc tao tu build.js. Huong dan cai dat: README.md.
 *   Trang khach (ma QR):   <link /exec>
 *   Trang MC (mat khau):   <link /exec>?v=mc
 *   Ban dung thu:          <link /exec>?v=demo
 *
 * Mat khau MC dat trong Cai dat du an > Thuoc tinh tap lenh: MAT_KHAU_MC.
 */
var TEN_DANH_SACH = 'DanhSach';
var TEN_DANG_KY = 'DangKy';
var TEN_TRAN_CO = 'TranCo';
var TIEU_DE_DANG_KY = ['Thời gian', 'Tên', 'Mã mật danh', 'Emoji 1', 'Emoji 2', 'Emoji 3', 'Emoji gợi ý', 'Ghi chú'];
var EMOJI_RE = /\p{RI}\p{RI}|\p{Extended_Pictographic}(\p{EMod}|\u{FE0F})?(\u{200D}\p{Extended_Pictographic}(\p{EMod}|\u{FE0F})?)*/gu;

/* ===== web pages ===== */

function doGet(e) {
  var v = (e && e.parameter && e.parameter.v) || '';
  var page = v === 'mc' ? TRANG_MC : v === 'demo' ? TRANG_DEMO : TRANG_KHACH;
  return HtmlService.createHtmlOutput(page.join('\n'))
    .setTitle(v === 'demo' ? 'Secret Santa – Bản dùng thử' : 'Operation Secret Santa')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/* ===== helpers ===== */

function so_(ten, tieuDe) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var s = ss.getSheetByName(ten);
  if (!s && tieuDe) {
    s = ss.insertSheet(ten);
    s.appendRow(tieuDe);
    s.setFrozenRows(1);
    s.getRange('B:B').setNumberFormat('@');
    s.getRange('D:H').setNumberFormat('@');
  }
  return s;
}

/* Name key for matching: no accents, no case, single spaces. */
function khoa_(t) {
  return String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd')
    .toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
}
function sachTen_(t) {
  return String(t || '').normalize('NFC').replace(/\s+/g, ' ').trim().replace(/^[=+\-@'\s]+/, '').trim().slice(0, 60);
}
function tachEmoji_(t) { return String(t || '').match(EMOJI_RE) || []; }
function laEmoji_(x) {
  x = String(x || '');
  return x.length > 0 && x.length <= 24 && !/[=+@<>&"']/.test(x) && tachEmoji_(x).join('') === x.replace(/\s/g, '');
}

/* The suggested list (sheet DanhSach): header row with Tên, Emoji, Giải thích, Bộ phận. */
function danhSach_() {
  var s = so_(TEN_DANH_SACH);
  if (!s) return [];
  var rows = s.getDataRange().getDisplayValues();
  var h = -1, col = {};
  for (var i = 0; i < Math.min(rows.length, 5) && h < 0; i++) {
    rows[i].forEach(function (x, j) {
      var k = khoa_(x);
      if (k === 'ten') { h = i; col.ten = j; }
      else if (k === 'emoji') col.emoji = j;
      else if (k.indexOf('giai thich') === 0) col.why = j;
      else if (k.indexOf('bo phan') === 0) col.dept = j;
    });
  }
  if (h < 0 || col.emoji === undefined) return [];
  var out = [];
  rows.slice(h + 1).forEach(function (r) {
    var ten = sachTen_(r[col.ten]);
    if (!ten) return;
    var e = tachEmoji_(r[col.emoji]);
    var nick = (ten.match(/\(([^)]+)\)/) || [])[1];
    out.push({
      ten: ten, emoji: e.length === 3 ? e : [], why: col.why !== undefined ? String(r[col.why]).trim() : '',
      dept: col.dept !== undefined ? String(r[col.dept]).trim() : '',
      khoa: khoa_(ten.replace(/\([^)]*\)/g, '')), nick: nick ? khoa_(nick) : ''
    });
  });
  return out;
}

/* Finds one entry by full name (accents optional) or by the nickname in brackets. */
function timTrongDanhSach_(ten, ds) {
  var k = khoa_(String(ten).replace(/\([^)]*\)/g, ''));
  if (!k) return null;
  var hit = ds.filter(function (p) { return p.khoa === k || khoa_(p.ten) === khoa_(ten); });
  if (!hit.length) hit = ds.filter(function (p) { return p.nick && p.nick === k; });
  if (hit.length > 1) {
    var exact = hit.filter(function (p) { return p.ten.normalize('NFC').toLowerCase() === String(ten).normalize('NFC').toLowerCase(); });
    hit = exact.length === 1 ? exact : hit;
  }
  return hit.length === 1 ? hit[0] : hit.length > 1 ? 'nhieu' : null;
}

function dangKy_() {
  var s = so_(TEN_DANG_KY, TIEU_DE_DANG_KY);
  return s.getDataRange().getDisplayValues().slice(1)
    .filter(function (r) { return String(r[1]).trim() !== ''; })
    .map(function (r) {
      return { ten: String(r[1]), c: Number(r[2]), e: [r[3], r[4], r[5]].map(String), goiY: r[6] === 'Có', khoa: khoa_(String(r[1]).replace(/\([^)]*\)/g, '')) };
    });
}

function voiKhoa_(fn) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) throw new Error('Hệ thống đang bận. Bạn thử lại sau vài giây nhé.');
  try { return fn(); } finally { lock.releaseLock(); }
}

/* Game state lives in sheet TranCo as JSON, split over rows (a cell holds 50,000 characters). */
function docTranCo_() {
  var s = so_(TEN_TRAN_CO);
  if (!s) return { absent: [], game: null, undo: [] };
  var n = s.getLastRow();
  if (!n) return { absent: [], game: null, undo: [] };
  var txt = s.getRange(1, 1, n, 1).getValues().map(function (r) { return r[0]; }).join('');
  try {
    var st = JSON.parse(txt);
    st.absent = st.absent || []; st.undo = st.undo || []; st.game = st.game || null;
    return st;
  } catch (e) { return { absent: [], game: null, undo: [] }; }
}
function ghiTranCo_(st) {
  var s = so_(TEN_TRAN_CO);
  if (!s) { s = SpreadsheetApp.getActiveSpreadsheet().insertSheet(TEN_TRAN_CO); s.hideSheet(); }
  var txt = JSON.stringify(st), parts = [];
  for (var i = 0; i < txt.length; i += 40000) parts.push([txt.slice(i, i + 40000)]);
  s.clearContents();
  s.getRange(1, 1, parts.length, 1).setNumberFormat('@').setValues(parts);
  SpreadsheetApp.flush();
}

/* ===== guest page ===== */

/* Step 1: the guest types a full name. Returns only this person's suggestion. */
function timTen(ten) {
  ten = sachTen_(ten);
  if (!ten) throw new Error('Bạn chưa nhập họ tên.');
  if (docTranCo_().game) throw new Error('Trò chơi đã bắt đầu. Hãy gặp MC để được thêm vào.');
  var k = khoa_(ten.replace(/\([^)]*\)/g, ''));
  var p = timTrongDanhSach_(ten, danhSach_());
  if (p === 'nhieu') return { kq: 'nhieu' };
  var key = p ? p.khoa : k;
  if (dangKy_().some(function (r) { return r.khoa === key; })) return { kq: 'da', ten: p ? p.ten : ten };
  if (p) return { kq: 'co', ten: p.ten, emoji: p.emoji, why: p.emoji.length ? p.why : '' };
  return { kq: 'khong', ten: ten };
}

/* Step 2: the guest confirms taking part, with the suggested or their own emojis. */
function xacNhan(ten, emoji) {
  ten = sachTen_(ten);
  if (!ten) throw new Error('Bạn chưa nhập họ tên.');
  if (!Array.isArray(emoji) || emoji.length !== 3 || !emoji.every(laEmoji_)) throw new Error('Bạn cần chọn đủ 3 emoji.');
  return voiKhoa_(function () {
    if (docTranCo_().game) throw new Error('Trò chơi đã bắt đầu. Hãy gặp MC để được thêm vào.');
    var p = timTrongDanhSach_(ten, danhSach_());
    if (p === 'nhieu') throw new Error('Có nhiều người trùng tên này. Hãy gõ đầy đủ có dấu.');
    return ghiDangKy_(p ? p.ten : ten, emoji, p, '');
  });
}

function ghiDangKy_(ten, emoji, p, ghiChu) {
  var ds = dangKy_(), key = p ? p.khoa : khoa_(ten.replace(/\([^)]*\)/g, ''));
  if (ds.some(function (r) { return r.khoa === key; })) throw new Error('Tên này đã xác nhận tham gia rồi. Nếu có nhầm lẫn, hãy báo MC.');
  var used = {};
  ds.forEach(function (r) { used[r.c] = 1; });
  var free = [];
  for (var c = 0; c < GAME.CODENAMES; c++) if (!used[c]) free.push(c);
  if (!free.length) throw new Error('Đã đủ 64 người tham gia. Hãy báo MC.');
  var code = free[Math.floor(Math.random() * free.length)];
  var goiY = !!(p && p.emoji.length && p.emoji.join('') === emoji.join(''));
  so_(TEN_DANG_KY, TIEU_DE_DANG_KY).appendRow([new Date(), ten, code].concat(emoji, [goiY ? 'Có' : 'Không', ghiChu || (p ? '' : 'Ngoài danh sách')]));
  SpreadsheetApp.flush();
  return { ten: ten, c: code, codename: GAME.codename(code), emoji: emoji };
}

/* ===== MC page ===== */

function kiemTraMatKhau_(mk) {
  var dung = PropertiesService.getScriptProperties().getProperty('MAT_KHAU_MC');
  if (!dung) throw new Error('Chưa đặt mật khẩu MC. Mở Apps Script > Cài đặt dự án > Thuộc tính tập lệnh và thêm MAT_KHAU_MC.');
  if (String(mk || '') !== dung) { Utilities.sleep(1000); throw new Error('Sai mật khẩu.'); }
}

function cheDo_(st) {
  var v = GAME.view(st);
  if (v.phase === 'setup') {
    var reg = dangKy_(), absent = {};
    st.absent.forEach(function (k) { absent[k] = 1; });
    var done = {};
    reg.forEach(function (r) { done[r.khoa] = 1; });
    v.players = reg.map(function (r) { return { id: r.khoa, name: r.ten, on: !absent[r.khoa] }; });
    v.present = v.players.filter(function (p) { return p.on; }).length;
    var ds = danhSach_();
    v.listTotal = ds.length;
    v.waiting = ds.filter(function (p) { return !done[p.khoa]; }).map(function (p) { return p.ten; });
    v.url = ScriptApp.getService().getUrl();
  }
  return v;
}

function mcTrangThai(mk) {
  kiemTraMatKhau_(mk);
  return cheDo_(docTranCo_());
}

function mcLam(mk, viec, du) {
  kiemTraMatKhau_(mk);
  du = du || {};
  return voiKhoa_(function () {
    var st = docTranCo_(), extra = {};
    if (viec === 'vang') {
      if (st.game) throw new Error('Trò chơi đang diễn ra.');
      var i = st.absent.indexOf(du.id);
      if (i >= 0) st.absent.splice(i, 1); else st.absent.push(String(du.id));
    } else if (viec === 'them') {
      if (st.game) throw new Error('Trò chơi đang diễn ra. Hãy chơi lại từ đầu nếu muốn thêm người.');
      var ten = sachTen_(du.ten);
      if (!ten) throw new Error('Bạn chưa nhập tên.');
      var p = timTrongDanhSach_(ten, danhSach_());
      if (p === 'nhieu') throw new Error('Có nhiều người trùng tên này. Hãy gõ đầy đủ có dấu.');
      var e = Array.isArray(du.emoji) && du.emoji.length ? du.emoji : (p && p.emoji.length ? p.emoji : null);
      if (!e || e.length !== 3 || !e.every(laEmoji_)) throw new Error('Người này không có emoji gợi ý. Hãy chọn đủ 3 emoji.');
      extra.added = ghiDangKy_(p ? p.ten : ten, e, p, 'MC thêm');
    } else if (viec === 'batDau') {
      var abs = {};
      st.absent.forEach(function (k) { abs[k] = 1; });
      var ds = danhSach_(), info = {};
      ds.forEach(function (q) { info[q.khoa] = q; });
      var players = dangKy_().filter(function (r) { return !abs[r.khoa]; }).map(function (r) {
        var q = info[r.khoa];
        return { name: r.ten, c: r.c, e: r.e, why: r.goiY && q ? q.why : '', dept: q ? q.dept : '' };
      });
      GAME.start(st, players);
      extra.spin = players.map(function (x) { return x.name; });
    } else if (viec === 'chon') {
      GAME.choose(st, du.num == null ? null : Number(du.num));
    } else if (viec === 'tra') {
      GAME.answer(st, !!du.win);
    } else if (viec === 'tiep') {
      GAME.next(st);
    } else if (viec === 'lui') {
      GAME.undo(st);
    } else if (viec === 'lamLai') {
      if (du.confirm !== true) throw new Error('Hãy bấm lần nữa để xác nhận.');
      GAME.reset(st);
    } else {
      throw new Error('Không có thao tác này.');
    }
    ghiTranCo_(st);
    extra.view = cheDo_(st);
    return extra;
  });
}
