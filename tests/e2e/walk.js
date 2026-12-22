/* Clicks through all three pages in a real browser against tests/e2e/serve.js.
 *   node tests/e2e/serve.js 8790 &   then   node tests/e2e/walk.js [outDir]
 */
const { chromium, devices } = require("playwright");
const fs = require("fs");
const BASE = "http://127.0.0.1:8790/";
const OUT = process.argv[2] || ".impeccable/review";
fs.mkdirSync(OUT, { recursive: true });
const fails = [];
const check = (ok, msg) => { if (!ok) fails.push(msg); };

(async () => {
  const b = await chromium.launch();
  const errs = [];
  const watch = p => { p.on("pageerror", e => errs.push(e.message)); p.on("console", m => m.type() === "error" && !/fonts|status of 400/.test(m.text()) && errs.push(m.text())); };

  /* ----- guests on phones ----- */
  const phone = await b.newContext({ ...devices["iPhone 13"], deviceScaleFactor: 1 });
  let p = await phone.newPage(); watch(p);
  await p.goto(BASE); await p.waitForSelector("#nm");
  await p.screenshot({ path: `${OUT}/g1-name.png`, fullPage: true });
  await p.click("button[type=submit]"); check((await p.textContent(".err")).includes("chưa nhập"), "empty name error");
  const tsv = fs.readFileSync(fs.existsSync("data/danh-sach.tsv") ? "data/danh-sach.tsv" : "data/danh-sach-mau.tsv", "utf8").trim().split("\n").slice(1).map(l => l.split("\t"));
  await p.fill("#nm", tsv[0][1]); await p.click("button[type=submit]");
  await p.waitForSelector("[data-a=keep]"); await p.screenshot({ path: `${OUT}/g2-found.png`, fullPage: true });
  await p.click("[data-a=keep]"); await p.waitForSelector("[data-a=send]");
  await p.screenshot({ path: `${OUT}/g3-confirm.png`, fullPage: true });
  await p.click("[data-a=send]"); await p.waitForSelector(".result");
  await p.waitForTimeout(900); await p.screenshot({ path: `${OUT}/g4-done.png`, fullPage: true });
  await p.reload(); await p.waitForSelector(".result"); check(true, "");
  // second guest changes the emojis
  await p.click("[data-a=other]"); await p.fill("#nm", tsv[1][1]); await p.click("button[type=submit]");
  await p.waitForSelector("[data-a=change]"); await p.click("[data-a=change]");
  await p.click(".slot[data-v='0']"); await p.click(".pick [data-v='🎄']");
  await p.screenshot({ path: `${OUT}/g5-pick.png`, fullPage: true });
  await p.click("[data-a=review]"); await p.click("[data-a=send]"); await p.waitForSelector(".result");
  // a name not in the list
  await p.click("[data-a=other]"); await p.fill("#nm", "Người Chưa Có Tên"); await p.click("button[type=submit]");
  await p.waitForSelector("[data-a=newcomer]"); await p.screenshot({ path: `${OUT}/g6-notfound.png`, fullPage: true });
  await p.click("[data-a=newcomer]"); for (const x of ["🎅", "🎄", "⛄"]) await p.click(`.pick [data-v='${x}']`);
  await p.click("[data-a=review]"); await p.click("[data-a=send]"); await p.waitForSelector(".result");
  // the first guest again: already confirmed
  await p.click("[data-a=other]"); await p.fill("#nm", tsv[0][1]); await p.click("button[type=submit]");
  await p.waitForSelector("text=Bạn đã xác nhận rồi");
  const rows = await (await fetch(BASE + "_registrations")).json();
  check(rows.length === 3 && rows[0].kept === true && rows[1].kept === false && rows[2].note === "Ngoài danh sách", "registrations: " + JSON.stringify(rows));
  // everyone else confirms with the suggestion (straight to the server)
  const KEY = n => n.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[đĐ]/g, "d").toLowerCase().replace(/\([^)]*\)/g, " ").replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
  for (const r of tsv.slice(2)) await fetch(BASE + "rest/v1/rpc/confirm_guest", { method: "POST", headers: { "Content-Type": "application/json", apikey: "local-test-key" }, body: JSON.stringify({ p_key: KEY(r[1]), p_name: r[1], p_emoji: r[2].match(/\p{RI}\p{RI}|\p{Extended_Pictographic}(\p{EMod}|\u{FE0F})?(\u{200D}\p{Extended_Pictographic}(\p{EMod}|\u{FE0F})?)*/gu) }) });

  /* ----- demo on a phone ----- */
  p = await phone.newPage(); watch(p);
  await p.goto(BASE + "demo.html"); await p.waitForSelector("[data-a=scan]");
  await p.screenshot({ path: `${OUT}/d1-intro.png`, fullPage: true });
  await p.click("[data-a=scan]"); await p.fill("#nm", "Trần Văn Thử"); await p.screenshot({ path: `${OUT}/d2-name.png`, fullPage: true });
  await p.click("button[type=submit]"); await p.waitForSelector("[data-a=keep]"); await p.screenshot({ path: `${OUT}/d3-found.png`, fullPage: true });
  await p.click("[data-a=keep]"); await p.click("[data-a=send]"); await p.waitForSelector("[data-a=play]");
  await p.screenshot({ path: `${OUT}/d4-done.png`, fullPage: true });
  await p.click("[data-a=play]"); await p.waitForSelector(".mini-board"); await p.screenshot({ path: `${OUT}/d5-pick.png`, fullPage: true });
  let sawElf = false, turns = 0;
  while (turns < 8) {
    if (await p.$(".mini-board")) { await p.click(".mini-board button"); turns++; }
    if (await p.$(".elf")) { sawElf = true; await p.screenshot({ path: `${OUT}/d7-elf.png` }); await p.click("[data-a=elfok]"); }
    if (await p.$("[data-a=open]")) { if (turns === 1) await p.screenshot({ path: `${OUT}/d6-clue.png`, fullPage: true }); await p.click("[data-a=open]"); }
    if (await p.$("[data-a=win]")) { await p.click(turns % 2 ? "[data-a=win]" : "[data-a=lose]"); }
    if (turns === 1) await p.screenshot({ path: `${OUT}/d8-reveal.png`, fullPage: true });
    if (await p.$("[data-a=finish]")) { await p.click("[data-a=finish]"); break; }
    if (await p.$("[data-a=next]")) await p.click("[data-a=next]");
    if (await p.$(".recap")) break;
  }
  await p.waitForSelector(".recap"); await p.screenshot({ path: `${OUT}/d9-recap.png`, fullPage: true });
  check(sawElf, "demo shows the elf");

  /* ----- MC on a 1280x720 projector ----- */
  const lap = await b.newContext({ viewport: { width: 1280, height: 720 } });
  p = await lap.newPage(); watch(p);
  const fits = async n => { const r = await p.evaluate(() => { const m = document.querySelector("main"), x = document.querySelector("[data-primary]"), q = x && x.getBoundingClientRect(); return { scroll: m.scrollHeight - m.clientHeight, prim: q ? q.bottom <= innerHeight && q.right <= innerWidth : null }; }); check(r.scroll <= 2 && r.prim !== false, "does not fit: " + n + " " + JSON.stringify(r)); };
  await p.goto(BASE + "mc.html"); await p.waitForSelector("#pw"); await p.screenshot({ path: `${OUT}/m0-gate.png` });
  await p.fill("#pw", "sai"); await p.click(".gate .go"); await p.waitForSelector("text=Sai mật khẩu");
  await p.fill("#pw", "thu"); await p.click(".gate .go"); await p.waitForSelector("[data-a=start]");
  await p.waitForTimeout(500); await p.screenshot({ path: `${OUT}/m1-setup.png` }); await fits("setup");
  const setupText = await p.textContent("main");
  check(!/Điệp viên/.test(setupText), "start screen shows no codenames");
  await p.click(".waiting summary"); await p.screenshot({ path: `${OUT}/m2-waiting.png` });
  await p.click(".bar [data-a=qr]"); await p.waitForSelector(".qrs svg"); await p.screenshot({ path: `${OUT}/m3-qr.png` }); await p.click("#dlg [data-a=close]");
  await p.click("[data-a=add]"); await p.fill("#an", "Khách Đến Muộn"); for (const x of ["🎅", "🎄", "⛄"]) await p.click(`#dlg .pick [data-v='${x}']`);
  await p.click("#addf button[type=submit]"); await p.waitForSelector("[data-a=peek]"); await p.click("[data-a=peek]"); await p.screenshot({ path: `${OUT}/m4-added.png` }); await p.click("#dlg [data-a=close]");
  await p.click(".names button"); await p.click(".names button:nth-child(2)"); await p.click(".names button"); await p.click(".names button:nth-child(2)"); await p.waitForTimeout(2500); check((await p.$$eval(".names button[aria-pressed=false]", x => x.length)) === 0, "quick absence taps all saved");
  await p.click("[data-a=start]"); await p.waitForTimeout(900); await p.screenshot({ path: `${OUT}/m5-spin.png` }); await p.waitForSelector(".board");
  await p.waitForTimeout(300); await p.screenshot({ path: `${OUT}/m6-pick.png` }); await fits("pick");
  let elves = 0, n = 0, shot = {};
  for (;;) {
    if (await p.$(".end")) break;
    if (await p.$(".board")) { n++; await p.click(n % 2 ? ".board button" : "[data-a=rand]"); await p.waitForSelector(".clue, .elf"); }
    if (await p.$(".elf")) { elves++; if (!shot.elf) { await p.screenshot({ path: `${OUT}/m7-elf.png` }); shot.elf = 1; } await p.click("[data-a=elfok]"); }
    if (await p.$("[data-a=open]")) { await p.click("[data-a=open]"); }
    if (await p.$("[data-a=hint]") && !shot.hint) { await p.click("[data-a=hint]"); await p.waitForTimeout(2600); await p.screenshot({ path: `${OUT}/m8-clue.png` }); await fits("clue"); shot.hint = 1; }
    if (await p.$("[data-a=win]")) { await p.click(n % 3 ? "[data-a=lose]" : "[data-a=win]"); await p.waitForSelector(".reveal"); }
    if (!shot.rev && await p.$(".reveal .why")) { await p.screenshot({ path: `${OUT}/m9-reveal.png` }); await fits("reveal"); shot.rev = 1; }
    if (n === 6 && !shot.reload) { shot.reload = 1; await p.reload(); await p.waitForSelector(".reveal"); }
    await p.click("[data-a=next]"); await p.waitForSelector(".board, .end");
    if (n > 80) { check(false, "game did not end"); break; }
  }
  await p.click(".end summary"); await p.screenshot({ path: `${OUT}/m10-end.png` }); await fits("end");
  check(elves === 5, "elves on the MC page: " + elves);
  check(n === tsv.length + 2, "everyone played: " + n + " turns for " + (tsv.length + 2) + " people");
  console.log(JSON.stringify({ turns: n, elves, errors: errs, fails }, null, 1));
  await b.close();
  process.exit(fails.length || errs.length ? 1 : 0);
})();
