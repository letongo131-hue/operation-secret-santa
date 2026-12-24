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
  const watch = p => { p.on("pageerror", e => errs.push(e.message)); p.on("console", m => m.type() === "error" && !/fonts|status of (400|503)/.test(m.text()) && errs.push(m.text())); };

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
  // two people share a name: the page asks which one
  const twin = tsv.find(r => /\(/.test(r[1]) && tsv.some(o => o !== r && o[1] === r[1].replace(/\s*\(.*\)/, "")));
  if (twin) {
    const plain = twin[1].replace(/\s*\(.*\)/, "");
    await p.click("[data-a=other]"); await p.fill("#nm", plain); await p.click("button[type=submit]");
    await p.waitForSelector(".choice"); check((await p.$$(".choice")).length === 2, "shared name shows 2 choices");
    await p.screenshot({ path: `${OUT}/g7-choose.png`, fullPage: true });
    await p.click(`.choice[data-v="${twin[1]}"]`); await p.waitForSelector("[data-a=keep]");
    check((await p.textContent("h1")).includes(twin[1]), "picking the nickname shows that person");
    await p.click("[data-a=again]");
  }
  // the first guest again: already confirmed
  if (await p.$("[data-a=other]")) await p.click("[data-a=other]");
  await p.fill("#nm", tsv[0][1]); await p.click("button[type=submit]");
  await p.waitForSelector("text=Bạn đã xác nhận rồi");
  const rows = await (await fetch(BASE + "_registrations")).json();
  check(rows.length === 3 && rows[0].kept === true && rows[1].kept === false && rows[2].note === "Ngoài danh sách", "registrations: " + JSON.stringify(rows));
  // everyone else confirms with the suggestion (straight to the server)
  const FULL = n => n.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[đĐ]/g, "d").toLowerCase().replace(/[()]/g, " ").replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
  const KEY = n => n.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[đĐ]/g, "d").toLowerCase().replace(/\([^)]*\)/g, " ").replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
  for (const r of tsv.slice(2, -1)) await fetch(BASE + "rest/v1/rpc/confirm_guest", { method: "POST", headers: { "Content-Type": "application/json", apikey: "local-test-key" }, body: JSON.stringify({ p_key: FULL(r[1]), p_base: KEY(r[1]), p_exact: true, p_name: r[1], p_emoji: r[2].match(/\p{RI}\p{RI}|\p{Extended_Pictographic}(\p{EMod}|\u{FE0F})?(\u{200D}\p{Extended_Pictographic}(\p{EMod}|\u{FE0F})?)*/gu) }) });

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
  await p.waitForTimeout(800); await p.screenshot({ path: `${OUT}/m1-lobby.png` }); await fits("lobby");
  check(!/Điệp viên (Cúc Áo|Cuộn Chỉ|Găng Tay|Mũ Len|Cuộn Len|Thước Dây|Chiếc Nơ|Chiếc Vớ)/.test(await p.textContent("main")), "lobby shows no codenames");
  // the last person on the list confirms on a phone: the lobby must update at once, without polling
  const before = await p.$$eval(".badge", x => x.length);
  const ph = await phone.newPage(); watch(ph);
  const lastName = tsv[tsv.length - 1][1];
  await ph.goto(BASE); await ph.fill("#nm", lastName); await ph.click("button[type=submit]");
  await ph.waitForSelector("[data-a=keep], .choice");
  if (await ph.$(".choice")) { await ph.click(`.choice[data-v="${lastName}"]`); }
  await ph.waitForSelector("[data-a=keep]"); await ph.click("[data-a=keep]"); await ph.click("[data-a=send]"); await ph.waitForSelector(".result");
  const t0 = Date.now();
  await p.waitForFunction(n => document.querySelectorAll(".badge").length > n, before, { timeout: 8000 }).catch(() => check(false, "lobby did not update within 8 s"));
  check(Date.now() - t0 < 8000, "lobby updated in " + (Date.now() - t0) + " ms");
  check(await p.isVisible("#greet"), "arrival greeting shown");
  await p.waitForTimeout(300); await p.screenshot({ path: `${OUT}/m2-arrival.png` });
  await p.click(".bar [data-a=qr]"); await p.waitForSelector(".qrs svg"); check((await p.$$(".qrs figure")).length === 1, "QR dialog has only the sign-up code");
  await p.screenshot({ path: `${OUT}/m3-qr.png` }); await p.click("#dlg [data-a=close]");
  await p.click("[data-a=add]"); await p.fill("#an", "Khách Đến Muộn"); for (const x of ["🎅", "🎄", "⛄"]) await p.click(`#dlg .pick [data-v='${x}']`);
  await p.click("#addf button[type=submit]"); await p.waitForSelector("[data-a=peek]"); await p.click("[data-a=peek]"); await p.screenshot({ path: `${OUT}/m4-added.png` }); await p.click("#dlg [data-a=close]");
  // send someone back to "not yet confirmed", then they rejoin
  const gone = await p.$eval(".badge", x => x.dataset.n);
  await p.click(".badge"); await p.waitForSelector("[data-a=rmok]"); await p.screenshot({ path: `${OUT}/m5-remove.png` });
  await p.click("[data-a=rmok]"); await p.waitForSelector("#dlg", { state: "detached", timeout: 30000 });
  check(!(await p.$$eval(".badge", x => x.map(t => t.dataset.n))).includes(gone), "removed from the confirmed tags");
  check((await p.$$eval(".wt", x => x.map(t => t.textContent))).includes(gone), "back in the not-yet-confirmed list");
  const row = tsv.find(r => r[1] === gone);
  await fetch(BASE + "rest/v1/rpc/confirm_guest", { method: "POST", headers: { "Content-Type": "application/json", apikey: "local-test-key" }, body: JSON.stringify({ p_key: KEY(gone), p_name: gone, p_emoji: row[2].match(/\p{RI}\p{RI}|\p{Extended_Pictographic}(\p{EMod}|\u{FE0F})?(\u{200D}\p{Extended_Pictographic}(\p{EMod}|\u{FE0F})?)*/gu) }) });
  await fetch(BASE + "realtime/v1/api/broadcast", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ messages: [{ topic: "oss-lobby", event: "confirmed", payload: {} }] }) });
  await p.waitForFunction(n => [...document.querySelectorAll(".badge")].some(t => t.dataset.n === n), gone, { timeout: 8000 }).catch(() => check(false, "rejoined person did not come back"));
  // the walkthrough, then the MC chooses who opens
  await p.click("[data-a=start]"); await p.waitForSelector(".guide-wrap");
  for (let k = 0; k < 7; k++) {
    await p.waitForTimeout(k === 3 ? 4600 : 2200); await p.screenshot({ path: `${OUT}/m6-guide-${k}.png` }); await fits("guide " + k);
    if (k === 3) check(/Gợi ý/.test(await p.textContent("#ghint")), "walkthrough shows the hint at 5 seconds");
    await p.click("[data-a=gnext]");
  }
  await p.waitForSelector(".first-wrap"); await p.screenshot({ path: `${OUT}/m7-first.png` }); await fits("first");
  const opener = await p.$eval(".first-wrap .tag:nth-child(5)", x => x.textContent.trim());
  await p.click(".first-wrap .tag:nth-child(5)"); await p.waitForSelector(".board");
  check((await p.textContent(".turn h1")).trim() === opener, "the chosen person opens: " + opener);
  await p.waitForTimeout(300); await p.screenshot({ path: `${OUT}/m8-pick.png` }); await fits("pick");
  let elves = 0, n = 0, shot = {}; const slow = [];
  for (;;) {
    if (await p.$(".end")) break;
    if (await p.$(".board") && n === 2 && !shot.swap) {
      // a customer visit: someone else plays now, the current player right after
      shot.swap = 1;
      const away = (await p.textContent(".turn h1")).trim();
      await p.click("[data-a=swap]"); await p.waitForSelector("#sq");
      const target = await p.$eval(".swapitem:nth-child(3)", x => x.childNodes[0].textContent.trim());
      const q = target.split(" ").slice(-1)[0].normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[đĐ]/g, "d").toLowerCase();
      await p.fill("#sq", q); await p.waitForTimeout(200);
      await p.screenshot({ path: `${OUT}/m9a-swap.png` });
      await p.click(`.swapitem:has-text("${target}")`); await p.waitForSelector("#dlg", { state: "detached" });
      check((await p.textContent(".turn h1")).trim() === target, "the chosen stand-in is now playing");
      check((await p.textContent(".pending")).includes(away), "the person who was away is shown as next");
      await p.screenshot({ path: `${OUT}/m9b-standin.png` }); await fits("stand-in");
      shot.away = away;
    }
    if (await p.$(".board")) {
      if (shot.away && shot.checkNext) { check((await p.textContent(".turn h1")).trim() === shot.away, "the person who was away plays right after the stand-in"); shot.away = null; }
      if (shot.away) shot.checkNext = 1;
      n++; await p.click(n % 2 ? ".board button" : "[data-a=rand]"); await p.waitForSelector(".clue, .elf");
    }
    if (await p.$(".elf")) { elves++; if (!shot.elf) { await p.screenshot({ path: `${OUT}/m7-elf.png` }); shot.elf = 1; } await p.click("[data-a=elfok]"); }
    if (await p.$("[data-a=open]")) {
      await p.click("[data-a=open]");
      if (!shot.hint && await p.evaluate(() => true)) {
        await p.waitForTimeout(3500); check(!/Gợi ý/.test(await p.textContent(".hintrow")), "no hint before 5 seconds");
        await p.waitForTimeout(2200); shot.hint = /Gợi ý/.test(await p.textContent(".hintrow"));
        if (shot.hint) { await p.screenshot({ path: `${OUT}/m9-clue.png` }); await fits("clue"); }
      }
    }
    if (await p.$("[data-a=win]")) { await p.click(n % 3 ? "[data-a=lose]" : "[data-a=win]"); await p.waitForSelector(".reveal"); }
    if (await p.$(".reveal")) { await p.waitForTimeout(650); await fits("reveal turn " + n); }
    if (!shot.rev && await p.$(".reveal .why")) { await p.screenshot({ path: `${OUT}/m10-reveal.png` }); await fits("reveal"); shot.rev = 1; }
    if (n === 6 && !shot.reload) { shot.reload = 1; await p.waitForFunction(() => !window.ossSaving(), null, { timeout: 120000 }); await p.reload(); await p.waitForSelector(".reveal"); }
    const t0 = Date.now(); await p.click("[data-a=next]"); await p.waitForSelector(".board, .end"); slow.push(Date.now() - t0);
    if (n > 80) { check(false, "game did not end"); break; }
  }
  await p.click(".end summary"); await p.screenshot({ path: `${OUT}/m11-end.png` }); await fits("end");
  check(shot.hint, "the department hint appeared at 5 seconds");
  check(elves === 5, "elves on the MC page: " + elves);
  check(n === tsv.length + 2, "everyone played: " + n + " turns for " + (tsv.length + 2) + " people");
  slow.sort((a, b) => a - b);
  console.log("next-turn button to new screen: median " + slow[slow.length >> 1] + " ms, slowest " + slow[slow.length - 1] + " ms");
  console.log(JSON.stringify({ turns: n, elves, errors: errs, fails }, null, 1));
  await b.close();
  process.exit(fails.length || errs.length ? 1 : 0);
})();
