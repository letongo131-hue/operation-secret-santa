/* Builds the website into docs/ for GitHub Pages.
 * Run: node build.js
 *   docs/index.html  sign-up page (the QR code)
 *   docs/mc.html     MC screen (needs the MC password)
 *   docs/demo.html   demo with a step-by-step guide (no database)
 *   docs/config.js   your Supabase address and public key: created once, never overwritten
 */
const fs = require("fs");
const path = require("path");
const SRC = path.join(__dirname, "src");
const OUT = path.join(__dirname, "docs");

function include(file, seen = []) {
  if (seen.includes(file)) throw new Error("include loop: " + file);
  const text = fs.readFileSync(path.join(SRC, file), "utf8");
  return text.replace(/\/\*@include ([\w./-]+)\*\//g, (_, f) => include(f, seen.concat(file)).replace(/\s+$/, ""));
}

const CONFIG = `/* Fill in from Supabase (README.md, "Find your keys").
 * url: the Project URL, like https://abcdefgh.supabase.co
 * key: the Publishable key (sb_publishable_...) or the legacy "anon public" key (eyJ...).
 * Both are meant to be public. Never paste the Secret key or the service_role key here. */
window.OSS_CONFIG = {
  url: "https://YOUR-PROJECT.supabase.co",
  key: "YOUR-ANON-KEY"
};
`;

function build(out = OUT) {
  fs.mkdirSync(out, { recursive: true });
  const pages = { "index.html": "guest.html", "mc.html": "mc.html", "demo.html": "demo.html" };
  for (const [to, from] of Object.entries(pages)) fs.writeFileSync(path.join(out, to), include(from));
  if (!fs.existsSync(path.join(out, "config.js"))) fs.writeFileSync(path.join(out, "config.js"), CONFIG);
  fs.writeFileSync(path.join(out, ".nojekyll"), "");
  return Object.keys(pages);
}

if (require.main === module) console.log("Wrote docs/: " + build().join(", ") + ", config.js");
module.exports = { build, include };
