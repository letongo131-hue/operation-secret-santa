/* Operation Secret Santa: event screen. The Python server owns the game; this page shows it and sends actions. */
{
const $=s=>document.querySelector(s);
const esc=s=>String(s).replace(/[&<>"']/g,c=>"&#"+c.charCodeAt(0)+";");
const reduce=matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ----- characters (order must match game.py and the registration page) ----- */
const SHAPES=["Cúc Áo","Cuộn Chỉ","Găng Tay","Mũ Len","Cuộn Len","Thước Dây","Chiếc Nơ","Chiếc Vớ"];
const MOODS=["Nhí Nhảnh","Bí Ẩn","Hảo Ngọt","Mơ Mộng","Lém Lỉnh","Ngủ Nướng","Hay Cười","Tinh Nghịch"];
const COL=["#ffc94a","#7cc6e8","#ff9eb5","#b9a5ee","#8fd6a4","#ffa765","#fffaf2","#f2685e"];
const codeHTML=c=>`Điệp viên <span class="nw">${SHAPES[c>>3]}</span> <span class="nw">${MOODS[c&7]}</span>`;
const face=(x,y)=>`<g fill="#34110f"><circle cx="${x-9}" cy="${y}" r="3.6"/><circle cx="${x+9}" cy="${y}" r="3.6"/></g><path d="M${x-7} ${y+8}q7 8 14 0" fill="none" stroke="#34110f" stroke-width="3" stroke-linecap="round"/>`;
const ART=[
c=>`<circle cx="50" cy="57" r="36" fill="${c}"/><circle cx="50" cy="57" r="28" fill="none" stroke="#0003" stroke-width="3"/>`+face(50,54),
c=>`<rect x="26" y="28" width="48" height="56" fill="${c}"/><path d="M26 36l48 5M26 76l48-5M26 83l48-5" stroke="#0003" stroke-width="3"/><rect x="18" y="18" width="64" height="13" rx="5" fill="#d99a5b"/><rect x="18" y="81" width="64" height="13" rx="5" fill="#d99a5b"/>`+face(50,53),
c=>`<path d="M30 80V44a21 21 0 0 1 42 0v5c6-10 20-5 15 7L72 74v6z" fill="${c}"/><rect x="26" y="77" width="50" height="17" rx="7" fill="#fff"/>`+face(50,50),
c=>`<path d="M18 74c0-60 64-60 64 0z" fill="${c}"/><circle cx="50" cy="24" r="12" fill="#fff"/><rect x="12" y="70" width="76" height="20" rx="10" fill="#fff"/><path d="M28 72v16M42 72v16M58 72v16M72 72v16" stroke="#0002" stroke-width="3"/>`+face(50,53),
c=>`<path d="M70 84q14 12 24 2" fill="none" stroke="${c}" stroke-width="5" stroke-linecap="round"/><circle cx="50" cy="56" r="36" fill="${c}"/><path d="M20 38q28-12 60 0M15 48q12-9 24-11M22 78q28 14 56 0M85 64q-8 12-24 16" fill="none" stroke="#0003" stroke-width="3"/>`+face(50,56),
c=>`<path d="M50 78h46v16H50z" fill="#ffe9a3"/><path d="M62 78v8M72 78v11M82 78v8M91 78v11" stroke="#34110f" stroke-width="2.5"/><rect x="13" y="22" width="66" height="72" rx="26" fill="${c}"/><circle cx="46" cy="56" r="24" fill="#fff8"/>`+face(46,54),
c=>`<path d="M42 56C22 24 4 26 7 56s18 30 35 4zM58 56c20-32 38-30 35 0s-18 30-35 4z" fill="${c}"/><path d="M42 64L30 94l15-7 5-18 5 18 15 7-12-30z" fill="${c}"/><path d="M42 64L30 94l15-7 5-18 5 18 15 7-12-30z" fill="#0002"/><rect x="31" y="40" width="38" height="34" rx="13" fill="#fff"/>`+face(50,53),
c=>`<path d="M32 30h38v34c0 8 18 8 18 20 0 12-12 12-24 10-20-3-32-10-32-28z" fill="${c}"/><path d="M66 92c12 2 22 1 22-9 0-6-5-9-10-12-8 3-13 11-12 21z" fill="#0002"/><rect x="27" y="18" width="48" height="17" rx="7" fill="#fff"/>`+face(51,51)];
const av=(c,k="av")=>`<svg class="${k}" viewBox="0 0 100 100" aria-hidden="true"><path d="M50 0v20" stroke="#ffc94a" stroke-width="3"/>${ART[c>>3](COL[c&7])}</svg>`;
const line=()=>`<div class="line" aria-hidden="true">${[0,9,18,27,36,45,54,63].map(c=>av(c,"")).join("")}</div>`;
const ELF=`<svg viewBox="0 0 200 190" aria-hidden="true"><path d="M45 92L4 70l34 48zM155 92l41-22-34 48z" fill="#e9a878"/><circle cx="100" cy="108" r="58" fill="#ffc79b"/><path d="M38 88C58 8 120 0 178 20c-20 4-26 14-16 68z" fill="#a81c2b"/><circle cx="178" cy="20" r="12" fill="#ffc94a"/><rect x="32" y="78" width="136" height="20" rx="10" fill="#fffaf2"/><circle cx="80" cy="114" r="8" fill="#34110f"/><path d="M110 115q10-11 20 0M72 134q32 34 58-2z" stroke="#34110f" stroke-width="5" fill="#fffaf2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

/* ----- icons: one 24px grid, 2px stroke ----- */
const P={
  undo:"M9 14L4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11",
  on:"M11 5L6 9H3v6h3l5 4zM15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13",
  off:"M11 5L6 9H3v6h3l5 4zM22 9l-6 6M16 9l6 6",
  restart:"M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5",
  upload:"M12 16V4M7 9l5-5 5 5M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3",
  plus:"M16 19v-1a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v1M9 10a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM20 8v6M23 11h-6",
  dice:"M4 4h16v16H4zM8.5 8.5h.01M15.5 8.5h.01M12 12h.01M8.5 15.5h.01M15.5 15.5h.01",
  spin:"M21 12a9 9 0 1 1-2.6-6.4M21 4v5h-5",
  eye:"M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
  check:"M5 12.5l4.5 4.5L19 7.5",
  x:"M6 6l12 12M18 6L6 18",
  arrow:"M5 12h14M13 6l6 6-6 6",
  gift:"M4 11h16v9H4zM3 7h18v4H3zM12 7v13M12 7C10 3 6 4 7.5 6.5 8.5 7 12 7 12 7zm0 0c2-4 6-3 4.5-.5C15.5 7 12 7 12 7z"
};
const I=(n,extra="")=>`<svg class="i" viewBox="0 0 24 24" aria-hidden="true"${extra}><path d="${P[n]}"/></svg>`;

/* ----- sound: generated, no files ----- */
let snd=true;try{snd=localStorage.getItem("oss-sound")!=="off"}catch(e){}
let ac=null;
function beep(f,d=.12,w=0,type="triangle"){if(!snd)return;try{ac=ac||new AudioContext();const o=ac.createOscillator(),v=ac.createGain(),t=ac.currentTime+w;o.type=type;o.frequency.value=f;v.gain.setValueAtTime(.22,t);v.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(v).connect(ac.destination);o.start(t);o.stop(t+d+.02)}catch(e){}}
const tune=(a,step=.13,d=.3)=>a.forEach((f,i)=>beep(f,d,i*step));
const SFX={pick:()=>tune([520,660]),elf:()=>tune([700,520,700,390],.14),win:()=>tune([523,659,784,1046]),lose:()=>tune([392,523]),
  open:()=>tune([440,554,659],.08,.18),tick:l=>beep(l<4?880:600,.09),out:()=>tune([330,262],.18,.4),
  first:()=>tune([523,659,784]),end:()=>tune([523,659,784,1046,784,1046,1318],.14,.35)};

/* ----- state ----- */
let V=null,busy=false,arm=false,armT=null,importMsg="",importErrors=null;
let opened=null,left=10,tm=null,spinning=false,lastKey="";
const elfSeen=new Set();

function toast(t,ms=4200){const e=$("#toast");e.textContent=t;e.hidden=false;clearTimeout(toast.t);toast.t=setTimeout(()=>e.hidden=true,ms)}

async function api(path,body){
  if(busy)return null;busy=true;document.body.setAttribute("aria-busy","true");
  try{
    const r=await fetch("/api/"+path,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body||{})});
    const j=await r.json();
    if(j.view)V=j.view;
    if(!j.ok){
      if(j.errors){importErrors=j.errors;importMsg=""}
      else toast(j.error||"Có lỗi. Hãy thử lại.");
      render();return null;
    }
    return j;
  }catch(e){toast("Mất kết nối với ứng dụng. Hãy kiểm tra cửa sổ đang chạy python app.py rồi tải lại trang.",8000);return null}
  finally{busy=false;document.body.removeAttribute("aria-busy")}
}

/* ----- host bar ----- */
function bar(){
  const g=V&&V.phase!=="setup";
  const turn=g?(V.phase==="reveal"||V.phase==="end"?V.given:V.given+1):0;
  $("#bar").innerHTML=`<div class="brand">${av(9,"")}<span>Operation Secret Santa</span></div>
  ${g?`<span class="stat">Lượt <b>${turn}/${V.total}</b> · Đoán đúng <b>${V.wins}</b></span>
  <button class="tool" data-a="undo" ${V.canUndo?"":"disabled"} title="Quay lại một bước">${I("undo")}Quay lại</button>`:""}
  <button class="tool icon" data-a="sound" aria-pressed="${snd}" title="${snd?"Tắt âm thanh":"Bật âm thanh"}" aria-label="${snd?"Tắt âm thanh":"Bật âm thanh"}">${I(snd?"on":"off")}</button>
  ${g?`<button class="tool ${arm?"armed":""}" data-a="reset">${I("restart")}${arm?"Bấm lần nữa để xóa ván này":"Chơi lại từ đầu"}</button>`:""}`;
}

/* ----- screens ----- */
const RULES=()=>`<details class="rules"><summary>Luật chơi (MC đọc cho mọi người)</summary><ol>
<li>Hệ thống quay ngẫu nhiên một người mở màn.</li>
<li>Người chơi chọn một chiếc cúc áo có số, hoặc bấm chọn ngẫu nhiên.</li>
<li>Màn hình hiện mật danh và 3 emoji của Secret Santa. Bạn có 10 giây và một lần đoán.</li>
<li>Đoán đúng: Secret Santa bước ra trao quà, bạn nhận thêm một món quà nhỏ.</li>
<li>Đoán chưa đúng: Secret Santa lộ diện và vẫn trao quà cho bạn.</li>
<li>Secret Santa vừa trao quà là người chơi tiếp theo.</li>
<li>Coi chừng yêu tinh nghịch ngợm! Cả buổi chơi nó sẽ lẻn vào tráo số ${Math.min(5,Math.max(0,Math.floor((V.present-2)/3)))} lần.</li></ol></details>`;

function errorsBox(){return importErrors?`<div class="errors" role="alert"><b>Chưa nhập được danh sách. Hãy sửa trong Google Sheet, tải lại CSV rồi nhập lại:</b><ul>${importErrors.map(e=>`<li>${esc(e)}</li>`).join("")}</ul></div>`:""}

function setup(){
  const ps=V.players;
  if(!ps.length)return `<div class="stage"><div class="setup-head"><div><h1>Operation Secret Santa</h1><p class="sub">Bí mật ở Xưởng May Giáng Sinh</p></div></div>${line()}
  ${errorsBox()}<div class="empty"><div class="card"><h2>Chưa có danh sách điệp viên</h2>
  <p>Trong Google Sheet, mở thẻ DangKy, chọn Tệp → Tải xuống → CSV. Sau đó bấm Nhập danh sách và chọn tệp vừa tải.</p>
  <div class="row"><button class="go" data-a="import" data-primary>${I("upload")}Nhập danh sách CSV</button><button class="btn" data-a="sample">Dùng 50 tên mẫu để tập dượt</button></div></div></div></div>`;
  return `<div class="stage"><div class="setup-head"><div><h1>Operation Secret Santa</h1><p class="sub">Bí mật ở Xưởng May Giáng Sinh</p></div>
  <div><p class="count"><span>${V.present}</span> điệp viên có mặt</p><button class="go big" data-a="start" data-primary ${V.present<2?"disabled":""}>${I("spin")}Quay chọn người mở màn</button></div></div>
  ${line()}
  <div class="setup-tools"><button class="btn" data-a="import">${I("upload")}Nhập lại danh sách</button><button class="btn" data-a="add">${I("plus")}Thêm người đến muộn</button>
  ${importMsg?`<span role="status">${esc(importMsg)}</span>`:""}<span class="hint">Bấm vào tên người vắng mặt để bỏ ra.</span></div>
  ${errorsBox()}
  <div class="names" role="group" aria-label="Danh sách điệp viên">${ps.map(p=>`<button data-a="on" data-v="${p.id}" aria-pressed="${p.on}">${esc(p.name)}</button>`).join("")}</div>
  ${RULES()}</div>`;
}

function pick(){
  const label=V.turn===1?"Người mở màn":V.last?"Món quà cuối cùng thuộc về":"Đến lượt";
  return `<div class="stage"><div class="turn"><div><p>${label}</p><h1>${esc(V.player)}</h1></div>
  <button class="go big" data-a="rand" data-primary>${I("dice")}Chọn ngẫu nhiên</button></div>
  <div class="board" id="board" role="group" aria-label="Chọn món quà">${V.board.map(b=>b.used?`<i aria-hidden="true"></i>`:`<button data-a="num" data-v="${b.n}" aria-label="Quà số ${b.n}" style="--b:${COL[(b.n-1)*3%8]}">${b.n}</button>`).join("")}</div></div>`;
}

function clueKey(){return V.turn+"-"+V.num}
function clue(){
  const open=opened===clueKey();
  return `<div class="stage"><div class="clue"><p class="for"><b>${esc(V.player)}</b> nhận món quà số <b>${V.num}</b></p>
  <div class="card"><div class="who-row">${av(V.c)}<h2>${codeHTML(V.c)}</h2></div>
  ${open?`<div class="em open">${V.emojis.map(x=>`<span>${esc(x)}</span>`).join("")}</div>
    <div class="timer${left<4?" hurry":""}" aria-hidden="true"><span class="sec${left?"":" out"}" id="sec">${left||"Hết giờ!"}</span><span class="pips">${[...Array(10)].map((_,i)=>`<i class="${i<left?"":"x"}"></i>`).join("")}</span></div>
    <div class="answer"><button class="go" data-a="win" data-primary>${I("check")}Đoán đúng</button><button class="go light" data-a="lose">${I("x")}Chưa đúng</button></div>`
  :`<div class="em hide" aria-label="3 emoji đang ẩn"><span>?</span><span>?</span><span>?</span></div>
    <button class="go big" data-a="open" data-primary>${I("eye")}Mở 3 emoji và đếm 10 giây</button>`}
  </div>
  <details class="suspects"><summary>Những ai còn trong vòng nghi vấn? (${V.suspects.length})</summary><div class="list"><b>Còn ${V.suspects.length} người chưa trao quà</b>${V.suspects.map(esc).join(", ")}</div></details>
  </div></div>`;
}

function reveal(){
  return `<div class="stage"><div class="reveal"><h2>${V.win?"Chính xác!":"Secret Santa lộ diện!"}</h2>
  <div class="card">${av(V.c)}<p>${codeHTML(V.c)} chính là</p><div class="name display">${esc(V.santa)}</div></div>
  <p class="say">Mời <b>${esc(V.santa)}</b> lên trao quà cho <b>${esc(V.player)}</b>.${V.win?` ${esc(V.player)} nhận thêm một món quà nhỏ!`:""}</p>
  <button class="go big" data-a="next" data-primary>${V.final?`${I("gift")}Kết thúc chiến dịch`:`Đã trao quà, đến lượt ${esc(V.santa)}${I("arrow")}`}</button></div></div>`;
}

function end(){
  return `<div class="stage"><div class="end"><h1>Chiến dịch thành công!</h1>${line()}
  <p class="sum">${V.total} món quà đã đến tay chủ nhân. <b>${V.wins}</b> người đoán đúng Secret Santa.</p><h2>Giáng Sinh an lành!</h2>
  <details><summary>Xem lại ai tặng quà cho ai</summary><ol class="log">${V.log.map((x,i)=>`<li><span>${i+1}.</span><span><b>${esc(x.santa)}</b> tặng ${esc(x.player)}${x.win?` <span class="win">đoán đúng</span>`:""}</span></li>`).join("")}</ol></details></div></div>`;
}

function render(){
  if(!V)return;
  bar();
  if(spinning)return;
  const html={setup,pick,clue,reveal,end}[V.phase]();
  $("#app").innerHTML=html;
  if(V.phase==="pick")fitBoard();
  const key=V.phase+":"+(V.turn||"")+":"+(V.given||0);
  if(key!==lastKey){
    lastKey=key;
    const b=$("[data-primary]");if(b&&!$("dialog[open]"))b.focus({preventScroll:true});
  }
  if(V.phase==="clue"&&V.from!=null&&!elfSeen.has(clueKey()))showElf();
}

function fitBoard(){
  const b=$("#board");if(!b)return;
  const n=b.children.length,W=b.clientWidth,H=b.clientHeight,g=Math.max(8,Math.min(16,W/80));
  let best=0,cols=1;
  for(let c=1;c<=n;c++){const r=Math.ceil(n/c),s=Math.min((W-(c-1)*g)/c,(H-(r-1)*g)/r);if(s>best){best=s;cols=c}}
  best=Math.max(36,Math.min(Math.floor(best),130));
  b.style.setProperty("--cols",cols);b.style.setProperty("--s",best+"px");b.style.setProperty("--g",g+"px");
}
addEventListener("resize",()=>{if(V&&V.phase==="pick")fitBoard()});

function showElf(){
  elfSeen.add(clueKey());SFX.elf();
  $("#ov").innerHTML=`<div class="elf" role="dialog" aria-modal="true" aria-labelledby="elft"><div>${ELF}<h1 id="elft">Yêu tinh nghịch ngợm đã tráo số!</h1>
  <div class="swap"><s>${V.from}</s>${I("arrow")}<span>${V.num}</span></div><p>Hi hi! Món quà này vui hơn đó.</p>
  <button class="go big" data-a="elfok">Nhận quà số ${V.num}</button></div></div>`;
  $("#ov button").focus();
}

/* ----- countdown ----- */
function stopTimer(){clearInterval(tm);tm=null}
function startTimer(){
  stopTimer();left=10;
  tm=setInterval(()=>{
    left--;SFX.tick(left);
    if(left<=0){left=0;stopTimer();SFX.out()}
    const s=$("#sec");if(!s)return stopTimer();
    s.textContent=left||"Hết giờ!";s.classList.toggle("out",!left);
    $(".timer").classList.toggle("hurry",left<4);
    document.querySelectorAll(".pips i").forEach((x,i)=>x.className=i<left?"":"x");
  },1000);
}

/* ----- spin for the first player ----- */
function spin(names,target){
  spinning=true;bar();
  $("#app").innerHTML=`<div class="stage"><div class="spin" aria-live="off"><p>Người mở màn là…</p><div class="who display" id="who"></div>${line()}</div></div>`;
  const steps=reduce?6:26;let k=0;
  const it=setInterval(()=>{
    k++;const done=k>=steps;const w=$("#who");
    if(w)w.textContent=done?target:names[Math.floor(Math.random()*names.length)];
    beep(300+k*12,.06);
    if(done){clearInterval(it);SFX.first();if(w)w.setAttribute("aria-live","polite");setTimeout(()=>{spinning=false;render()},1600)}
  },reduce?220:90);
}

/* ----- late guest dialog ----- */
const EM=[..."😀😂😍😎🤓😴🤪😇🥳🤗🤭😋🤩😜🥰🙈🐶🐱🐰🐼🐷🐸🦋🐝🐯🦄🌸🌻🌵🌈🔥⭐☕🧋🍜🍕🍰🍫🍉🍓🎂🎤🎸🎧🎮📚📸🎨💃🕺⚽🏸🎣🛵🏖🏠💄👗👠👓🎀💍💪🧘📱👶👑💎💖🎁🎄🎅⛄"];
const EMRE=/\p{RI}\p{RI}|\p{Extended_Pictographic}(\p{EMod}|\u{FE0F})?(\u{200D}\p{Extended_Pictographic}(\p{EMod}|\u{FE0F})?)*/gu;
let add={name:"",e:[]};
function addDialog(){
  add={name:"",e:[]};
  $("#ov").innerHTML=`<dialog id="dlg" aria-labelledby="dlgt"><form class="dlg" method="dialog" id="addf">
  <h2 id="dlgt">Thêm người đến muộn</h2><p class="note">Màn hình có thể đang chiếu. Mật danh chỉ hiện khi bạn bấm xem.</p>
  <label for="an">Tên</label><input id="an" maxlength="40" autocomplete="off" required>
  <label for="ae">3 emoji <span style="font-weight:400;color:var(--muted)">(chọn bên dưới, hoặc nhấn Windows + . để mở bảng emoji)</span></label>
  <input id="ae" autocomplete="off" placeholder="Gõ hoặc dán emoji vào đây">
  <div class="slots" id="aslots"></div>
  <div class="pick" id="apick">${EM.map(x=>`<button type="button" data-a="aem" data-v="${x}" aria-label="${x}">${x}</button>`).join("")}</div>
  <p class="err" id="aerr" role="status"></p>
  <div class="acts"><button type="button" class="btn" data-a="close">Hủy</button><button class="go" type="submit">Thêm vào danh sách</button></div></form></dialog>`;
  aslots();const d=$("#dlg");d.showModal();d.addEventListener("close",()=>{$("#ov").innerHTML=""});
}
function aslots(){$("#aslots").innerHTML=[0,1,2].map(i=>add.e[i]?`<span>${esc(add.e[i])}</span>`:`<span class="empty">${i+1}</span>`).join("")+(add.e.length?`<button type="button" class="btn" data-a="aclear" style="margin-left:auto">Xóa emoji</button>`:"")}
function aAdd(x){if(add.e.length<3){add.e.push(x);aslots()}}
async function addSubmit(){
  const name=$("#an").value.trim(),err=$("#aerr");
  if(!name){err.textContent="Bạn chưa nhập tên.";$("#an").focus();return}
  if(add.e.length<3){err.textContent=`Cần đủ 3 emoji (còn thiếu ${3-add.e.length}).`;return}
  const r=await api("player",{name,emojis:add.e});
  if(!r){err.textContent=$("#toast").textContent;$("#toast").hidden=true;return}
  const a=r.added;importMsg=`Đã thêm ${a.name}.`;importErrors=null;render();
  $("#dlg").innerHTML=`<div class="dlg"><h2>Đã thêm ${esc(a.name)}</h2>
  <p class="note">Hãy cho ${esc(a.name)} xem mật danh riêng, không chiếu lên màn hình. Nhớ chụp màn hình lại.</p>
  <button class="btn" data-a="peek">${I("eye")}Hiện mật danh</button>
  <div class="secret" id="sec2" hidden>${av(a.c)}<h3>${codeHTML(a.c)}</h3><div class="em">${a.e.map(x=>`<span>${esc(x)}</span>`).join("")}</div></div>
  <div class="acts"><button class="go" data-a="close">Xong</button></div></div>`;
}

/* ----- actions ----- */
const ACT={
  async import(){$("#file").value="";$("#file").click()},
  async sample(){const r=await api("import",{sample:true});if(r){importErrors=null;importMsg=`Đã nạp ${r.report.imported} tên mẫu để tập dượt.`;render()}},
  add:addDialog,
  close(){const d=$("#dlg");if(d)d.close()},
  aem(v){aAdd(v)},aclear(){add.e=[];aslots()},
  peek(){$("#sec2").hidden=false;$("[data-a=peek]").hidden=true},
  async on(v){if(await api("attendance",{id:+v})){render();const b=$(`[data-a=on][data-v="${v}"]`);if(b)b.focus()}},
  async start(){const r=await api("start");if(r){importMsg="";spin(r.spin,V.player)}},
  async rand(){if(await api("choose",{num:null})){opened=null;stopTimer();left=10;if(V.from==null)SFX.pick();render()}},
  async num(v){if(await api("choose",{num:+v})){opened=null;stopTimer();left=10;if(V.from==null)SFX.pick();render()}},
  elfok(){$("#ov").innerHTML="";const b=$("[data-primary]");if(b)b.focus()},
  open(){opened=clueKey();left=10;SFX.open();render();startTimer()},
  async win(){stopTimer();if(await api("answer",{win:true})){SFX.win();render()}},
  async lose(){stopTimer();if(await api("answer",{win:false})){SFX.lose();render()}},
  async next(){if(await api("next")){opened=null;left=10;if(V.phase==="end")SFX.end();render()}},
  async undo(){stopTimer();if(await api("undo")){opened=null;left=10;render();toast("Đã quay lại một bước.")}},
  sound(){snd=!snd;try{localStorage.setItem("oss-sound",snd?"on":"off")}catch(e){}bar();if(snd)beep(660,.1)},
  async reset(){
    if(!arm){arm=true;bar();clearTimeout(armT);armT=setTimeout(()=>{arm=false;bar()},4000);return}
    arm=false;clearTimeout(armT);stopTimer();
    if(await api("reset",{confirm:true})){opened=null;elfSeen.clear();lastKey="";render();toast("Đã xóa ván chơi. Danh sách vẫn được giữ.")}
    else bar();
  }
};
addEventListener("click",e=>{const b=e.target.closest("[data-a]");if(b&&!b.disabled&&ACT[b.dataset.a]){e.preventDefault();ACT[b.dataset.a](b.dataset.v)}});
addEventListener("submit",e=>{if(e.target.id==="addf"){e.preventDefault();addSubmit()}});
addEventListener("input",e=>{
  if(e.target.id==="ae"){const m=e.target.value.match(EMRE)||[];if(m.length){m.forEach(aAdd);e.target.value=""}}
});
$("#file").addEventListener("change",e=>{
  const f=e.target.files[0];if(!f)return;
  const rd=new FileReader();
  rd.onload=async()=>{const r=await api("import",{csv:String(rd.result)});
    if(r){importErrors=null;const k=r.report;importMsg=`Đã nhập ${k.imported} người.`+(k.kept?` Giữ ${k.kept} người thêm tay.`:"")+(k.dropped.length?` Bỏ người thêm tay trùng tên: ${k.dropped.join(", ")}.`:"");render()}};
  rd.onerror=()=>toast("Không đọc được tệp. Hãy chọn lại.");
  rd.readAsText(f,"utf-8");
});

(async()=>{
  try{const r=await fetch("/api/state");const j=await r.json();V=j.view;if(V.notice)toast(V.notice,10000);render()}
  catch(e){$("#app").innerHTML=`<p class="loading">Không kết nối được. Hãy chạy python app.py rồi tải lại trang.</p>`}
})();
}
