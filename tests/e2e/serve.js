/* Local preview: serves docs/ and answers /rest/v1/rpc/<fn> like Supabase, using a local PostgreSQL.
 *   node tests/e2e/serve.js [port]          (needs PostgreSQL; set OSS_PG to its admin URL)
 *   http://127.0.0.1:8790/            sign-up
 *   http://127.0.0.1:8790/mc.html     MC screen (password: thu)
 *   http://127.0.0.1:8790/demo.html   demo
 */
const http = require("http");
const fs = require("fs");
const path = require("path");
const { Client, Pool } = require("pg");
const { WebSocketServer } = require("ws");
const { build } = require("../../build.js");
const { convert } = require("../../tools/list-to-sql.js");

const ROOT = path.join(__dirname, "..", "..");
const port = +process.argv[2] || 8790;
const ADMIN = process.env.OSS_PG || "postgres://postgres@%2Fvar%2Flib%2Fpostgresql%2Fosstest:5499/postgres";
const DB = "oss_e2e";
const OUT = path.join(ROOT, ".build", "site");
const FNS = ["find_guest", "confirm_guest", "mc_load", "mc_save", "mc_add", "mc_remove"];
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8" };

(async () => {
  const a = new Client({ connectionString: ADMIN });
  await a.connect();
  await a.query(`drop database if exists ${DB} with (force)`);
  await a.query(`create database ${DB}`);
  for (const r of ["anon", "authenticated"]) await a.query(`do $$ begin create role ${r} nologin; exception when duplicate_object then null; end $$`);
  await a.end();
  const url = ADMIN.replace(/\/[^/]*$/, "/" + DB);
  const c = new Client({ connectionString: url });
  await c.connect();
  await c.query("create schema extensions");
  await c.query(fs.readFileSync(path.join(ROOT, "supabase/setup.sql"), "utf8"));
  const list = fs.existsSync(path.join(ROOT, "data/danh-sach.tsv")) ? "data/danh-sach.tsv" : "data/danh-sach-mau.tsv";
  await c.query(convert(fs.readFileSync(path.join(ROOT, list), "utf8")));
  await c.query(`update settings set mc_hash = extensions.crypt('thu', extensions.gen_salt('bf')) where id = 1`);
  await c.query("grant usage on schema public to anon");
  const anon = new Pool({ connectionString: url, options: "-c role=anon" });

  fs.rmSync(OUT, { recursive: true, force: true });
  build(OUT);
  fs.writeFileSync(path.join(OUT, "config.js"), `window.OSS_CONFIG = { url: "http://127.0.0.1:${port}", key: "local-test-key" };\n`);

  /* A small stand-in for Supabase Realtime: joins succeed, and REST broadcasts reach every socket. */
  const sockets = new Set();
  const wss = new WebSocketServer({ noServer: true });
  wss.on("connection", ws => {
    sockets.add(ws); ws.on("close", () => sockets.delete(ws));
    ws.on("message", d => { const m = JSON.parse(d); ws.send(JSON.stringify({ topic: m.topic, event: "phx_reply", payload: { status: "ok", response: {} }, ref: m.ref })); });
  });
  const server = http.createServer(async (req, res) => {
    const u = new URL(req.url, "http://x");
    if (req.method === "POST" && u.pathname === "/realtime/v1/api/broadcast") {
      let body = ""; for await (const ch of req) body += ch;
      for (const msg of JSON.parse(body).messages || [])
        for (const ws of sockets) ws.send(JSON.stringify({ topic: "realtime:" + msg.topic, event: "broadcast", payload: { event: msg.event, payload: msg.payload, type: "broadcast" }, ref: null }));
      res.writeHead(202); return res.end();
    }
    const m = u.pathname.match(/^\/rest\/v1\/rpc\/(\w+)$/);
    if (req.method === "POST" && m) {
      let body = "";
      for await (const ch of req) body += ch;
      let status = 200, out;
      try {
        if (req.headers.apikey !== "local-test-key") { status = 401; throw new Error("No API key"); }
        if (!FNS.includes(m[1])) { status = 404; throw new Error("not found"); }
        const args = JSON.parse(body || "{}"), ks = Object.keys(args);
        const vals = ks.map(k => args[k] && typeof args[k] === "object" && !Array.isArray(args[k]) ? JSON.stringify(args[k]) : args[k]);
        if (m[1] === "mc_save" && Math.random() < (+process.env.OSS_FAIL || 0)) throw Object.assign(new Error("simulated network failure"), { skip: true });
        const r = await anon.query(`select ${m[1]}(${ks.map((k, i) => `${k} => $${i + 1}`).join(", ")}) as r`, vals);
        out = r.rows[0].r;
      } catch (e) { if (status === 200) status = e.skip ? 503 : 400; out = { code: "P0001", message: e.message }; }
      // OSS_DELAY (ms) and OSS_FAIL (0..1, saves only) simulate slow or flaky venue Wi-Fi
      setTimeout(() => { res.writeHead(status, { "Content-Type": "application/json" }); res.end(JSON.stringify(out)); }, +process.env.OSS_DELAY || 200);
      return;
    }
    if (u.pathname === "/_registrations") {
      const r = await c.query("select name, code, emoji, kept, note from registrations order by created_at");
      res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
      return res.end(JSON.stringify(r.rows));
    }
    const f = path.join(OUT, u.pathname === "/" ? "index.html" : path.normalize(u.pathname).replace(/^[/\\]+/, ""));
    if (!f.startsWith(OUT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end("not found"); }
    res.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream" });
    res.end(fs.readFileSync(f));
  });
  server.on("upgrade", (req, sock, head) => {
    if (!req.url.startsWith("/realtime/v1/websocket")) return sock.destroy();
    wss.handleUpgrade(req, sock, head, ws => wss.emit("connection", ws, req));
  });
  server.listen(port, "127.0.0.1", () => console.log(`Preview on http://127.0.0.1:${port}/ (list: ${list}, MC password: thu)`));
})().catch(e => { console.error(e.message); process.exit(1); });
