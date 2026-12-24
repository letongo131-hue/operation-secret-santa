/* Guest sign-up flow. Used by the real guest page and, with a fake backend, by the demo.
 * backend: { find(name) -> {kq, ten, emoji, why}, confirm(name, emojis) -> {ten, c, codename, emoji} }
 * opts: { root, storeKey, onStep(step, state) }
 */
function GuestUI(backend, opts) {
  var root = opts.root;
  var st = { step: "name", name: "", found: null, e: [], busy: false, err: "", res: null };
  if (opts.storeKey) {
    try { var saved = JSON.parse(localStorage.getItem(opts.storeKey)); if (saved && Number.isInteger(saved.c)) { st.res = saved; st.step = "done"; } } catch (e) {}
  }

  var STEPS = [
    ["#ffc94a", "Nhập họ tên đầy đủ", "Hệ thống tìm bạn trong danh sách Secret Santa."],
    ["#8fd6a4", "Xem 3 emoji gợi ý", "Emoji được chọn theo tên bạn. Giữ nguyên hoặc đổi tùy thích, rồi xác nhận."],
    ["#ff9eb5", "Nhận mật danh bí mật", "Chụp màn hình và giữ bí mật. 12:30 trò chơi bắt đầu!"]
  ];
  var head = (t, sub) => `<header class="c"><h1>${t}</h1>${sub ? `<p class="sub">${sub}</p>` : ""}</header>`;

  function go(step) { st.step = step; st.err = ""; render(); scrollTo(0, 0); }
  function say(t) { st.err = t; var e = root.querySelector(".err"); if (e) e.textContent = t; }

  function screenName() {
    return `${head("Operation Secret Santa", "Bí mật ở Xưởng May Giáng Sinh")}${line()}
    <section class="how" aria-labelledby="how"><h2 id="how">3 bước đăng ký</h2><ol>${STEPS.map(([b, t, d], i) => `<li><span class="btn-num" style="--b:${b}" aria-hidden="true">${i + 1}</span><div><h3>${t}</h3><p>${d}</p></div></li>`).join("")}</ol></section>
    <form class="form" data-f="find" novalidate><div class="field"><label for="nm">Họ và tên đầy đủ</label>
      <p class="hint" id="nmh">Gõ có dấu, ví dụ: Nguyễn Thị Thu Thủy</p>
      <input id="nm" maxlength="60" autocomplete="name" autocapitalize="words" enterkeyhint="go" aria-describedby="nmh" value="${esc(st.name)}" placeholder="Họ và tên của bạn"></div>
      <p class="err" role="status" aria-live="polite">${esc(st.err)}</p>
      <button class="go" type="submit" ${st.busy ? "disabled" : ""}>${st.busy ? "Đang tìm…" : `Tiếp tục ${I("arrow")}`}</button></form>`;
  }
  function tiles(e) { return `<div class="em">${e.map(x => `<span>${esc(x)}</span>`).join("")}</div>`; }
  function screenFound() {
    var f = st.found;
    return `${head(`Chào ${esc(f.ten)}!`, "Bạn có trong danh sách Secret Santa.")}
    <section class="card c"><p class="k">3 emoji gợi ý cho bạn</p>${tiles(f.emoji)}${f.why ? `<p class="why">Giải mã: ${esc(f.why)}</p>` : ""}</section>
    <p class="lead">Tối nay, 3 emoji này là manh mối để người nhận quà đoán ra bạn. Bạn có thể giữ nguyên hoặc đổi theo ý thích.</p>
    <div class="acts"><button class="go" data-a="keep">${I("check")} Giữ 3 emoji này</button><button class="btn" data-a="change">${I("edit")} Đổi emoji</button></div>
    <p class="c"><button class="link" data-a="again">Không phải tôi? Nhập lại tên</button></p>`;
  }
  function screenNotFound() {
    return `${head("Chưa tìm thấy tên này", "")}
    <section class="card"><p class="lead" style="margin:0">Không có “${esc(st.name)}” trong danh sách. Hãy kiểm tra lại dấu và họ tên đầy đủ.</p></section>
    <p class="lead">Nếu bạn chắc chắn tên đúng, bạn vẫn có thể tham gia và tự chọn 3 emoji.</p>
    <div class="acts"><button class="go" data-a="again">${I("edit")} Nhập lại tên</button><button class="btn" data-a="newcomer">Tham gia với tên này</button></div>`;
  }
  /* Several people share this name: the guest picks theirs. */
  function screenChoose() {
    return `${head("Bạn là ai?", "Có nhiều người tên này trong danh sách.")}
    <div class="choices">${st.options.map(n => `<button class="btn choice" data-a="pickname" data-v="${esc(n)}">${esc(n)}</button>`).join("")}</div>
    <p class="err" role="status" aria-live="polite">${esc(st.err)}</p>
    <p class="c"><button class="link" data-a="again">Không có tên bạn? Nhập lại tên</button></p>`;
  }
  function screenAlready() {
    return `${head("Bạn đã xác nhận rồi", "")}
    <section class="card"><p class="lead" style="margin:0">${esc(st.name)} đã xác nhận tham gia trước đó. Nếu bạn quên mật danh hoặc có nhầm lẫn, hãy hỏi MC.</p></section>
    <div class="acts"><button class="btn" data-a="again">${I("back")} Nhập tên khác</button></div>`;
  }
  function screenPick() {
    var f = st.found, full = st.e.length >= 3, set = new Set(st.e);
    return `${head("Chọn 3 emoji", "Chọn emoji mà đồng nghiệp nhìn vào có thể đoán ra bạn.")}
    <div class="field"><p class="lbl" id="eml">Emoji của bạn <span class="count">${st.e.length}/3</span></p>
      <div class="slots" role="group" aria-labelledby="eml">${[0, 1, 2].map(i => st.e[i] ? `<button type="button" class="slot" data-a="rm" data-v="${i}" aria-label="Emoji ${i + 1}: ${esc(st.e[i])}. Chạm để bỏ">${esc(st.e[i])}</button>` : `<span class="slot empty" aria-label="Ô ${i + 1} còn trống">${i + 1}</span>`).join("")}</div>
      <p class="hint">Chạm vào ô đã chọn để bỏ. Chạm emoji bên dưới để thêm.</p>
      <div class="pick${full ? " full" : ""}" role="group" aria-label="Bảng emoji">${EM.map(x => `<button type="button" data-a="em" data-v="${x}" aria-label="Chọn ${x}" aria-pressed="${set.has(x)}">${x}</button>`).join("")}</div>
      <div class="kb"><label for="kb" class="hint">Không thấy emoji ưng ý? Gõ từ bàn phím điện thoại:</label><input id="kb" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="done" placeholder="Bấm vào đây rồi chọn emoji"></div></div>
    <p class="err" role="status" aria-live="polite">${esc(st.err)}</p>
    <div class="acts"><button class="go" data-a="review" ${full ? "" : "disabled"}>${full ? `Xong, xem lại ${I("arrow")}` : `Còn thiếu ${3 - st.e.length} emoji`}</button>
    ${f && f.emoji.length ? `<button class="btn" data-a="usesug">Dùng lại emoji gợi ý</button>` : ""}</div>`;
  }
  function screenConfirm() {
    return `${head("Xác nhận tham gia", "Kiểm tra lại trước khi gửi.")}
    <section class="card c"><p class="k">Người tham gia</p><h2>${esc(st.found ? st.found.ten : st.name)}</h2>${tiles(st.e)}</section>
    <p class="lead">Sau khi xác nhận, bạn sẽ có tên trong danh sách chơi lúc 12:30 và không đổi emoji được nữa.</p>
    <p class="err" role="status" aria-live="polite">${esc(st.err)}</p>
    <div class="acts"><button class="go" data-a="send" ${st.busy ? "disabled" : ""}>${st.busy ? "Đang gửi…" : `${I("check")} Xác nhận tham gia`}</button><button class="btn" data-a="back">${I("back")} Quay lại</button></div>`;
  }
  function screenDone() {
    var r = st.res;
    return `${head("Mật danh của bạn", "")}
    <section class="card c result">${av(r.c)}<p class="k">Tối nay, ${esc(r.ten)} là</p><h2>${codeHTML(r.c)}</h2>${tiles(r.emoji)}</section>
    <div class="shot" role="note">${I("cam", "i big")}<p><b>Chụp màn hình ngay!</b>Giữ bí mật đến phút trao quà.</p></div>
    <div class="next"><p>${I("gift", "i gold")}<span>Đặt quà của bạn lên bàn quà chung. Quà không cần ghi tên.</span></p>
    <p>${I("clock", "i gold")}<span>12:30 trò chơi bắt đầu. Khi mật danh và 3 emoji này hiện lên màn hình, bạn chính là Secret Santa bước ra trao quà.</span></p></div>
    ${opts.demoDone ? opts.demoDone() : `<p class="c"><button class="link" data-a="other">Đăng ký cho người khác trên máy này</button></p>`}`;
  }

  function render() {
    var s = { name: screenName, choose: screenChoose, found: screenFound, notfound: screenNotFound, already: screenAlready, pick: screenPick, confirm: screenConfirm, done: screenDone }[st.step];
    root.innerHTML = s();
    if (opts.onStep) opts.onStep(st.step, st);
  }

  async function find(picked) {
    if (picked) st.name = picked;
    else {
      var n = root.querySelector("#nm");
      st.name = n.value.trim().replace(/\s+/g, " ");
      if (!st.name) { say("Bạn chưa nhập họ tên."); n.focus(); return; }
    }
    st.busy = true; render();
    try {
      var r = await backend.find(st.name, !!picked);
      st.busy = false;
      if (r.kq === "co") { st.found = r; st.e = r.emoji.slice(); go(r.emoji.length ? "found" : "pick"); }
      else if (r.kq === "khong") { st.found = null; st.e = []; go("notfound"); }
      else if (r.kq === "da") { st.name = r.ten; go("already"); }
      else if (r.kq === "chon") { st.options = r.options; go("choose"); }
      else { st.err = "Có nhiều người trùng tên này. Hãy gõ đầy đủ có dấu."; render(); }
    } catch (x) { st.busy = false; st.err = x.message || "Chưa kết nối được. Bạn thử lại nhé."; render(); }
  }
  async function send() {
    if (st.busy) return;
    st.busy = true; st.err = ""; render();
    try {
      var r = await backend.confirm(st.found ? st.found.ten : st.name, st.e, !!st.found);
      st.busy = false; st.res = r;
      if (opts.storeKey) try { localStorage.setItem(opts.storeKey, JSON.stringify(r)); } catch (x) {}
      SFX.first();
      go("done");
    } catch (x) { st.busy = false; st.err = x.message || "Chưa gửi được. Bạn thử lại nhé."; render(); }
  }
  function addEm(x) {
    if (st.e.length >= 3) { say("Đủ 3 emoji rồi. Chạm vào một ô phía trên để bỏ bớt."); return; }
    if (st.e.indexOf(x) < 0) st.e.push(x);
    var y = scrollY; render(); scrollTo(0, y);
  }

  var ACT = {
    keep() { go("confirm"); },
    pickname(v) { find(v); }, change() { go("pick"); }, review() { if (st.e.length === 3) go("confirm"); },
    usesug() { st.e = st.found.emoji.slice(); var y = scrollY; render(); scrollTo(0, y); },
    back() { go(st.found && st.found.emoji.join("") === st.e.join("") ? "found" : "pick"); },
    again() { st.found = null; st.e = []; go("name"); var n = root.querySelector("#nm"); if (n) n.focus(); },
    newcomer() { st.found = null; st.e = []; go("pick"); },
    em(v) { var i = st.e.indexOf(v); if (i >= 0) { st.e.splice(i, 1); var y = scrollY; render(); scrollTo(0, y); } else addEm(v); },
    rm(v) { st.e.splice(+v, 1); var y = scrollY; render(); scrollTo(0, y); },
    send: send,
    other() { st = { step: "name", name: "", found: null, e: [], busy: false, err: "", res: null }; if (opts.storeKey) try { localStorage.removeItem(opts.storeKey); } catch (x) {} go("name"); }
  };
  root.addEventListener("click", e => { var b = e.target.closest("[data-a]"); if (b && !b.disabled && ACT[b.dataset.a]) { e.preventDefault(); ACT[b.dataset.a](b.dataset.v); } });
  root.addEventListener("submit", e => { e.preventDefault(); if (e.target.dataset.f === "find") find(); });
  root.addEventListener("input", e => {
    if (e.target.id === "kb") { var m = e.target.value.match(EMRE) || []; if (m.length) { e.target.value = ""; m.forEach(addEm); var k = root.querySelector("#kb"); if (k) k.focus(); } }
    if (e.target.id === "nm") st.name = e.target.value;
  });
  render();
  return { state: st, render: render, reset: ACT.other };
}
