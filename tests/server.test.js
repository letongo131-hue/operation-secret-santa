const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const { build } = require("../build.js");
const { makeGoogle, loadCode } = require("./fake-google.js");

const SRC = build();
const NAMES = ["doGet", "timTen", "xacNhan", "mcTrangThai", "mcLam", "docTranCo_", "danhSach_"];
const LIST = path.join(__dirname, "..", "data", "danh-sach.tsv");
const SAMPLE = path.join(__dirname, "..", "data", "danh-sach-mau.tsv");
const TSV = fs.readFileSync(fs.existsSync(LIST) ? LIST : SAMPLE, "utf8");
const PASS = "mat-khau-thu";

function setup(withList = true, props = { MAT_KHAU_MC: PASS }) {
  const g = makeGoogle({ props });
  if (withList) g.pasteTsv("DanhSach", TSV);
  return { g, s: loadCode(SRC, g, NAMES) };
}
const rows = g => g.sheets.DangKy ? g.sheets.DangKy.rows.slice(1) : [];
const listRows = TSV.trim().split("\n").slice(1).map(l => l.split("\t"));
const first = listRows[0];           // [#, name, emojis, why, dept]
const RE = /\p{RI}\p{RI}|\p{Extended_Pictographic}(\p{EMod}|\u{FE0F})?(\u{200D}\p{Extended_Pictographic}(\p{EMod}|\u{FE0F})?)*/gu;

test("the list reads with 3 emojis per person", () => {
  const { s } = setup();
  const ds = s.danhSach_();
  assert.strictEqual(ds.length, listRows.length);
  assert.ok(ds.every(p => p.emoji.length === 3), "every row splits into 3 emojis");
});

test("a guest finds their suggestion by full name, with or without accents", () => {
  const { s } = setup();
  const r = s.timTen(first[1]);
  assert.strictEqual(r.kq, "co");
  assert.strictEqual(r.ten, first[1]);
  assert.deepStrictEqual(r.emoji, first[2].match(RE));
  assert.deepStrictEqual(Object.keys(r).sort(), ["emoji", "kq", "ten", "why"], "only this person's data");
  const plain = first[1].normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[đĐ]/g, "d").toUpperCase();
  assert.strictEqual(s.timTen("  " + plain + " ").ten, first[1]);
  assert.strictEqual(s.timTen("Người Không Có Thật").kq, "khong");
  assert.throws(() => s.timTen("   "), /chưa nhập/);
});

test("names with a nickname match with or without the nickname", () => {
  const nick = listRows.find(r => /\(/.test(r[1]));
  if (!nick) return;
  const { s } = setup();
  const full = nick[1], bare = full.replace(/\s*\([^)]*\)/, ""), alias = full.match(/\(([^)]+)\)/)[1];
  for (const t of [full, bare, alias]) assert.strictEqual(s.timTen(t).ten, full, t);
});

test("confirming with the suggestion, then again, then with own emojis", () => {
  const { g, s } = setup();
  const sug = first[2].match(RE);
  const r = s.xacNhan(first[1], sug);
  assert.ok(r.c >= 0 && r.c < 64);
  assert.ok(r.codename.startsWith("Điệp viên"));
  assert.deepStrictEqual(g.sheets.DangKy.rows[0], ["Thời gian", "Tên", "Mã mật danh", "Emoji 1", "Emoji 2", "Emoji 3", "Emoji gợi ý", "Ghi chú"]);
  assert.strictEqual(rows(g)[0][6], "Có");
  assert.strictEqual(s.timTen(first[1]).kq, "da", "a second visit is told they already confirmed");
  assert.throws(() => s.xacNhan(first[1], sug), /đã xác nhận/);
  const second = listRows[1];
  s.xacNhan(second[1], ["🎄", "🎅", "⛄"]);
  assert.strictEqual(rows(g)[1][6], "Không");
  s.xacNhan("Khách Ngoài Danh Sách", ["🎄", "🎅", "⛄"]);
  assert.strictEqual(rows(g)[2][7], "Ngoài danh sách");
  assert.throws(() => s.xacNhan("Ai Đó", ["🎄", "a", "⛄"]), /đủ 3 emoji/);
  assert.throws(() => s.xacNhan("Ai Đó", ["🎄", "⛄"]), /đủ 3 emoji/);
  assert.throws(() => s.xacNhan("Ai Đó", ["🎄", "<b>", "⛄"]), /đủ 3 emoji/);
  assert.strictEqual(s.xacNhan("=Hack Er", ["🎄", "🎅", "⛄"]).ten, "Hack Er", "formula prefix stripped");
  const codes = rows(g).map(r => r[2]);
  assert.strictEqual(new Set(codes).size, codes.length, "codenames are unique");
});

test("the MC page needs the password", () => {
  const { s } = setup();
  assert.throws(() => s.mcTrangThai("sai"), /Sai mật khẩu/);
  assert.throws(() => s.mcLam("", "batDau"), /Sai mật khẩu/);
  const none = setup(true, {});
  assert.throws(() => none.s.mcTrangThai("x"), /Chưa đặt mật khẩu/);
  assert.strictEqual(s.mcTrangThai(PASS).phase, "setup");
});

