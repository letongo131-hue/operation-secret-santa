/* Runs supabase/setup.sql on a real PostgreSQL and calls the functions as the web role (anon),
 * the way Supabase's API does. Needs a local PostgreSQL; skipped if none is reachable.
 *   OSS_PG="postgres://postgres@localhost:5432/postgres" node --test tests/db.test.js
 */
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const { Client, Pool } = require("pg");
const GAME = require("../src/game.js");
const { convert } = require("../tools/list-to-sql.js");

const ROOT = path.join(__dirname, "..");
const ADMIN = process.env.OSS_PG || "postgres://postgres@%2Fvar%2Flib%2Fpostgresql%2Fosstest:5499/postgres";
const DB = "oss_test";
const PASS = "mat-khau-thu";
const LISTFILE = fs.existsSync(path.join(ROOT, "data/danh-sach.tsv")) ? "data/danh-sach.tsv" : "data/danh-sach-mau.tsv";
const TSV = fs.readFileSync(path.join(ROOT, LISTFILE), "utf8");
const LIST = TSV.trim().split("\n").slice(1).map(l => l.split("\t"));
const EMRE = /\p{RI}\p{RI}|\p{Extended_Pictographic}(\p{EMod}|\u{FE0F})?(\u{200D}\p{Extended_Pictographic}(\p{EMod}|\u{FE0F})?)*/gu;
const emo = s => s.match(EMRE);
const key = n => GAME.nameKey(n) || GAME.nameAlias(n);
/* How the pages send a name: the whole key, the key without the nickname, and whether it was picked from a list. */
const who = (n, exact = true) => ({ p_key: GAME.fullKey(n), p_base: GAME.nameKey(n) || GAME.fullKey(n), p_exact: exact });

let pool = null, skip = false;

async function fresh(withPassword = true) {
  const a = new Client({ connectionString: ADMIN });
  await a.connect();
  if (pool) { await pool.end(); pool = null; }
  await a.query(`drop database if exists ${DB} with (force)`);
  await a.query(`create database ${DB}`);
  for (const r of ["anon", "authenticated"]) await a.query(`do $$ begin create role ${r} nologin; exception when duplicate_object then null; end $$`);
  await a.end();
  const url = ADMIN.replace(/\/[^/]*$/, "/" + DB);
  const c = new Client({ connectionString: url });
  await c.connect();
  await c.query("create schema extensions");
  const setup = fs.readFileSync(path.join(ROOT, "supabase/setup.sql"), "utf8");
  await c.query(setup);
  await c.query(setup);  // running it twice must be safe
  await c.query(convert(TSV));
  if (withPassword) await c.query(`update settings set mc_hash = extensions.crypt($1, extensions.gen_salt('bf')) where id = 1`, [PASS]);
  for (const r of ["anon", "authenticated"]) await c.query(`grant usage on schema public to ${r}`);
  await c.end();
  pool = new Pool({ connectionString: url, max: 25, options: "-c role=anon" });
  pool.on("error", () => {});  // idle connections closed when the next test recreates the database
}
/* Like a PostgREST call: named arguments, as the anon role. */
async function rpc(fn, args = {}) {
  const ks = Object.keys(args);
  const vals = ks.map(k => (args[k] && typeof args[k] === "object" && !Array.isArray(args[k])) ? JSON.stringify(args[k]) : args[k]);
  const r = await pool.query(`select ${fn}(${ks.map((k, i) => `${k} => $${i + 1}`).join(", ")}) as r`, vals);
  return r.rows[0].r;
}
const fails = async (p, re) => { await assert.rejects(p, e => re.test(e.message), String(re)); };

test.before(async () => {
  try { const c = new Client({ connectionString: ADMIN }); await c.connect(); await c.end(); }
  catch (e) { skip = true; }
});
test.after(async () => { if (pool) await pool.end(); });
const t = (name, fn) => test(name, async ctx => { if (skip) return ctx.skip("no PostgreSQL"); await fn(); });

t("the web role cannot touch the tables or the private helpers", async () => {
  await fresh();
  for (const tbl of ["suggestions", "registrations", "game", "settings"]) await fails(pool.query(`select * from ${tbl}`), /permission denied/);
  await fails(pool.query("insert into registrations (key, name, code, emoji) values ('x','x',1,'{a,b,c}')"), /permission denied/);
  await fails(rpc("oss_register", { p_key: "x", p_base: "x", p_exact: false, p_name: "X", p_emoji: ["🎄", "🎅", "⛄"], p_note: "" }), /permission denied/);
  await fails(rpc("oss_check_mc", { p_pass: "x" }), /permission denied/);
  await fails(rpc("oss_notify", { p_event: "x" }), /permission denied/);
});

