/* Builds dist/Code.gs, the one file to paste into Google Apps Script.
 * Run: node build.js
 * Every non-ASCII character becomes an escape (\uXXXX, or \u{...} for emojis),
 * so Code.gs is pure ASCII and the Apps Script editor cannot mangle it.
 * Also writes .build/*.html (the assembled pages) for local testing.
 */
const fs = require("fs");
const path = require("path");
const SRC = path.join(__dirname, "src");

function include(file, seen = []) {
  if (seen.includes(file)) throw new Error("include loop: " + file);
  const text = fs.readFileSync(path.join(SRC, file), "utf8");
  return text.replace(/\/\*@include ([\w./-]+)\*\//g, (_, f) => include(f, seen.concat(file)).replace(/\s+$/, ""));
}

function jsString(s) {
  let out = "";
  for (const ch of s) {
    const o = ch.codePointAt(0);
    if (ch === "\\") out += "\\\\";
    else if (ch === '"') out += '\\"';
    else if (o < 0x20) out += JSON.stringify(ch).slice(1, -1);
    else if (o < 0x7f) out += ch;
    else if (o <= 0xffff) out += "\\u" + o.toString(16).padStart(4, "0");
    else out += "\\u{" + o.toString(16).toUpperCase() + "}";
  }
  return '"' + out + '"';
}
/* Escapes non-ASCII inside JS source (they only appear in strings, regexes and comments). */
function asciiSource(s) {
  let out = "";
  for (const ch of s) {
    const o = ch.codePointAt(0);
    out += o < 0x7f ? ch : o <= 0xffff ? "\\u" + o.toString(16).padStart(4, "0") : "\\u{" + o.toString(16).toUpperCase() + "}";
  }
  return out;
}
function pageArray(name, html) {
  return `var ${name} = [\n` + html.replace(/\s+$/, "").split("\n").map(jsString).join(",\n") + "\n];\n";
}

function build() {
  const pages = { TRANG_KHACH: include("guest.html"), TRANG_MC: include("mc.html"), TRANG_DEMO: include("demo.html") };
  const parts = [
    asciiSource(include("server.gs")),
    "\n/* ===== game rules (src/game.js) ===== */\n" + asciiSource(include("game.js")),
    "\n/* ===== pages (src/*.html), generated: do not edit here ===== */\n",
    ...Object.entries(pages).map(([k, v]) => pageArray(k, v))
  ];
  const gs = parts.join("\n");
  if (/[^\x00-\x7f]/.test(gs)) throw new Error("non-ASCII character left in Code.gs");
  fs.mkdirSync(path.join(__dirname, "dist"), { recursive: true });
  fs.writeFileSync(path.join(__dirname, "dist", "Code.gs"), gs);
  fs.mkdirSync(path.join(__dirname, ".build"), { recursive: true });
  for (const [k, v] of Object.entries(pages)) fs.writeFileSync(path.join(__dirname, ".build", k + ".html"), v);
  return gs;
}

if (require.main === module) {
  const gs = build();
  console.log(`Wrote dist/Code.gs (${Math.round(gs.length / 1024)} KB)`);
}
module.exports = { build };
