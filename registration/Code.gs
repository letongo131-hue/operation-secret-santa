/**
 * OPERATION SECRET SANTA - trang dang ky cho khach
 *
 * File nay duoc tao tu registration/build.py. Dan toan bo vao
 * Google Sheet > Tien ich mo rong > Apps Script, roi Trien khai > Ung dung web:
 * Thuc thi duoi ten: Toi. Ai co quyen truy cap: Bat ky ai.
 *
 * Danh sach nam o trang tinh DangKy. Tai ve bang
 * Tep > Tai xuong > Gia tri phan tach bang dau phay (.csv) khi dang mo the DangKy.
 */
const SO_MAT_DANH = 64;
const TEN_TRANG = 'DangKy';
const TIEU_DE = ['Th\u1eddi gian', 'T\u00ean', 'M\u00e3 m\u1eadt danh', 'Emoji 1', 'Emoji 2', 'Emoji 3'];

function doGet() {
  return HtmlService.createHtmlOutput(TRANG.join('\n'))
    .setTitle('Operation Secret Santa')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

function trangDangKy_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let s = ss.getSheetByName(TEN_TRANG);
  if (!s) {
    s = ss.insertSheet(TEN_TRANG);
    s.appendRow(TIEU_DE);
    s.setFrozenRows(1);
  }
  // Ten va emoji luon la chu, de Sheets khong doi "1/2" thanh ngay thang.
  s.getRange('B:B').setNumberFormat('@');
  s.getRange('D:F').setNumberFormat('@');
  return s;
}

function dsDangKy_(s) {
  return s.getDataRange().getValues().slice(1)
    .filter(function (r) { return String(r[1]) !== ''; })
    .map(function (r) { return { name: String(r[1]), c: Number(r[2]) }; });
}

function chuanHoa_(t) { return String(t).normalize('NFC').toLowerCase(); }