t("a guest finds only their own suggestion, by full name, without accents, or by nickname", async () => {
  await fresh();
  const [, name, e, why] = LIST[0];
  let r = await rpc("find_guest", { ...who(name), p_name: name });
  assert.deepStrictEqual(r, { kq: "co", ten: name, emoji: emo(e), why });
  const plain = name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[đĐ]/g, "d").toUpperCase();
  assert.strictEqual((await rpc("find_guest", { ...who(plain), p_name: plain })).ten, name);
  const nick = LIST.find(x => /\(/.test(x[1]));
  if (nick) for (const typed of [nick[1], nick[1].match(/\(([^)]+)\)/)[1]])
    assert.strictEqual((await rpc("find_guest", { ...who(typed, false), p_name: typed })).ten, nick[1], typed);
  // two people who share a name: typing it asks which one; picking one finds that person
  const twin = LIST.find(x => /\(/.test(x[1]) && LIST.some(o => o !== x && o[1] === x[1].replace(/\s*\(.*\)/, "")));
  if (twin) {
    const bare = twin[1].replace(/\s*\(.*\)/, "");
    const r2 = await rpc("find_guest", { ...who(bare, false), p_name: bare });
    assert.strictEqual(r2.kq, "chon"); assert.deepStrictEqual(r2.options.slice().sort(), [bare, twin[1]].sort());
    assert.strictEqual((await rpc("find_guest", { ...who(bare), p_name: bare })).ten, bare);
    assert.strictEqual((await rpc("find_guest", { ...who(twin[1]), p_name: twin[1] })).ten, twin[1]);
    await fails(rpc("confirm_guest", { ...who(bare, false), p_name: bare, p_emoji: ["🎄", "🎅", "⛄"] }), /chọn đúng tên/);
  }
  assert.strictEqual((await rpc("find_guest", { p_key: key("Người Không Có Thật"), p_name: "Người Không Có Thật" })).kq, "khong");
  await fails(rpc("find_guest", { p_key: "", p_name: "" }), /chưa nhập/);
});

t("confirming: suggestion kept, changed, outsider, twice, bad emojis", async () => {
  await fresh();
  const [, a, ea] = LIST[0], [, b] = LIST[1];
  const rep = LIST.find(x => new Set(emo(x[2])).size < 3);
  if (rep) assert.strictEqual((await rpc("confirm_guest", { ...who(rep[1]), p_name: rep[1], p_emoji: emo(rep[2]) })).ten, rep[1], "a suggestion that repeats an emoji is accepted");
  const r = await rpc("confirm_guest", { ...who(a), p_name: a, p_emoji: emo(ea) });
  assert.ok(r.c >= 0 && r.c < 64 && r.ten === a);
  assert.strictEqual((await rpc("find_guest", { ...who(a), p_name: a })).kq, "da");
  await fails(rpc("confirm_guest", { ...who(a), p_name: a, p_emoji: emo(ea) }), /đã xác nhận/);
  await rpc("confirm_guest", { ...who(b), p_name: b, p_emoji: ["🎄", "🎅", "⛄"] });
  const o = await rpc("confirm_guest", { p_key: key("=Khách Ngoài"), p_name: "=Khách Ngoài", p_emoji: ["🎄", "🎅", "⛄"] });
  assert.strictEqual(o.ten, "Khách Ngoài", "formula prefix stripped");
  for (const bad of [["🎄", "🎅"], ["🎄", "a", "⛄"], ["🎄", "<b>", "⛄"], ["🎄", "=1", "⛄"]])
    await fails(rpc("confirm_guest", { p_key: "ai do", p_name: "Ai Đó", p_emoji: bad }), /3 emoji/);
  const d = await rpc("mc_load", { p_pass: PASS });
  const byName = Object.fromEntries(d.players.map(p => [p.name, p]));
  assert.ok(byName[a].why, "kept suggestion carries its riddle");
  assert.strictEqual(byName[b].why, "", "changed emojis carry no riddle");
});

t("20 phones confirming at the same moment get 20 different codenames", async () => {
  await fresh();
  const rs = await Promise.all(LIST.slice(0, 20).map(r => rpc("confirm_guest", { ...who(r[1]), p_name: r[1], p_emoji: emo(r[2]) })));
  assert.strictEqual(new Set(rs.map(x => x.c)).size, 20);
});

t("the 65th person is refused", async () => {
  await fresh();
  for (let i = 0; i < 64; i++) await rpc("confirm_guest", { p_key: "khach " + i, p_name: "Khách " + i, p_emoji: ["🎄", "🎅", "⛄"] });
  await fails(rpc("confirm_guest", { p_key: "khach 64", p_name: "Khách 64", p_emoji: ["🎄", "🎅", "⛄"] }), /64/);
});

t("the MC functions need the password", async () => {
  await fresh(false);
  await fails(rpc("mc_load", { p_pass: "x" }), /Chưa đặt mật khẩu/);
  await fresh();
  await fails(rpc("mc_load", { p_pass: "sai" }), /Sai mật khẩu/);
  await fails(rpc("mc_save", { p_pass: "", p_state: { absent: [], game: null, undo: [] }, p_version: 0 }), /Sai mật khẩu/);
  await fails(rpc("mc_add", { p_pass: "sai", p_key: "a", p_name: "A", p_emoji: [] }), /Sai mật khẩu/);
  await fails(rpc("mc_remove", { p_pass: "sai", p_key: "a" }), /Sai mật khẩu/);
  const d = await rpc("mc_load", { p_pass: PASS });
  assert.strictEqual(d.listTotal, LIST.length);
  assert.strictEqual(d.waiting.length, LIST.length);
  assert.strictEqual(d.version, 0);
});

