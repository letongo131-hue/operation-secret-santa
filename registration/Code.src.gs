/**
 * OPERATION SECRET SANTA - trang dang ky cho khach
 *
 * File nay duoc tao tu registration/build.py. Dan toan bo vao
 * Google Sheet > Tien ich mo rong > Apps Script, roi Trien khai > Ung dung web:
 * Thuc thi duoi ten: Toi. Ai co quyen truy cap: Bat ky ai.
 *
 * Danh sach nam o trang tinh DangKy. Tai ve bang
 * Tep > Tai xuong > Gia tri phan tach bang dau phay (.csv) khi dang mo the DangKy.
 */
const SO_MAT_DANH = 64;
const TEN_TRANG = 'DangKy';
const TIEU_DE = ['Thời gian', 'Tên', 'Mã mật danh', 'Emoji 1', 'Emoji 2', 'Emoji 3'];

function doGet() {
  return HtmlService.createHtmlOutput(TRANG.join('\n'))
    .setTitle('Operation Secret Santa')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

function trangDangKy_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let s = ss.getSheetByName(TEN_TRANG);
  if (!s) {
    s = ss.insertSheet(TEN_TRANG);
    s.appendRow(TIEU_DE);
    s.setFrozenRows(1);
  }
  // Ten va emoji luon la chu, de Sheets khong doi "1/2" thanh ngay thang.
  s.getRange('B:B').setNumberFormat('@');
  s.getRange('D:F').setNumberFormat('@');
  return s;
}

function dsDangKy_(s) {
  return s.getDataRange().getValues().slice(1)
    .filter(function (r) { return String(r[1]) !== ''; })
    .map(function (r) { return { name: String(r[1]), c: Number(r[2]) }; });
}

function chuanHoa_(t) { return String(t).normalize('NFC').toLowerCase(); }

function dangKy(ten, emoji) {
  ten = String(ten || '').normalize('NFC').replace(/\s+/g, ' ').trim()
    .replace(/^[=+\-@'\s]+/, '').trim().slice(0, 40);
  if (!ten) throw new Error('Bạn chưa nhập tên.');
  if (!Array.isArray(emoji) || emoji.length !== 3) throw new Error('Bạn cần chọn đủ 3 emoji.');
  emoji = emoji.map(function (x) { return String(x).trim().slice(0, 24); });
  if (emoji.some(function (x) {
    return !/\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(x) || /[=+@<>]/.test(x);
  })) throw new Error('Có emoji chưa hợp lệ. Bạn chọn lại nhé.');

  const khoa = LockService.getScriptLock();
  if (!khoa.tryLock(20000)) throw new Error('Đang có nhiều người đăng ký cùng lúc. Bạn bấm gửi lại nhé.');
  try {
    const s = trangDangKy_();
    const ds = dsDangKy_(s);
    const t = chuanHoa_(ten);
    if (ds.some(function (p) { return chuanHoa_(p.name) === t; }))
      throw new Error('Tên này đã có người đăng ký. Nếu bạn trùng tên với người khác, hãy ghi thêm họ.');
    const daDung = {};
    ds.forEach(function (p) { daDung[p.c] = true; });
    const con = [];
    for (let i = 0; i < SO_MAT_DANH; i++) if (!daDung[i]) con.push(i);
    if (!con.length) throw new Error('Đã đủ người đăng ký. Bạn báo ban tổ chức nhé.');
    const c = con[Math.floor(Math.random() * con.length)];
    s.appendRow([new Date(), ten, c].concat(emoji));
    SpreadsheetApp.flush();
    return c;
  } finally {
    khoa.releaseLock();
  }
}

// ----- Trang dang ky (tao tu registration/guest.html, khong sua tay) -----
/*TRANG*/
