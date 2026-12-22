/* Local preview of the Apps Script app: runs dist/Code.gs in Node against fake Google
 * services and serves the three pages with google.script.run wired to it.
 *   node tests/e2e/serve.js [port] [--sample]
 *   http://127.0.0.1:8790/          guest page
 *   http://127.0.0.1:8790/?v=mc     MC page (password: thu)
 *   http://127.0.0.1:8790/?v=demo   demo
 */
const http = require("http");
const fs = require("fs");
const path = require("path");
const { build } = require("../../build.js");
const { makeGoogle, loadCode } = require("../fake-google.js");

const ROOT = path.join(__dirname, "..", "..");
const port = +process.argv[2] || 8790;
const listFile = !process.argv.includes("--sample") && fs.existsSync(path.join(ROOT, "data", "danh-sach.tsv")) ? "danh-sach.tsv" : "danh-sach-mau.tsv";
const g = makeGoogle({ props: { MAT_KHAU_MC: "thu" }, url: `http://127.0.0.1:${port}/` });
g.pasteTsv("DanhSach", fs.readFileSync(path.join(ROOT, "data", listFile), "utf8"));
const API = ["doGet", "timTen", "xacNhan", "mcTrangThai", "mcLam"];
const s = loadCode(build(), g, API);

const SHIM = `<script>window.google={script:{get run(){let ok=()=>{},no=()=>{};const r=new Proxy({},{get(_,k){
if(k==="withSuccessHandler")return f=>(ok=f,r);if(k==="withFailureHandler")return f=>(no=f,r);
return(...a)=>fetch("/rpc",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({fn:k,args:a})})
.then(x=>x.json()).then(j=>j.ok?ok(j.value):no(new Error(j.error))).catch(e=>no(e))}});return r}}};</script>`;

http.createServer((req, res) => {
  const u = new URL(req.url, "http://x");
  if (req.method === "POST" && u.pathname === "/rpc") {
    let body = "";
    req.on("data", c => body += c);
    req.on("end", () => {
      const { fn, args } = JSON.parse(body);
      let out;
      try {
        if (!API.includes(fn) || fn === "doGet") throw new Error("not callable: " + fn);
        out = { ok: true, value: JSON.parse(JSON.stringify(s[fn](...args))) };
      } catch (e) { out = { ok: false, error: e.message }; }
      setTimeout(() => { res.writeHead(200, { "Content-Type": "application/json" }); res.end(JSON.stringify(out)); }, 250);
    });
    return;
  }
  if (u.pathname === "/sheet") { res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" }); return res.end(JSON.stringify(g.sheets.DangKy ? g.sheets.DangKy.rows : [])); }
  if (u.pathname !== "/") { res.writeHead(404); return res.end(); }
  const page = s.doGet({ parameter: Object.fromEntries(u.searchParams) }).getContent();
  res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
  res.end(page.replace("<head>", "<head>" + SHIM));
}).listen(port, "127.0.0.1", () => console.log(`Preview on http://127.0.0.1:${port}/ (list: ${listFile}, MC password: thu)`));