function dangKy(ten, emoji) {
  ten = String(ten || '').normalize('NFC').replace(/\s+/g, ' ').trim()
    .replace(/^[=+\-@'\s]+/, '').trim().slice(0, 40);
  if (!ten) throw new Error('B\u1ea1n ch\u01b0a nh\u1eadp t\u00ean.');
  if (!Array.isArray(emoji) || emoji.length !== 3) throw new Error('B\u1ea1n c\u1ea7n ch\u1ecdn \u0111\u1ee7 3 emoji.');
  emoji = emoji.map(function (x) { return String(x).trim().slice(0, 24); });
  if (emoji.some(function (x) {
    return !/\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(x) || /[=+@<>]/.test(x);
  })) throw new Error('C\u00f3 emoji ch\u01b0a h\u1ee3p l\u1ec7. B\u1ea1n ch\u1ecdn l\u1ea1i nh\u00e9.');

  const khoa = LockService.getScriptLock();
  if (!khoa.tryLock(20000)) throw new Error('\u0110ang c\u00f3 nhi\u1ec1u ng\u01b0\u1eddi \u0111\u0103ng k\u00fd c\u00f9ng l\u00fac. B\u1ea1n b\u1ea5m g\u1eedi l\u1ea1i nh\u00e9.');
  try {
    const s = trangDangKy_();
    const ds = dsDangKy_(s);
    const t = chuanHoa_(ten);
    if (ds.some(function (p) { return chuanHoa_(p.name) === t; }))
      throw new Error('T\u00ean n\u00e0y \u0111\u00e3 c\u00f3 ng\u01b0\u1eddi \u0111\u0103ng k\u00fd. N\u1ebfu b\u1ea1n tr\u00f9ng t\u00ean v\u1edbi ng\u01b0\u1eddi kh\u00e1c, h\u00e3y ghi th\u00eam h\u1ecd.');
    const daDung = {};
    ds.forEach(function (p) { daDung[p.c] = true; });
    const con = [];
    for (let i = 0; i < SO_MAT_DANH; i++) if (!daDung[i]) con.push(i);
    if (!con.length) throw new Error('\u0110\u00e3 \u0111\u1ee7 ng\u01b0\u1eddi \u0111\u0103ng k\u00fd. B\u1ea1n b\u00e1o ban t\u1ed5 ch\u1ee9c nh\u00e9.');
    const c = con[Math.floor(Math.random() * con.length)];
    s.appendRow([new Date(), ten, c].concat(emoji));
    SpreadsheetApp.flush();
    return c;
  } finally {
    khoa.releaseLock();
  }
}

// ----- Trang dang ky (tao tu registration/guest.html, khong sua tay) -----
const TRANG = [
"<!DOCTYPE html>",
"<html lang=\"vi\"><head><meta charset=\"utf-8\">",
"<title>Operation Secret Santa</title>",
"<meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">",
"<link rel=\"preconnect\" href=\"https://fonts.googleapis.com\"><link rel=\"preconnect\" href=\"https://fonts.gstatic.com\" crossorigin>",
"<link rel=\"stylesheet\" href=\"https://fonts.googleapis.com/css2?family=Baloo+2:wght@700;800&family=Be+Vietnam+Pro:wght@400;600;700&display=swap\">",
"<style>",
":root{color-scheme:light;--red:#a81c2b;--deep:#7d101d;--green:#0f4a3c;--gold:#ffc94a;--white:#fffaf2;--ink:#34110f;--soft:#f6d9d3;--muted:#7b5753}",
"*{box-sizing:border-box;min-width:0}",
"html{-webkit-text-size-adjust:100%}",
"body{margin:0;min-height:100vh;background:var(--red);color:var(--white);font:17px/1.55 'Be Vietnam Pro',system-ui,sans-serif;overflow-x:clip;-webkit-tap-highlight-color:transparent}",
"::selection{background:var(--gold);color:var(--ink)}",
"h1,h2,h3{font-family:'Baloo 2','Be Vietnam Pro',sans-serif;font-weight:800;line-height:1.1;margin:0;text-wrap:balance}",
"h1{font-size:2.5rem;letter-spacing:-.01em}h2{font-size:1.75rem}h3{font-size:1.1875rem;line-height:1.25}",
"p{margin:0}",
"button,input{font:inherit;color:inherit}",
"button{cursor:pointer;border:0;touch-action:manipulation}",
":focus-visible{outline:3px solid var(--gold);outline-offset:3px}",
"[hidden]{display:none!important}",
"main{max-width:560px;margin:0 auto;padding:28px 20px 56px}",
".c{text-align:center}",
".sub{color:var(--soft);margin-top:6px}",
"/* chi vang treo nhan vat */",
".line{display:flex;justify-content:center;gap:2px;border-top:3px dashed var(--gold);margin:22px -8px 26px}",
".line svg{width:12.5%;max-width:64px;margin-top:-3px}",
"@media (prefers-reduced-motion:no-preference){.line svg{transform-origin:50% 0;animation:sway 3.2s ease-in-out infinite alternate}.line svg:nth-child(2n){animation-delay:-1.6s}}",
"@keyframes sway{from{rotate:-4deg}to{rotate:4deg}}",
"/* luat choi */",
".how{background:var(--green);border-radius:16px;padding:22px 20px 20px;outline:2px dashed #fffaf266;outline-offset:-9px}",
".how h2{font-size:1.375rem;margin:0 0 14px 4px}",
".how ol{list-style:none;margin:0;padding:0;display:grid;gap:14px}",
".how li{display:grid;grid-template-columns:40px 1fr;gap:12px;align-items:start}",
".how li p{color:#d6e7e1;font-size:.9375rem;line-height:1.5;margin-top:2px}",
".btn-num{width:40px;height:40px;border-radius:50%;display:grid;place-items:center;font:800 1.25rem/1 'Baloo 2',sans-serif;color:var(--ink);background:radial-gradient(circle,#0000 56%,#0000002e 57% 62%,#0000 63%),var(--b,var(--gold));box-shadow:0 3px 0 #0005,inset 0 3px 0 #fff7}",
"/* form */",
"form{margin-top:30px}",
"label,.lbl{display:block;font-weight:700;margin:0 0 8px}",
".hint{color:var(--soft);font-size:.9375rem;margin:-4px 0 10px}",
".field+.field{margin-top:26px}",
"input{width:100%;padding:14px 16px;border:2px solid transparent;border-radius:12px;background:var(--white);color:var(--ink);font-size:17px;caret-color:var(--red)}",
"input::placeholder{color:var(--muted);opacity:1}",
"input:focus-visible{outline:3px solid var(--gold);outline-offset:2px}",
".count{float:right;font-weight:400;color:var(--soft);font-size:.875rem;font-variant-numeric:tabular-nums}",
".slots{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:12px}",
".slot{position:relative;height:84px;border-radius:14px;background:var(--white);color:var(--ink);font-size:2.75rem;line-height:1;display:grid;place-items:center;transition:transform .18s cubic-bezier(.2,.8,.3,1)}",
".slot.empty{background:transparent;border:2px dashed #fffaf28c;color:#fffaf2b3;font:800 1.5rem/1 'Baloo 2',sans-serif}",
".slot:not(.empty)::after{content:\"\";position:absolute;top:6px;right:6px;width:22px;height:22px;border-radius:50%;background:var(--deep) url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 22 22'%3E%3Cpath d='M7 7l8 8M15 7l-8 8' stroke='%23fffaf2' stroke-width='2.4' stroke-linecap='round'/%3E%3C/svg%3E\") center/contain}",
".slot.pop{transform:scale(1.08)}",
".pick{display:grid;grid-template-columns:repeat(auto-fill,minmax(46px,1fr));gap:2px;background:var(--deep);border-radius:14px;padding:8px;max-height:236px;overflow:auto;overscroll-behavior:contain;scrollbar-color:#fffaf266 transparent}",
".pick button{background:none;padding:0;font-size:1.75rem;height:48px;border-radius:10px;line-height:1}",
".pick button:active{background:#fffaf226}",
".pick button[aria-pressed=true]{background:var(--white)}",
".pick.full button:not([aria-pressed=true]){opacity:.45}",
".kb{margin-top:12px}",
".err{color:var(--gold);font-weight:700;min-height:1.55em;margin:18px 0 10px}",
".go{width:100%;min-height:58px;border-radius:14px;background:var(--gold);color:var(--ink);font:800 1.25rem/1 'Baloo 2','Be Vietnam Pro',sans-serif;box-shadow:0 4px 0 #6b0c17;transition:transform .12s,box-shadow .12s}",
".go:active{transform:translateY(3px);box-shadow:0 1px 0 #6b0c17}",
".go:disabled{opacity:.6;cursor:default}",
".foot{color:var(--soft);font-size:.875rem;margin-top:14px;text-align:center}",
"/* ket qua */",
".card{background:var(--green);border-radius:16px;padding:26px 18px 24px;outline:2px dashed #fffaf266;outline-offset:-9px;margin:22px 0 0}",
".card .av{width:132px;display:block;margin:0 auto 6px}",
".card .k{color:#d6e7e1;font-size:.9375rem}",
".card h2{margin-top:4px}.nw{white-space:nowrap}",
".em{display:flex;justify-content:center;gap:12px;margin-top:18px}",
".em span{width:84px;height:84px;border-radius:16px;background:var(--white);display:grid;place-items:center;font-size:3rem;line-height:1}",
".shot{display:flex;gap:12px;align-items:center;background:var(--gold);color:var(--ink);border-radius:14px;padding:14px 16px;margin-top:18px;text-align:left}",
".shot svg{flex:none;width:34px;height:34px}",
".shot b{display:block;font-size:1.0625rem}",
".next{margin-top:20px;display:grid;gap:10px;color:var(--soft);font-size:.9375rem;text-align:left}",
".next p{display:grid;grid-template-columns:24px 1fr;gap:10px}",
".next svg{width:24px;height:24px;margin-top:1px}",
".again{background:none;color:var(--white);text-decoration:underline;text-underline-offset:4px;padding:12px;margin-top:18px;font-size:.9375rem}",
"@media (prefers-reduced-motion:no-preference){.card{animation:in .5s cubic-bezier(.2,.8,.3,1) both}.card .av{animation:drop .7s .15s cubic-bezier(.2,.8,.3,1) both}}",
"@keyframes in{from{opacity:0;transform:translateY(12px)}}",
"@keyframes drop{from{opacity:0;transform:translateY(-24px) rotate(-10deg)}}",
"@media (min-width:600px){main{padding-top:44px}h1{font-size:3rem}}",
"</style></head><body>",
"<main id=\"app\"></main>",
"<script>",
"{",
"const $=s=>document.querySelector(s);",
"const esc=s=>String(s).replace(/[&<>\"']/g,c=>\"&#\"+c.charCodeAt(0)+\";\");",
"/* Thu tu hai danh sach nay phai giong het app su kien (game.py) */",
"const SHAPES=[\"C\u00fac \u00c1o\",\"Cu\u1ed9n Ch\u1ec9\",\"G\u0103ng Tay\",\"M\u0169 Len\",\"Cu\u1ed9n Len\",\"Th\u01b0\u1edbc D\u00e2y\",\"Chi\u1ebfc N\u01a1\",\"Chi\u1ebfc V\u1edb\"];",
"const MOODS=[\"Nh\u00ed Nh\u1ea3nh\",\"B\u00ed \u1ea8n\",\"H\u1ea3o Ng\u1ecdt\",\"M\u01a1 M\u1ed9ng\",\"L\u00e9m L\u1ec9nh\",\"Ng\u1ee7 N\u01b0\u1edbng\",\"Hay C\u01b0\u1eddi\",\"Tinh Ngh\u1ecbch\"];",
"const COL=[\"#ffc94a\",\"#7cc6e8\",\"#ff9eb5\",\"#b9a5ee\",\"#8fd6a4\",\"#ffa765\",\"#fffaf2\",\"#f2685e\"];",
"const code=c=>\"\u0110i\u1ec7p vi\u00ean \"+SHAPES[c>>3]+\" \"+MOODS[c&7];",
"const face=(x,y)=>`<g fill=\"#34110f\"><circle cx=\"${x-9}\" cy=\"${y}\" r=\"3.6\"/><circle cx=\"${x+9}\" cy=\"${y}\" r=\"3.6\"/></g><path d=\"M${x-7} ${y+8}q7 8 14 0\" fill=\"none\" stroke=\"#34110f\" stroke-width=\"3\" stroke-linecap=\"round\"/>`;",
"const ART=[",
"c=>`<circle cx=\"50\" cy=\"57\" r=\"36\" fill=\"${c}\"/><circle cx=\"50\" cy=\"57\" r=\"28\" fill=\"none\" stroke=\"#0003\" stroke-width=\"3\"/>`+face(50,54),",
"c=>`<rect x=\"26\" y=\"28\" width=\"48\" height=\"56\" fill=\"${c}\"/><path d=\"M26 36l48 5M26 76l48-5M26 83l48-5\" stroke=\"#0003\" stroke-width=\"3\"/><rect x=\"18\" y=\"18\" width=\"64\" height=\"13\" rx=\"5\" fill=\"#d99a5b\"/><rect x=\"18\" y=\"81\" width=\"64\" height=\"13\" rx=\"5\" fill=\"#d99a5b\"/>`+face(50,53),",
"c=>`<path d=\"M30 80V44a21 21 0 0 1 42 0v5c6-10 20-5 15 7L72 74v6z\" fill=\"${c}\"/><rect x=\"26\" y=\"77\" width=\"50\" height=\"17\" rx=\"7\" fill=\"#fff\"/>`+face(50,50),",
"c=>`<path d=\"M18 74c0-60 64-60 64 0z\" fill=\"${c}\"/><circle cx=\"50\" cy=\"24\" r=\"12\" fill=\"#fff\"/><rect x=\"12\" y=\"70\" width=\"76\" height=\"20\" rx=\"10\" fill=\"#fff\"/><path d=\"M28 72v16M42 72v16M58 72v16M72 72v16\" stroke=\"#0002\" stroke-width=\"3\"/>`+face(50,53),",
"c=>`<path d=\"M70 84q14 12 24 2\" fill=\"none\" stroke=\"${c}\" stroke-width=\"5\" stroke-linecap=\"round\"/><circle cx=\"50\" cy=\"56\" r=\"36\" fill=\"${c}\"/><path d=\"M20 38q28-12 60 0M15 48q12-9 24-11M22 78q28 14 56 0M85 64q-8 12-24 16\" fill=\"none\" stroke=\"#0003\" stroke-width=\"3\"/>`+face(50,56),",
"c=>`<path d=\"M50 78h46v16H50z\" fill=\"#ffe9a3\"/><path d=\"M62 78v8M72 78v11M82 78v8M91 78v11\" stroke=\"#34110f\" stroke-width=\"2.5\"/><rect x=\"13\" y=\"22\" width=\"66\" height=\"72\" rx=\"26\" fill=\"${c}\"/><circle cx=\"46\" cy=\"56\" r=\"24\" fill=\"#fff8\"/>`+face(46,54),",
"c=>`<path d=\"M42 56C22 24 4 26 7 56s18 30 35 4zM58 56c20-32 38-30 35 0s-18 30-35 4z\" fill=\"${c}\"/><path d=\"M42 64L30 94l15-7 5-18 5 18 15 7-12-30z\" fill=\"${c}\"/><path d=\"M42 64L30 94l15-7 5-18 5 18 15 7-12-30z\" fill=\"#0002\"/><rect x=\"31\" y=\"40\" width=\"38\" height=\"34\" rx=\"13\" fill=\"#fff\"/>`+face(50,53),",
"c=>`<path d=\"M32 30h38v34c0 8 18 8 18 20 0 12-12 12-24 10-20-3-32-10-32-28z\" fill=\"${c}\"/><path d=\"M66 92c12 2 22 1 22-9 0-6-5-9-10-12-8 3-13 11-12 21z\" fill=\"#0002\"/><rect x=\"27\" y=\"18\" width=\"48\" height=\"17\" rx=\"7\" fill=\"#fff\"/>`+face(51,51)];",
"const av=(c,k=\"av\")=>`<svg class=\"${k}\" viewBox=\"0 0 100 100\" aria-hidden=\"true\"><path d=\"M50 0v20\" stroke=\"#ffc94a\" stroke-width=\"3\"/>${ART[c>>3](COL[c&7])}</svg>`;",
"const line=()=>`<div class=\"line\">${[0,9,18,27,36,45,54,63].map(c=>av(c,\"\")).join(\"\")}</div>`;",
"const ICON={",
"  cam:`<svg viewBox=\"0 0 34 34\" aria-hidden=\"true\" fill=\"none\" stroke=\"#34110f\" stroke-width=\"2.6\" stroke-linejoin=\"round\"><path d=\"M4 11h6l3-4h8l3 4h6v16H4z\"/><circle cx=\"17\" cy=\"18.5\" r=\"5\"/></svg>`,",
"  gift:`<svg viewBox=\"0 0 24 24\" aria-hidden=\"true\" fill=\"none\" stroke=\"#ffc94a\" stroke-width=\"2\" stroke-linejoin=\"round\"><path d=\"M4 11h16v9H4zM3 7h18v4H3zM12 7v13M12 7C10 3 6 4 7.5 6.5 8.5 7 12 7 12 7zm0 0c2-4 6-3 4.5-.5C15.5 7 12 7 12 7z\"/></svg>`,",
"  lock:`<svg viewBox=\"0 0 24 24\" aria-hidden=\"true\" fill=\"none\" stroke=\"#ffc94a\" stroke-width=\"2\" stroke-linejoin=\"round\"><path d=\"M5 11h14v10H5zM8 11V8a4 4 0 0 1 8 0v3\"/></svg>`",
"};",
"const srv=(f,...a)=>new Promise((y,n)=>google.script.run.withSuccessHandler(y).withFailureHandler(e=>n(new Error(String(e&&e.message||e).replace(/^\\w*Error: /,\"\"))))[f](...a));",
"",
"const EM=[...\"\u{1F600}\u{1F602}\u{1F60D}\u{1F60E}\u{1F913}\u{1F634}\u{1F92A}\u{1F607}\u{1F973}\u{1F917}\u{1F92D}\u{1F60B}\u{1F929}\u{1F61C}\u{1F970}\u{1F648}\u{1F436}\u{1F431}\u{1F430}\u{1F43C}\u{1F437}\u{1F438}\u{1F414}\u{1F98B}\u{1F41D}\u{1F41F}\u{1F42F}\u{1F984}\u{1F338}\u{1F33B}\u{1F335}\u{1F308}\u{1F525}\u2b50\u{1F319}\u2615\u{1F9CB}\u{1F35C}\u{1F355}\u{1F370}\u{1F36B}\u{1F366}\u{1F349}\u{1F96D}\u{1F353}\u{1F354}\u{1F357}\u{1F990}\u{1F37A}\u{1F382}\u{1F3A4}\u{1F3B8}\u{1F3A7}\u{1F3AC}\u{1F3AE}\u{1F4DA}\u{1F4F8}\u{1F3A8}\u{1F483}\u{1F57A}\u26bd\u{1F3F8}\u{1F3CA}\u{1F6B4}\u{1F3A3}\u{1F6F5}\u{1F697}\u{1F3D6}\u{1F3E0}\u{1FAB4}\u{1F484}\u{1F457}\u{1F460}\u{1F453}\u{1F380}\u{1F48D}\u{1F4B0}\u{1F4AA}\u{1F9D8}\u{1F6D2}\u{1F4F1}\u{1F476}\u{1F451}\u{1F48E}\u{1F496}\u{1F381}\u{1F384}\u{1F385}\u26c4\"];",
"const EMRE=/\\p{RI}\\p{RI}|\\p{Extended_Pictographic}(\\p{EMod}|\ufe0f)?(\u200d\\p{Extended_Pictographic}(\\p{EMod}|\ufe0f)?)*/gu;",
"const KEY=\"oss-dang-ky\";",
"let st={name:\"\",e:[],busy:false,res:null};",
"try{const s=JSON.parse(localStorage.getItem(KEY));if(s&&Number.isInteger(s.c)&&Array.isArray(s.e))st.res=s}catch(x){}",
"",
"const STEPS=[",
"  [\"#ffc94a\",\"T\u00ean v\u00e0 3 emoji\",\"Ch\u1ecdn 3 emoji n\u00f3i v\u1ec1 b\u1ea1n. T\u1ed1i nay ch\u00fang l\u00e0 manh m\u1ed1i \u0111\u1ec3 ng\u01b0\u1eddi nh\u1eadn qu\u00e0 \u0111o\u00e1n ra b\u1ea1n.\"],",
"  [\"#8fd6a4\",\"M\u1eadt danh b\u00ed m\u1eadt\",\"B\u1ea1n nh\u1eadn m\u1ed9t m\u1eadt danh nh\u01b0 \u201c\u0110i\u1ec7p vi\u00ean Cu\u1ed9n Ch\u1ec9 B\u00ed \u1ea8n\u201d. \u0110\u1eebng k\u1ec3 cho ai!\"],",
"  [\"#ff9eb5\",\"Trao qu\u00e0\",\"Khi m\u1eadt danh c\u1ee7a b\u1ea1n hi\u1ec7n tr\u00ean m\u00e0n h\u00ecnh, ng\u01b0\u1eddi ch\u01a1i c\u00f3 10 gi\u00e2y \u0111\u1ec3 \u0111o\u00e1n. Sau \u0111\u00f3 b\u1ea1n b\u01b0\u1edbc ra trao qu\u00e0.\"]",
"];",
"function form(){",
"  $(\"#app\").innerHTML=`<header class=\"c\"><h1>Operation Secret Santa</h1><p class=\"sub\">B\u00ed m\u1eadt \u1edf X\u01b0\u1edfng May Gi\u00e1ng Sinh</p></header>${line()}",
"  <section class=\"how\" aria-labelledby=\"how\"><h2 id=\"how\">Lu\u1eadt ch\u01a1i nhanh</h2><ol>${STEPS.map(([b,t,d],i)=>`<li><span class=\"btn-num\" style=\"--b:${b}\" aria-hidden=\"true\">${i+1}</span><div><h3>${t}</h3><p>${d}</p></div></li>`).join(\"\")}</ol></section>",
"  <form id=\"f\" novalidate>",
"    <div class=\"field\"><label for=\"nm\">T\u00ean c\u1ee7a b\u1ea1n <span class=\"count\" id=\"ct\" aria-hidden=\"true\"></span></label>",
"      <p class=\"hint\" id=\"nmh\">T\u00ean m\u1ecdi ng\u01b0\u1eddi hay g\u1ecdi b\u1ea1n. Tr\u00f9ng t\u00ean th\u00ec ghi th\u00eam h\u1ecd.</p>",
"      <input id=\"nm\" maxlength=\"40\" autocomplete=\"name\" autocapitalize=\"words\" enterkeyhint=\"next\" aria-describedby=\"nmh\" placeholder=\"V\u00ed d\u1ee5: Lan Anh\" value=\"${esc(st.name)}\"></div>",
"    <div class=\"field\"><p class=\"lbl\" id=\"eml\">3 emoji n\u00f3i v\u1ec1 b\u1ea1n</p>",
"      <p class=\"hint\">Ch\u1ea1m \u0111\u1ec3 ch\u1ecdn. Ch\u1ea1m v\u00e0o \u00f4 \u0111\u00e3 ch\u1ecdn \u0111\u1ec3 \u0111\u1ed5i.</p>",
"      <div class=\"slots\" id=\"slots\" role=\"group\" aria-labelledby=\"eml\"></div>",
"      <div class=\"pick\" id=\"pick\" role=\"group\" aria-label=\"B\u1ea3ng emoji\">${EM.map(x=>`<button type=\"button\" data-a=\"em\" data-v=\"${x}\" aria-label=\"Ch\u1ecdn ${x}\" aria-pressed=\"false\">${x}</button>`).join(\"\")}</div>",
"      <div class=\"kb\"><label for=\"kb\" class=\"hint\" style=\"margin:0 0 6px;font-weight:400\">Kh\u00f4ng th\u1ea5y emoji \u01b0ng \u00fd? G\u00f5 t\u1eeb b\u00e0n ph\u00edm \u0111i\u1ec7n tho\u1ea1i:</label><input id=\"kb\" autocomplete=\"off\" autocorrect=\"off\" spellcheck=\"false\" enterkeyhint=\"done\" placeholder=\"B\u1ea5m v\u00e0o \u0111\u00e2y r\u1ed3i ch\u1ecdn emoji\"></div></div>",
"    <p class=\"err\" id=\"er\" role=\"status\" aria-live=\"polite\"></p>",
"    <button class=\"go\" id=\"sd\" type=\"submit\">Nh\u1eadn m\u1eadt danh</button>",
"    <p class=\"foot\">Ch\u1ec9 ban t\u1ed5 ch\u1ee9c th\u1ea5y t\u00ean v\u00e0 emoji c\u1ee7a b\u1ea1n.</p>",
"  </form>`;",
"  slots();count();",
"}",
"function slots(){",
"  $(\"#slots\").innerHTML=[0,1,2].map(i=>st.e[i]?`<button type=\"button\" class=\"slot\" data-a=\"rm\" data-v=\"${i}\" aria-label=\"Emoji ${i+1}: ${esc(st.e[i])}. Ch\u1ea1m \u0111\u1ec3 b\u1ecf\">${esc(st.e[i])}</button>`:`<span class=\"slot empty\" aria-label=\"\u00d4 ${i+1} c\u00f2n tr\u1ed1ng\">${i+1}</span>`).join(\"\");",
"  const set=new Set(st.e);document.querySelectorAll(\"#pick button\").forEach(b=>b.setAttribute(\"aria-pressed\",set.has(b.dataset.v)));",
"  $(\"#pick\").classList.toggle(\"full\",st.e.length>=3);",
"}",
"function count(){const n=$(\"#nm\");if(n)$(\"#ct\").textContent=n.value.length>30?`${n.value.length}/40`:\"\"}",
"function addEm(x){",
"  if(st.e.length>=3){say(\"\u0110\u1ee7 3 emoji r\u1ed3i. Ch\u1ea1m v\u00e0o m\u1ed9t \u00f4 ph\u00eda tr\u00ean \u0111\u1ec3 \u0111\u1ed5i.\");return}",
"  st.e.push(x);slots();say(\"\");",
"  const s=$(`#slots [data-v=\"${st.e.length-1}\"]`);if(s){s.classList.add(\"pop\");setTimeout(()=>s.classList.remove(\"pop\"),180)}",
"}",
"function say(t){const e=$(\"#er\");if(e)e.textContent=t}",
"function result(){",
"  const r=st.res;",
"  $(\"#app\").innerHTML=`<header class=\"c\"><h1>M\u1eadt danh c\u1ee7a b\u1ea1n</h1></header>",
"  <section class=\"card c\" aria-label=\"M\u1eadt danh\">${av(r.c)}<p class=\"k\">T\u1ed1i nay, b\u1ea1n l\u00e0</p><h2>\u0110i\u1ec7p vi\u00ean <span class=\"nw\">${SHAPES[r.c>>3]}</span> <span class=\"nw\">${MOODS[r.c&7]}</span></h2><div class=\"em\">${r.e.map(x=>`<span>${esc(x)}</span>`).join(\"\")}</div></section>",
"  <div class=\"shot\" role=\"note\">${ICON.cam}<p><b>Ch\u1ee5p m\u00e0n h\u00ecnh ngay!</b>L\u01b0u l\u1ea1i v\u00e0 gi\u1eef b\u00ed m\u1eadt \u0111\u1ebfn ph\u00fat trao qu\u00e0.</p></div>",
"  <div class=\"next\"><p>${ICON.gift}<span>Nh\u1edb mang qu\u00e0 \u0111\u1ebfn ti\u1ec7c.</span></p><p>${ICON.lock}<span>Khi m\u1eadt danh n\u00e0y hi\u1ec7n l\u00ean m\u00e0n h\u00ecnh, b\u1ea1n ch\u00ednh l\u00e0 Secret Santa b\u01b0\u1edbc ra trao qu\u00e0.</span></p></div>",
"  <div class=\"c\"><button class=\"again\" data-a=\"again\">\u0110\u0103ng k\u00fd cho ng\u01b0\u1eddi kh\u00e1c tr\u00ean m\u00e1y n\u00e0y</button></div>`;",
"  scrollTo(0,0);",
"}",
"async function send(){",
"  if(st.busy)return;",
"  const n=$(\"#nm\");st.name=n.value.trim().replace(/\\s+/g,\" \");",
"  if(!st.name){say(\"B\u1ea1n ch\u01b0a nh\u1eadp t\u00ean.\");n.focus();return}",
"  if(st.e.length<3){say(`B\u1ea1n c\u1ea7n ch\u1ecdn \u0111\u1ee7 3 emoji (c\u00f2n thi\u1ebfu ${3-st.e.length}).`);return}",
"  st.busy=true;const b=$(\"#sd\");b.disabled=true;b.textContent=\"\u0110ang g\u1eedi\u2026\";say(\"\");",
"  try{",
"    const c=await srv(\"dangKy\",st.name,st.e);",
"    st.res={c:Number(c),e:st.e.slice(),name:st.name};",
"    try{localStorage.setItem(KEY,JSON.stringify(st.res))}catch(x){}",
"    result();",
"  }catch(x){say(x.message||\"Ch\u01b0a g\u1eedi \u0111\u01b0\u1ee3c. B\u1ea1n th\u1eed l\u1ea1i nh\u00e9.\");b.disabled=false;b.textContent=\"Nh\u1eadn m\u1eadt danh\"}",
"  st.busy=false;",
"}",
"const ACT={",
"  em(v){const i=st.e.indexOf(v);if(i>=0){st.e.splice(i,1);slots()}else addEm(v)},",
"  rm(v){st.e.splice(+v,1);slots();say(\"\")},",
"  again(){st={name:\"\",e:[],busy:false,res:null};try{localStorage.removeItem(KEY)}catch(x){}form();scrollTo(0,0);$(\"#nm\").focus()}",
"};",
"addEventListener(\"click\",e=>{const b=e.target.closest(\"[data-a]\");if(b&&!b.disabled)ACT[b.dataset.a](b.dataset.v)});",
"addEventListener(\"submit\",e=>{e.preventDefault();send()});",
"addEventListener(\"keydown\",e=>{if(e.key===\"Enter\"&&e.target.id===\"nm\"){e.preventDefault();$(\"#pick button\").focus()}});",
"addEventListener(\"input\",e=>{",
"  if(e.target.id===\"kb\"){const v=e.target.value,m=v.match(EMRE)||[];if(m.length){m.forEach(x=>{if(!st.e.includes(x))addEm(x)});e.target.value=\"\"}}",
"  if(e.target.id===\"nm\"){st.name=e.target.value;count()}",
"});",
"st.res?result():form();",
"}",
"</script></body></html>"
];