t("a second MC screen with an old version cannot overwrite the game", async () => {
  await fresh();
  const st = { absent: ["x"], game: null, undo: [] };
  assert.strictEqual(await rpc("mc_save", { p_pass: PASS, p_state: st, p_version: 0 }), 1);
  await fails(rpc("mc_save", { p_pass: PASS, p_state: st, p_version: 0 }), /màn hình MC khác/);
});

/* The MC page's logic, as in src/mc-ui.js: load, change a copy with game.js, save with the version. */
async function mcStep(m, fn) {
  const next = JSON.parse(JSON.stringify(m.S));
  const extra = fn(next) || {};
  m.ver = await rpc("mc_save", { p_pass: PASS, p_state: next, p_version: m.ver });
  m.S = next;
  return extra;
}
async function mcLoad() {
  const d = await rpc("mc_load", { p_pass: PASS });
  return { D: d, S: d.state, ver: d.version };
}

t("full event: confirmations, late guest, absence, a whole game, restart in the middle, reset", async () => {
  await fresh();
  const skipped = LIST.filter((_, i) => i % 9 === 8);
  for (const [i, r] of LIST.entries()) if (i % 9 !== 8)
    await rpc("confirm_guest", { ...who(r[1]), p_name: r[1], p_emoji: i % 4 ? emo(r[2]) : ["🎄", "🎅", "⛄"] });
  const added = await rpc("mc_add", { p_pass: PASS, p_key: key(skipped[0][1]), p_name: skipped[0][1], p_emoji: [] });
  assert.deepStrictEqual(added.emoji, emo(skipped[0][2]), "a listed late guest gets the suggestion");
  await fails(rpc("mc_add", { p_pass: PASS, p_key: "ai moi", p_name: "Ai Mới", p_emoji: [] }), /chọn đủ 3 emoji/);
  let m = await mcLoad();
  const total = m.D.players.length;
  assert.strictEqual(m.D.waiting.length, LIST.length - total);
  // someone is absent: the MC sends them back to "not yet confirmed"; they can confirm again
  const gone = m.D.players[0];
  await rpc("mc_remove", { p_pass: PASS, p_key: gone.id });
  m = await mcLoad();
  assert.strictEqual(m.D.players.length, total - 1);
  assert.ok(m.D.waiting.includes(gone.name) || !LIST.some(r => r[1] === gone.name), "back in the not-yet-confirmed list");
  assert.strictEqual((await rpc("find_guest", { ...who(gone.name), p_name: gone.name })).kq !== "da", true, "they can sign up again");
  await rpc("mc_remove", { p_pass: PASS, p_key: "khong co ai" });  // removing nobody is harmless
  // the MC chooses who opens the game
  const opener = m.D.players[3];
  await mcStep(m, st => GAME.start(st, m.D.players.map(p => ({ name: p.name, c: p.c, e: p.e, why: p.why, dept: p.dept })), undefined, 3));
  assert.strictEqual(m.S.game.ps[m.S.game.first].name, opener.name, "the chosen player opens");
  await fails(rpc("mc_remove", { p_pass: PASS, p_key: opener.id }), /đang diễn ra/);
  await fails(rpc("find_guest", { p_key: key(skipped[1][1]), p_name: skipped[1][1] }), /đã bắt đầu/);
  await fails(rpc("confirm_guest", { p_key: key(skipped[1][1]), p_name: skipped[1][1], p_emoji: emo(skipped[1][2]) }), /đã bắt đầu/);
  await fails(rpc("mc_add", { p_pass: PASS, p_key: "ai moi", p_name: "Ai Mới", p_emoji: ["🎄", "🎅", "⛄"] }), /đang diễn ra/);
  let elves = 0, whys = 0, turns = 0;
  for (;;) {
    await mcStep(m, st => GAME.choose(st, null));
    turns++;
    const v = GAME.view(m.S);
    if (v.from != null) elves++;
    await mcStep(m, st => GAME.answer(st, Math.random() < .5));
    const rv = GAME.view(m.S);
    if (rv.why) whys++;
    await mcStep(m, st => GAME.next(st));
    if (turns === 10) {  // the laptop restarts: a fresh load resumes the same turn
      const before = JSON.stringify(GAME.view(m.S));
      m = await mcLoad();
      assert.strictEqual(JSON.stringify(GAME.view(m.S)), before);
    }
    if (m.S.game.phase === "end") break;
  }
  assert.strictEqual(turns, total - 1);
  assert.strictEqual(m.S.game.log.length, total - 1);
  assert.strictEqual(m.S.game.log[0].p, m.S.game.first);
  assert.strictEqual(elves, GAME.elfCount(total - 1));
  assert.ok(whys > 0, "reveals decode suggested emojis");
  await mcStep(m, st => GAME.reset(st));
  m = await mcLoad();
  assert.strictEqual(m.S.game, null);
  assert.strictEqual(m.D.players.length, total - 1, "confirmations are kept after a reset");
});