test("full event: confirmations, absence, late guest, game to the end, no leaks", () => {
  const { g, s } = setup();
  listRows.forEach((r, i) => { if (i % 9 !== 8) s.xacNhan(r[1], i % 4 ? r[2].match(RE) : ["🎄", "🎅", "⛄"]); });
  let v = s.mcTrangThai(PASS);
  const confirmed = v.players.length;
  assert.strictEqual(v.waiting.length, listRows.length - confirmed, "not-yet-confirmed names are listed");
  assert.ok(!JSON.stringify(v).match(/Emoji|codename|"c":/), "start screen shows names only");
  for (const p of v.players) assert.deepStrictEqual(Object.keys(p).sort(), ["id", "name", "on"]);
  v = s.mcLam(PASS, "vang", { id: v.players[0].id }).view;
  assert.strictEqual(v.present, confirmed - 1);
  const late = listRows.find((r, i) => i % 9 === 8);
  const added = s.mcLam(PASS, "them", { ten: late[1], emoji: [] }).added;
  assert.deepStrictEqual(added.emoji, late[2].match(RE), "a listed late guest gets the suggestion");
  assert.throws(() => s.mcLam(PASS, "them", { ten: "Ai Mới", emoji: [] }), /chọn đủ 3 emoji/);
  const start = s.mcLam(PASS, "batDau");
  assert.strictEqual(start.spin.length, confirmed, "present players = confirmed - 1 absent + 1 late guest");
  assert.throws(() => s.timTen(listRows[8][1]), /đã bắt đầu/, "sign-up closes when the game starts");
  assert.throws(() => s.mcLam(PASS, "tra", { win: true }), /bước khác/, "wrong phase");
  const keep = new Map(listRows.map(r => [r[1], r[3]]));
  let elves = 0, whys = 0;
  for (;;) {
    let r = s.mcLam(PASS, "chon", { num: null });
    const vc = r.view;
    if (vc.from != null) elves++;
    const st = s.docTranCo_(), santa = st.game.ps[st.game.t].name;
    const shown = JSON.stringify(Object.fromEntries(Object.entries(vc).filter(([k]) => k !== "suspects")));
    assert.ok(!shown.includes(santa), "clue screen must not name the Santa");
    for (const k of ["first", "elf", "ps", "t", "why", "santa"]) assert.ok(!(k in vc), k);
    const rv = s.mcLam(PASS, "tra", { win: Math.random() < .5 }).view;
    if (rv.why) { whys++; assert.strictEqual(rv.why, keep.get(rv.santa)); }
    r = s.mcLam(PASS, "tiep");
    if (r.view.phase === "end") { v = r.view; break; }
  }
  assert.strictEqual(v.log.length, confirmed);
  assert.strictEqual(elves, 5);
  assert.ok(whys > 0, "the reveal decodes suggested emojis");
  assert.ok(g.sheets.TranCo.hidden);
  s.mcLam(PASS, "lui");
  assert.strictEqual(s.mcTrangThai(PASS).phase, "reveal", "undo works after the end");
  assert.throws(() => s.mcLam(PASS, "lamLai", {}), /lần nữa/);
  v = s.mcLam(PASS, "lamLai", { confirm: true }).view;
  assert.strictEqual(v.phase, "setup");
  assert.strictEqual(v.players.length, confirmed + 1, "registrations (plus the late guest) are kept");
  assert.strictEqual(v.present, v.players.length - 1, "absences are kept after a reset");
});

test("a 64-player game state is split across rows and reads back the same", () => {
  const { g, s } = setup(false);
  for (let i = 0; i < 64; i++) s.xacNhan("Khách Thử Số " + i + " Dài Tên Để Lớn Hơn", ["👨‍👩‍👧", "🇻🇳", "🧚‍♀️"]);
  s.mcLam(PASS, "batDau");
  for (let i = 0; i < 30; i++) { s.mcLam(PASS, "chon", { num: null }); s.mcLam(PASS, "tra", { win: true }); s.mcLam(PASS, "tiep"); }
  const st = s.docTranCo_();
  assert.strictEqual(st.game.log.length, 30);
  assert.ok(g.sheets.TranCo.rows.every(r => String(r[0]).length <= 40000));
});

test("doGet serves three separate pages", () => {
  const { s } = setup();
  const guest = s.doGet({ parameter: {} }), mc = s.doGet({ parameter: { v: "mc" } }), demo = s.doGet({ parameter: { v: "demo" } });
  assert.match(guest.getContent(), /GuestUI\(\{/);
  assert.match(mc.getContent(), /Màn hình MC/);
  assert.match(demo.getContent(), /Bản dùng thử/);
  assert.ok(!/timTen|xacNhan/.test(demo.getContent().replace(/function GuestUI[\s\S]*?\n}\n/, "")), "the demo never calls the real server");
  assert.ok(!demo.getContent().includes(first[1]), "the demo does not contain the real list");
});
