/* =====================================================================
   HIPERNOVA — data layer + hidden admin (CMS)
   · Public site reads  : GET  API_URL?action=read            (Google Apps Script → Google Sheet)
   · Admin writes       : POST API_URL {action:'save', token}  (password checked server-side)
   · No API_URL         : DEMO mode — data lives in this browser's localStorage
   Uses globals from the site script: DATA, setData(), route(), esc(), pad(), $
   ===================================================================== */
(function(){
"use strict";
const CFG = Object.assign({API_URL: "", DEMO_PASSWORD: "hipernova", CLICKS: 5}, window.HN_CONFIG || {});
const DEMO = !CFG.API_URL;
const store = (s) => ({
  get(k){ try { return s.getItem(k); } catch(e){ return null; } },
  set(k, v){ try { s.setItem(k, v); } catch(e){} },
  del(k){ try { s.removeItem(k); } catch(e){} }
});
const LS = store(window.localStorage), SS = store(window.sessionStorage);
const clone = o => JSON.parse(JSON.stringify(o));
/* an old bug could leave the literal text "undefined" in empty Spanish cells: treat it as empty */
function scrub(o){
  if (typeof o === "string") return o === "undefined" ? "" : o;
  if (Array.isArray(o)){ const a = o.map(scrub); return a.length && a.every(x => x === "") && o.every(x => typeof x === "string") ? [] : a; }
  if (o && typeof o === "object"){ for (const k of Object.keys(o)) o[k] = scrub(o[k]); }
  return o;
}
const TEXTURES = ["halftone","flow","topo","dither","moire","grain","particles"];
const SYMBOLS = ["nucleo","expansion","orbita","campo","transicion","halftone","onda","topografia","particulas","superposicion","vector"];
const LISTS = ["client","industry","type","role","country"];
const q = (s, r = document) => r.querySelector(s);
const qa = (s, r = document) => [...r.querySelectorAll(s)];
const ea = s => String(s ?? "").replace(/&/g,"&amp;").replace(/"/g,"&quot;").replace(/</g,"&lt;");
const et = s => String(s ?? "").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
const API_REQUIRED = "2026-12-27.2";   // Code.gs VERSION this site expects
const ADM = {apiWarn:"", lang:"en", open:false, tab:"cases", editing:null, data:null, dirty:false, token:SS.get("hn_tok") || null, busy:false};

/* ---------------------------------------------------------------- API */
async function api(payload){
  const r = await fetch(CFG.API_URL, {method:"POST", headers:{"Content-Type":"text/plain;charset=utf-8"}, body:JSON.stringify(payload)});
  if (!r.ok) throw new Error("Server error " + r.status);
  return r.json();
}
function normalize(d){
  d.projects = (d.projects || []).map(p => {
    LISTS.forEach(k => p[k] = Array.isArray(p[k]) ? p[k] : []);
    p.industry = p.industry.map(x => x.replace(/^Goverment/, "Government"));
    p.status = p.status === "draft" ? "draft" : "published";
    p.highlight = !!p.highlight; p.link = p.link || "";
    p.sub = p.sub || ""; p.excerpt = p.excerpt || ""; p.html = p.html || "";
    p.texture = TEXTURES.includes(p.texture) ? p.texture : "halftone"; p.cover = p.cover || "";
    return p;
  });
  d.es = d.es || {}; d.es.config = d.es.config || {}; d.es.pages = d.es.pages || {};
  ["home","approach","about","thinking"].forEach(k => d.es.pages[k] = d.es.pages[k] || {});
  d.projects.forEach(p => p.es = p.es || {});
  d.i18n = d.i18n || {}; d.i18n.es = d.i18n.es || {};
  d.config = d.config || {}; d.config.clients = d.config.clients || []; d.pages = d.pages || {};
  ["home","approach","about","thinking"].forEach(k => d.pages[k] = d.pages[k] || {});
  d.pages.home.phrases = d.pages.home.phrases || []; d.pages.home.hero = d.pages.home.hero || "";
  const A = d.pages.approach, B = d.pages.about, T = d.pages.thinking;
  A.principles = A.principles || []; B.experience = B.experience || [];
  ["education","certifications","disciplines"].forEach(k => B[k] = B[k] || []);
  T.publications = T.publications || []; d.config.disciplines = d.config.disciplines || [];
  return d;
}
async function login(pw){
  if (DEMO){ if (pw !== CFG.DEMO_PASSWORD) throw new Error("Wrong password"); ADM.token = "demo"; }
  else { const r = await api({action:"login", password:pw}); if (!r.ok) throw new Error(r.error || "Wrong password"); ADM.token = r.token; }
  SS.set("hn_tok", ADM.token);
}
async function loadAdminData(){
  if (DEMO){ const s = LS.get("hn_demo_data"); return normalize(s ? JSON.parse(s) : await (await fetch("database/seed.json?_=" + Date.now())).json()); }
  const r = await api({action:"readAdmin", token:ADM.token});
  if (r.error){ const e = new Error(r.error); e.auth = r.error === "unauthorized"; throw e; }
  return normalize(scrub(r.data));
}
const stamp = () => { const d = new Date(); return pad(d.getDate()) + "." + pad(d.getMonth() + 1) + "." + d.getFullYear(); };
const strip = (k, v) => k[0] === "_" ? undefined : v;

/* public data (what visitors see) — always from the Sheet; demo mode reads database/seed.json */
async function fetchPublic(){
  if (DEMO){ const s = LS.get("hn_demo_data"); if (s) return JSON.parse(s); return (await fetch("database/seed.json?_=" + Date.now())).json(); }
  const r = await fetch(CFG.API_URL + (CFG.API_URL.includes("?") ? "&" : "?") + "action=read&_=" + Date.now());
  const d = await r.json(); if (!d || d.error || !d.projects) throw new Error((d && d.error) || "bad response");
  scrub(d); LS.set("hn_cache", JSON.stringify(d)); return d;
}
async function loadPublic(){
  try {
    const d = await fetchPublic(); d.projects.forEach(p => p.status = p.status || "published");
    if (window.ADMIN_ON) return;
    if (!window.HN_READY || JSON.stringify(d) !== JSON.stringify(DATA)){ window.HN_READY = true; setData(d); route(); }
  } catch(e){
    console.warn("[HN] could not load the content:", e);
    if (!window.HN_READY){
      q("#app").innerHTML = `<section class="phead s-energy"><div class="wrap"><span class="t-meta" data-nt>Connection</span><h1>Content unavailable.</h1><p class="t-lead">The portfolio couldn't load its content. Check your connection and try again.</p><div class="btns"><button class="hn-btn" id="hn-retry">Retry</button></div></div></section>`;
      q("#hn-retry").onclick = () => { q("#app").innerHTML = loadingView(); loadPublic(); };
    }
  }
}

/* ---------------------------------------------------------------- helpers */
function toast(msg, bad){
  qa(".toast").forEach(t => t.remove());
  const t = document.createElement("div"); t.className = "toast" + (bad ? " err" : ""); t.textContent = msg; document.body.append(t);
  setTimeout(() => t.remove(), bad ? 6000 : 2600);
}
const slugify = s => String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"").slice(0,80) || "case";
function uniqueSlug(base, except){
  let s = slugify(base), n = 2; const taken = x => ADM.data.projects.some(p => p !== except && p.slug === x);
  const root = s; while (taken(s)) s = root + "-" + n++;
  return s;
}
const getPath = (o, path) => path.split(".").reduce((a, k) => a == null ? a : a[k], o);
function setPath(o, path, v){
  const ks = path.split("."), last = ks.pop(); let t = o;
  ks.forEach((k, i) => { const nxt = (ks[i + 1] !== undefined ? ks[i + 1] : last); if (t[k] == null) t[k] = /^\d+$/.test(nxt) ? [] : {}; t = t[k]; });
  t[last] = v;
}
function markDirty(on = true){
  ADM.dirty = on;
  const s = q("#adm-status"); if (s){ s.textContent = on ? "● Unsaved changes" : "All changes saved"; s.classList.toggle("dirty", on); }
  q("#adm-pill").classList.toggle("dirty", on);
}
function syncSite(){ setData(ADM.data); }

/* generic modal: fields → values (or null when cancelled). onSubmit may throw to show an inline error. */
function ask({title, note, fields, ok = "OK", onSubmit}){
  return new Promise(resolve => {
    const bg = document.createElement("div"); bg.className = "mdl-bg";
    bg.innerHTML = `<form class="mdl" autocomplete="off"><h3>${et(title)}</h3>${note ? `<p class="mdl-note">${note}</p>` : ""}
      ${fields.map(f => `<div class="fld"><label>${et(f.label)}</label><input name="${f.name}" type="${f.type || "text"}" value="${ea(f.value || "")}" placeholder="${ea(f.placeholder || "")}"></div>`).join("")}
      <div class="err"></div><div class="btns"><button class="hn-btn sm accent" type="submit">${et(ok)}</button><button class="hn-btn sm outline" type="button" data-x>Cancel</button></div></form>`;
    document.body.append(bg);
    const form = q("form", bg), err = q(".err", bg);
    const close = v => { bg.remove(); document.removeEventListener("keydown", esc2, true); resolve(v); };
    const esc2 = e => { if (e.key === "Escape"){ e.stopPropagation(); close(null); } };
    document.addEventListener("keydown", esc2, true);
    q("[data-x]", bg).onclick = () => close(null);
    bg.addEventListener("mousedown", e => { if (e.target === bg) close(null); });
    form.onsubmit = async e => {
      e.preventDefault();
      const vals = Object.fromEntries(new FormData(form).entries());
      try { const res = onSubmit ? await onSubmit(vals) : vals; close(res === undefined ? vals : res); }
      catch(x){ err.textContent = x.message || String(x); }
    };
    setTimeout(() => q("input", bg).focus(), 30);
  });
}

/* ---------------------------------------------------------------- URL helpers */
const driveId = u => { const m = u.match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:[^#]*&)?id=|thumbnail\?(?:[^#]*&)?id=)([\w-]{15,})/) || u.match(/docs\.google\.com\/[^?#]*\/d\/([\w-]{15,})/); return m && m[1]; };
function imageUrl(u){
  u = u.trim(); const id = driveId(u);
  if (id) return `https://lh3.googleusercontent.com/d/${id}=w1600`;
  if (/drive\.google\.com\/drive\/(u\/\d+\/)?folders|drive\.google\.com\/(drive|folderview)/i.test(u)) throw new Error("That is a folder link. Open the image in Drive → Share → Copy link.");
  if (/(drive|docs)\.google\.com/i.test(u)) throw new Error("Couldn't find the file id in that link. Use Drive → Share → Copy link on the image itself.");
  if (!/^https?:\/\//i.test(u)) throw new Error("Paste a link that starts with https://");
  return u;
}
function videoUrl(u){
  u = u.trim(); let m;
  if ((m = u.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/|youtube-nocookie\.com\/embed\/)([\w-]{6,})/))) return "https://www.youtube-nocookie.com/embed/" + m[1];
  if ((m = u.match(/vimeo\.com\/(?:video\/)?(\d+)/))) return "https://player.vimeo.com/video/" + m[1];
  const id = driveId(u); if (id) return `https://drive.google.com/file/d/${id}/preview`;
  throw new Error("Use a YouTube, Vimeo or Google Drive video link");
}
const safeHref = h => { h = (h || "").trim(); return /^(https?:|mailto:|#)/i.test(h) ? h : (/^[\w.-]+\.[a-z]{2,}/i.test(h) ? "https://" + h : ""); };

/* ---------------------------------------------------------------- HTML sanitizer / serializer */
function inline(n){
  let o = "";
  n.childNodes.forEach(c => {
    if (c.nodeType === 3){ o += et(c.nodeValue.replace(/ /g, " ")); return; }
    if (c.nodeType !== 1) return;
    const t = c.tagName;
    if (t === "BR") o += "<br>";
    else if (t === "B" || t === "STRONG" || /font-weight:\s*(bold|[6-9]00)/.test(c.getAttribute("style") || "")) o += "<strong>" + inline(c) + "</strong>";
    else if (t === "I" || t === "EM" || /font-style:\s*italic/.test(c.getAttribute("style") || "")) o += "<em>" + inline(c) + "</em>";
    else if (t === "A"){ const h = safeHref(c.getAttribute("href")); o += h ? `<a href="${ea(h)}" target="_blank" rel="noopener">${inline(c)}</a>` : inline(c); }
    else if (c.classList.contains("fig-x") || t === "SCRIPT" || t === "STYLE" || t === "IMG" || t === "IFRAME") { /* skip */ }
    else o += inline(c);
  });
  return o;
}
const clean = s => s.replace(/(<br>)+$/, "").replace(/^(<br>)+/, "").trim();
function blocks(root, numbered, ctx = {n:0}){
  let out = "";
  root.childNodes.forEach(c => {
    if (c.nodeType === 3){ const t = c.nodeValue.trim(); if (t) out += `<p>${et(t)}</p>\n`; return; }
    if (c.nodeType !== 1) return;
    const t = c.tagName;
    if (t === "H1" || t === "H2"){ const x = clean(inline(c)); if (x){ ctx.n++; out += `<h2 class="c-h2">${numbered ? `<span class="idx">${pad(ctx.n)} —</span>` : ""}${x}</h2>\n`; } }
    else if (/^H[3-6]$/.test(t)){ const x = clean(inline(c)); if (x) out += `<h3 class="c-h3">${x}</h3>\n`; }
    else if (t === "BLOCKQUOTE"){ const x = clean(inline(c)); if (x) out += `<blockquote class="c-quote">${x}</blockquote>\n`; }
    else if (t === "UL" || t === "OL"){
      const lis = [...c.children].filter(li => li.tagName === "LI").map(li => clean(inline(li))).filter(Boolean);
      const tag = t.toLowerCase(); if (lis.length) out += `<${tag}>${lis.map(x => `<li>${x}</li>`).join("")}</${tag}>\n`;
    }
    else if (t === "FIGURE"){
      const img = q("img", c), ifr = q("iframe", c);
      if (img && img.getAttribute("src")) out += `<figure class="c-img"><img src="${ea(img.getAttribute("src"))}" alt="${ea(img.getAttribute("alt") || "")}" loading="lazy"></figure>\n`;
      else if (ifr && ifr.getAttribute("src")) out += `<figure class="c-video"><iframe src="${ea(ifr.getAttribute("src"))}" title="Video" loading="lazy" allow="accelerometer; encrypted-media; picture-in-picture" allowfullscreen></iframe></figure>\n`;
    }
    else if ((t === "P" || t === "DIV" || t === "SECTION" || t === "ARTICLE") && c.querySelector("p,h1,h2,h3,h4,ul,ol,blockquote,figure,div")) out += blocks(c, numbered, ctx);
    else if (t === "SCRIPT" || t === "STYLE" || t === "IMG" || t === "IFRAME") { /* skip */ }
    else { const x = clean(inline(c)); if (x) out += `<p>${x}</p>\n`; }
  });
  return out.trim();
}

/* ---------------------------------------------------------------- editor */
const ED = {el:null, range:null, project:null, imgs:[], alt2:{}};
function figureEl(kind, src, alt){
  const f = document.createElement("figure"); f.className = kind; f.contentEditable = "false";
  f.innerHTML = kind === "c-img" ? `<img referrerpolicy="no-referrer" src="${ea(src)}" alt="${ea(alt || "")}">` : `<iframe src="${ea(src)}" title="Video" allowfullscreen></iframe>`;
  const x = document.createElement("button"); x.type = "button"; x.className = "fig-x"; x.textContent = "Remove"; x.contentEditable = "false"; f.append(x);
  const im = q("img", f); if (im) im.onerror = () => { if (!q(".fig-bad", f)) f.insertAdjacentHTML("beforeend", `<div class="fig-bad">Image could not load. If it's from Drive, share the file as “Anyone with the link”.</div>`); };
  return f;
}
function loadIntoEditor(html){
  const tmp = document.createElement("div"); tmp.innerHTML = html;
  qa(".idx", tmp).forEach(e => e.remove());
  qa("figure", tmp).forEach(f => {
    const im = q("img", f), fr = q("iframe", f);
    f.replaceWith(im ? figureEl("c-img", im.getAttribute("src"), im.getAttribute("alt")) : fr ? figureEl("c-video", fr.getAttribute("src")) : document.createComment(""));
  });
  ED.el.innerHTML = tmp.innerHTML;
  if (!ED.el.children.length) ED.el.innerHTML = "<p><br></p>";
  fixBlocks(); flagEmpty();
}
function fixBlocks(){
  [...ED.el.children].forEach(c => {
    const t = c.tagName, want = t === "H2" ? "c-h2" : t === "H3" ? "c-h3" : t === "BLOCKQUOTE" ? "c-quote" : null;
    if (t === "FIGURE") return;
    if (want){ if (c.className !== want) c.className = want; } else if (c.className) c.removeAttribute("class");
    if (c.hasAttribute("style")) c.removeAttribute("style");
  });
}
function flagEmpty(){
  const e = ED.el; e.classList.toggle("empty", e.children.length <= 1 && !e.textContent.trim() && !q("figure", e));
}
function edHTML(){
  const c = ED.el.cloneNode(true);
  return blocks(c, true);
}
let saveT;
function changed(){
  ED.touched = true; fixBlocks(); flagEmpty(); positionPlus();
  clearTimeout(saveT); saveT = setTimeout(commitBody, 250);
  markDirty();
}
function commitBody(){
  if (!ED.project || !ED.el) return;
  const p = ED.project, html = edHTML();
  if (ADM.lang === "es"){ if (ED.touched){ p.es = p.es || {}; p.es.html = html; p.html = shareImages(html, p.html); } }
  else { p.html = html; if (p.es && p.es.html) p.es.html = shareImages(html, p.es.html); }
}
/* Images are shared by both languages: what was added to or removed from the edited version since the last
   commit is repeated in the other one. Only the changes travel, so older differences between them stay. */
const topBlocks = html => { const t = document.createElement("template"); t.innerHTML = html || ""; return t.content; };
const imgSrc = b => { const im = b.tagName === "FIGURE" && q("img", b); return im ? im.getAttribute("src") : null; };
const imageList = html => [...topBlocks(html).children].map(imgSrc).filter(Boolean);
function without(list, minus){ const m = [...minus]; return list.filter(x => { const i = m.indexOf(x); if (i < 0) return true; m.splice(i, 1); return false; }); }
function shareImages(from, to){
  const now = imageList(from), gone = without(ED.imgs, now), added = without(now, ED.imgs);
  ED.imgs = now;
  if (!gone.length && !added.length) return to;
  const src = [...topBlocks(from).children], root = topBlocks(to);
  gone.forEach(u => {
    const f = [...root.children].find(b => imgSrc(b) === u); if (!f) return;
    ED.alt2[u] = q("img", f).getAttribute("alt") || ""; f.remove();   // keeps its description in case of undo
  });
  src.forEach((b, i) => {
    const u = imgSrc(b), k = added.indexOf(u); if (!u || k < 0) return;
    added.splice(k, 1);
    if (imageList(root.innerHTML).filter(x => x === u).length >= now.filter(x => x === u).length) return;   // already there
    // same place = same section, same number of text blocks after its heading, same order among neighbouring images
    let sec = 0, off = 0, run = 0;
    src.slice(0, i).forEach(x => { if (imgSrc(x)) run++; else { run = 0; if (x.tagName === "H2"){ sec++; off = 0; } else off++; } });
    const dst = [...root.children]; let at = 0;
    if (sec){ const hs = dst.filter(x => x.tagName === "H2"); at = hs[sec - 1] ? dst.indexOf(hs[sec - 1]) + 1 : dst.length; }
    while (at < dst.length && dst[at].tagName !== "H2" && (imgSrc(dst[at]) ? off > 0 || run > 0 : off > 0)){ if (imgSrc(dst[at])){ if (!off) run--; } else off--; at++; }
    const f = b.cloneNode(true); if (ED.alt2[u]) q("img", f).setAttribute("alt", ED.alt2[u]);
    root.insertBefore(f, dst[at] || null);
  });
  return [...root.children].map(x => x.outerHTML).join("\n");
}
function currentBlock(){
  const s = getSelection(); if (!s.rangeCount) return null;
  let n = s.anchorNode; if (!n || !ED.el.contains(n)) return null;
  while (n && n.parentNode !== ED.el) n = n.parentNode;
  return n && n.nodeType === 1 ? n : null;
}
function saveRange(){ const s = getSelection(); if (s.rangeCount && ED.el.contains(s.anchorNode)) ED.range = s.getRangeAt(0).cloneRange(); }
function restoreRange(){
  ED.el.focus();
  if (ED.range){ const s = getSelection(); s.removeAllRanges(); s.addRange(ED.range); }
}
function placeCaret(el){ const r = document.createRange(); r.selectNodeContents(el); r.collapse(true); const s = getSelection(); s.removeAllRanges(); s.addRange(r); ED.range = r.cloneRange(); }
function setBlock(tag){
  ED.el.focus(); const b = currentBlock();
  if (b && tag !== "p" && b.tagName.toLowerCase() === tag) tag = "p";
  document.execCommand("formatBlock", false, tag); changed();
}
function insertFigure(fig){
  restoreRange(); const b = currentBlock();
  if (b && b.tagName === "P" && !b.textContent.trim() && !q("img", b)) b.replaceWith(fig);
  else if (b) b.after(fig); else ED.el.append(fig);
  let nx = fig.nextElementSibling;
  if (!nx || nx.tagName !== "P"){ nx = document.createElement("p"); nx.innerHTML = "<br>"; fig.after(nx); }
  placeCaret(nx); changed();
}
async function addImage(){
  saveRange();
  const ES = ADM.lang === "es", both = ES || !!(ED.project.es && ED.project.es.html), L = ES ? ["Spanish", "English"] : ["English", "Spanish"];
  const v = await ask({title:"Add image", note:"Paste a Google Drive share link (file set to “Anyone with the link”) or any image URL. You only add it once: it goes into the English and the Spanish version.", ok:"Insert",
    fields:[{name:"url", label:"Image link", placeholder:"https://drive.google.com/file/d/…/view"}, {name:"alt", label:both ? `Description in ${L[0]} (alt text)` : "Description (alt text)", placeholder:"What the image shows"},
      ...(both ? [{name:"alt2", label:`Description in ${L[1]} (optional)`, placeholder:"Empty = same description"}] : [])],
    onSubmit: x => ({url:imageUrl(x.url), alt:x.alt, alt2:(x.alt2 || "").trim()})});
  if (v){ ED.alt2[v.url] = v.alt2; insertFigure(figureEl("c-img", v.url, v.alt)); } else restoreRange();
}
async function addVideo(){
  saveRange();
  const v = await ask({title:"Add video", note:"YouTube, Vimeo or Google Drive video link.", ok:"Insert",
    fields:[{name:"url", label:"Video link", placeholder:"https://www.youtube.com/watch?v=…"}], onSubmit: x => ({url:videoUrl(x.url)})});
  if (v) insertFigure(figureEl("c-video", v.url)); else restoreRange();
}
async function addLink(){
  saveRange(); const sel = getSelection();
  if (!sel.rangeCount || sel.isCollapsed){ toast("Select some text first"); return; }
  const cur = (sel.anchorNode.parentElement.closest("a") || {}).href || "";
  const v = await ask({title:"Link", note:"Leave empty to remove the link.", ok:"Apply", fields:[{name:"url", label:"URL", value:cur, placeholder:"https://…"}], onSubmit: x => ({url:x.url.trim()})});
  restoreRange(); if (!v) return;
  const h = safeHref(v.url);
  if (!h) document.execCommand("unlink"); else document.execCommand("createLink", false, h);
  changed();
}
function runTool(act){
  ED.el.focus();
  switch(act){
    case "h2": return setBlock("h2");
    case "h3": return setBlock("h3");
    case "p": return setBlock("p");
    case "quote": return setBlock("blockquote");
    case "ul": document.execCommand("insertUnorderedList"); return changed();
    case "ol": document.execCommand("insertOrderedList"); return changed();
    case "b": document.execCommand("bold"); return changed();
    case "i": document.execCommand("italic"); return changed();
    case "link": return addLink();
    case "img": return addImage();
    case "video": return addVideo();
    case "undo": document.execCommand("undo"); return changed();
  }
}
/* floating "+" (empty line) and selection bubble */
function positionPlus(){
  const plus = q("#adm-plus"); if (!plus) return;
  const b = currentBlock(), s = getSelection();
  if (b && b.tagName === "P" && !b.textContent.trim() && !q("img", b) && s.isCollapsed){
    const r = b.getBoundingClientRect(), h = ED.el.getBoundingClientRect();
    plus.style.display = "block"; plus.style.top = (r.top - h.top + Math.max(0, (r.height - 28) / 2)) + "px";
  } else { plus.style.display = "none"; q("#adm-plusmenu").classList.remove("open"); }
}
function positionBubble(){
  const bub = q("#adm-bub"); if (!bub) return;
  const s = getSelection();
  if (!ED.el || !s.rangeCount || s.isCollapsed || !ED.el.contains(s.anchorNode) || !ED.el.contains(s.focusNode)) { bub.classList.remove("open"); return; }
  const r = s.getRangeAt(0).getBoundingClientRect(); if (!r.width && !r.height) { bub.classList.remove("open"); return; }
  bub.classList.add("open");
  const w = bub.offsetWidth; bub.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + "px"; bub.style.top = Math.max(8, r.top - 46) + "px";
}
document.addEventListener("selectionchange", () => { if (ADM.open && ED.el && ED.el.isConnected){ positionBubble(); positionPlus(); } });

function bindEditor(){
  const e = ED.el;
  document.execCommand("defaultParagraphSeparator", false, "p");
  e.addEventListener("input", changed);
  e.addEventListener("keyup", () => { saveRange(); positionPlus(); });
  e.addEventListener("mouseup", () => { saveRange(); });
  e.addEventListener("blur", commitBody);
  e.addEventListener("keydown", ev => {
    if ((ev.metaKey || ev.ctrlKey) && ev.key.toLowerCase() === "k"){ ev.preventDefault(); addLink(); return; }
    if (ev.key === " " && !ev.metaKey && !ev.ctrlKey){
      const b = currentBlock(), s = getSelection();
      if (b && b.tagName === "P" && s.isCollapsed){
        const t = b.textContent, map = {"##":"h2", "###":"h3", ">":"blockquote"};
        if (map[t]){ ev.preventDefault(); b.innerHTML = "<br>"; setBlock(map[t]); return; }
        if (t === "-" || t === "*"){ ev.preventDefault(); b.innerHTML = "<br>"; document.execCommand("insertUnorderedList"); changed(); return; }
        if (t === "1."){ ev.preventDefault(); b.innerHTML = "<br>"; document.execCommand("insertOrderedList"); changed(); return; }
      }
    }
  });
  e.addEventListener("paste", ev => {
    ev.preventDefault();
    const html = ev.clipboardData.getData("text/html"), txt = ev.clipboardData.getData("text/plain");
    let out;
    if (html){ const t = document.createElement("div"); t.innerHTML = html; out = blocks(t, false); }
    if (!out) out = txt.split(/\n+/).filter(Boolean).map(l => `<p>${et(l)}</p>`).join("");
    document.execCommand("insertHTML", false, out); changed();
  });
  e.addEventListener("click", ev => {
    const x = ev.target.closest(".fig-x"); if (x){ x.closest("figure").remove(); if (!e.children.length) e.innerHTML = "<p><br></p>"; changed(); return; }
    qa("figure.sel", e).forEach(f => f.classList.remove("sel"));
    const f = ev.target.closest("figure"); if (f) f.classList.add("sel");
  });
  e.addEventListener("keydown", ev => {
    if ((ev.key === "Backspace" || ev.key === "Delete")){
      const f = q("figure.sel", e); if (f){ ev.preventDefault(); f.remove(); changed(); }
    }
  });
}

/* ---------------------------------------------------------------- import initial content (seed.json → Sheet) */
const isEmpty = v => v == null || v === "" || v === "undefined" || (Array.isArray(v) && v.length === 0);
function fillEmpty(parent, key, src){
  const cur = parent[key];
  if (isEmpty(cur)){ parent[key] = clone(src); return isEmpty(src) ? 0 : 1; }
  if (Array.isArray(src) && Array.isArray(cur) && src.length && Array.isArray(src[0])){
    let n = 0; src.forEach((row, i) => { if (!cur[i]){ cur[i] = clone(row); n++; return; } row.forEach((v, j) => { if (isEmpty(cur[i][j]) && !isEmpty(v)){ cur[i][j] = v; n++; } }); }); return n;
  }
  if (src && typeof src === "object" && !Array.isArray(src)){ let n = 0; for (const k in src) n += fillEmpty(cur, k, src[k]); return n; }
  return 0;
}
const hasSpanish = d => d.projects.some(p => p.es && (p.es.title || p.es.html)) && Object.keys((d.i18n && d.i18n.es) || {}).length > 0;
async function importSeed(){
  let seed; try { seed = await (await fetch("database/seed.json?_=" + Date.now())).json(); } catch(e){ return toast("Could not read database/seed.json", true); }
  const D = ADM.data; let n = 0;
  for (const p of D.projects){
    const s = seed.projects.find(x => x.slug === p.slug); if (!s || !s.es) continue;
    p.es = p.es || {}; ["title", "sub", "excerpt", "html"].forEach(k => { n += fillEmpty(p.es, k, s.es[k] || ""); });
  }
  n += fillEmpty(D, "es", seed.es || {});
  (seed.es_fixes || []).forEach(f => { const p = D.projects.find(x => x.slug === f.slug); if (p && p.es && p.es[f.field] === f.old){ p.es[f.field] = f.new; n++; } });
  D.i18n.es = D.i18n.es || {}; Object.keys((seed.i18n && seed.i18n.es) || {}).forEach(k => { if (!D.i18n.es[k]){ D.i18n.es[k] = seed.i18n.es[k]; n++; } });
  n += fillEmpty(D.pages.home, "hero", seed.pages.home.hero); n += fillEmpty(D.pages.home, "phrases", seed.pages.home.phrases);
  n += fillEmpty(D.config, "clients", seed.config.clients);
  if (!n) return toast("Nothing to import: the database already has this content");
  markDirty(); syncSite(); render(); toast(`Imported ${n} missing fields. Press “Save to Sheets” to store them.`);
}

/* ---------------------------------------------------------------- views */
const coverHTML = p => p.cover ? `<img class="duo orig" referrerpolicy="no-referrer" src="${ea(p.cover)}" alt=""><button type="button" class="ib" data-act="cover-clear">Remove cover</button>` : `<div class="cover-none">No cover — the “${et(p.texture)}” texture is used</div>`;
const chipsHTML = (key, vals) => {
  const opts = [...new Set(ADM.data.projects.flatMap(p => p[key]))].sort();
  return `<div class="chipsin" data-chips="${key}">${vals.map((v, i) => `<span class="tagchip">${et(v)}<button type="button" data-act="chip-del" data-k="${key}" data-i="${i}" aria-label="Remove ${ea(v)}">×</button></span>`).join("")}<input list="dl-${key}" data-chip-in="${key}" placeholder="${vals.length ? "" : "Type and press Enter"}"></div><datalist id="dl-${key}">${opts.map(o => `<option value="${ea(o)}">`).join("")}</datalist>`;
};
function viewCases(){
  const P = ADM.data.projects, pub = P.filter(p => p.status === "published").length;
  return `<div class="row-h"><div><h1>Cases</h1><p class="muted" style="margin:0">${P.length} cases · ${pub} published · ${P.length - pub} draft. Order here = order on the site.</p></div>
    <button class="hn-btn accent" data-act="new">New case</button></div>
    ${hasSpanish(ADM.data) ? "" : `<div class="adm-note"><b>The database has no Spanish content yet.</b> Import the Spanish texts, case translations and UI translations that ship with the project, then save. Only empty fields are filled; nothing you wrote is overwritten.
      <button class="hn-btn sm accent" data-act="import-seed">Import Spanish &amp; translations</button></div>`}
    <div class="cl">${P.map((p, i) => `<div class="cl-r">
      <span class="n">${pad(i + 1)}</span>
      <button class="tt" data-act="edit" data-i="${i}">${et(p.title || "Untitled")}${p.es && p.es.html ? ' <span class="st pub" style="font-size:9px;padding:3px 5px;cursor:default">ES</span>' : ""}</button>
      <span class="n yr">${p.year || "—"}</span>
      <span class="cc">${et(p.client.join(", ") || "—")}</span>
      <span class="stc"><button class="st ${p.status === "published" ? "pub" : "draft"}" data-act="status" data-i="${i}" title="Click to toggle">${p.status}</button></span>
      <span class="cl-act">
        <button class="ib ${p.highlight ? "on" : ""}" data-act="star" data-i="${i}" title="Highlight on home">${p.highlight ? "★" : "☆"}</button>
        <button class="ib" data-act="up" data-i="${i}" title="Move up">▲</button><button class="ib" data-act="down" data-i="${i}" title="Move down">▼</button>
        <button class="ib" data-act="view" data-i="${i}" title="View on site">View</button>
        <button class="ib" data-act="dup" data-i="${i}" title="Duplicate">Copy</button>
        <button class="ib" data-act="del" data-i="${i}" title="Delete">Del</button>
      </span></div>`).join("")}</div>`;
}
function viewEditor(){
  const p = ADM.data.projects[ADM.editing], ES = ADM.lang === "es", pe = p.es || {};
  const lv = f => ES ? (pe[f] || "") : p[f], lph = (f, d) => ES ? (p[f] || d) : d;
  return `<div class="row-h"><button class="hn-btn sm outline" data-act="back">← All cases</button>
      ${ES ? '<span class="st pub" style="cursor:default">Editing the Spanish version — empty fields show the English</span>' : ""}
      <span class="adm-status" style="opacity:.6">Case ${pad(ADM.editing + 1)} / ${pad(ADM.data.projects.length)}</span></div>
    <div class="ed-wrap">
      <div>
        <textarea class="ed-title" rows="1" data-f="title" placeholder="${ea(lph("title", "Case title"))}">${et(lv("title"))}</textarea>
        <textarea class="ed-sub" rows="1" data-f="sub" placeholder="${ea(lph("sub", "Subtitle — one line that frames the case"))}">${et(lv("sub"))}</textarea>
        <div class="ed-tools" id="adm-tools">
          <button data-t="h2" title="Section heading">Section</button><button data-t="h3" title="Subhead">Subhead</button><button data-t="p" title="Normal text">Text</button><button data-t="quote" title="Quote block">Quote</button>
          <span class="sep"></span><button data-t="ul">• List</button><button data-t="ol">1. List</button>
          <span class="sep"></span><button data-t="b"><b>B</b></button><button data-t="i"><i>I</i></button><button data-t="link">Link</button>
          <span class="sep"></span><button data-t="img">+ Image</button><button data-t="video">+ Video</button>
          <span class="sep"></span><button data-t="undo">Undo</button>
        </div>
        <div style="position:relative">
          <button class="plus" id="adm-plus" type="button" title="Add block" contenteditable="false">+</button>
          <div class="ed prose" id="adm-ed" contenteditable="true" spellcheck="true"></div>
        </div>
      </div>
      <aside class="ed-side">
        <div class="fld"><label>Status</label><select data-f="status"><option value="published" ${p.status === "published" ? "selected" : ""}>Published</option><option value="draft" ${p.status === "draft" ? "selected" : ""}>Draft (hidden)</option></select></div>
        <label class="chk fld"><input type="checkbox" data-f="highlight" ${p.highlight ? "checked" : ""}> Highlight on home</label>
        <div class="g2"><div class="fld"><label>Year</label><input type="number" data-f="year" value="${ea(p.year || "")}"></div>
          <div class="fld"><label>Texture</label><select data-f="texture">${TEXTURES.map(t => `<option ${p.texture === t ? "selected" : ""}>${t}</option>`).join("")}</select></div></div>
        <div class="fld"><span class="l">Cover photo</span>
          <div class="cover-prev" id="cover-prev">${coverHTML(p)}</div>
          <input data-cover value="${ea(p.cover)}" placeholder="Paste a Drive link or image URL">
          <span class="hint">Upload the original photo to Drive (“Anyone with the link”). The Hipernova yellow/black filter is applied automatically. Used in the case band and the card thumbnail.</span></div>
        <div class="fld"><label>Slug (URL)</label><input data-f="slug" value="${ea(p.slug)}"></div>
        ${[["client","Client"],["industry","Industry"],["type","Type"],["role","Role"],["country","Country"]].map(([k, l]) => `<div class="fld"><span class="l">${l}</span><div id="chips-${k}">${chipsHTML(k, p[k])}</div></div>`).join("")}
        <div class="fld"><label>External link (optional)</label><input data-f="link" value="${ea(p.link)}" placeholder="https://"></div>
        <div class="fld"><label>Card excerpt</label><textarea rows="4" data-f="excerpt" placeholder="${ea(lph("excerpt", "Empty = generated from the first paragraph"))}">${et(lv("excerpt"))}</textarea></div>
      </aside>
    </div>
    <div class="bub" id="adm-bub"><button data-t="b"><b>B</b></button><button data-t="i"><i>I</i></button><button data-t="link">Link</button><button data-t="h2">H2</button><button data-t="h3">H3</button><button data-t="quote">Quote</button><button data-t="ul">• List</button></div>
    <div class="plusmenu" id="adm-plusmenu"><button data-t="img">Image</button><button data-t="video">Video</button><button data-t="h2">Section heading</button><button data-t="h3">Subhead</button><button data-t="quote">Quote</button><button data-t="ul">Bullet list</button><button data-t="ol">Numbered list</button></div>`;
}
const NOT_TRANSLATED = /^config\.(name|role|email|linkedin|substack|clients)$/;
const F = (label, path, o = {}) => {
  const ES = ADM.lang === "es"; if (ES && NOT_TRANSLATED.test(path)) return "";
  const base = getPath(ADM.data, path), lines = Array.isArray(base);
  const bind = ES ? "es." + path : path, v = ES ? getPath(ADM.data, bind) : base;
  const val = Array.isArray(v) ? v.join("\n") : (v ?? ""), area = o.area || lines;
  const ph = ES ? (Array.isArray(base) ? base.join("\n") : (base || "")) : (o.ph || "");
  return `<div class="fld"><label>${label}${ES ? " · ES" : ""}</label>${area ? `<textarea rows="${o.rows || (lines ? 5 : 3)}" data-bind="${bind}" ${lines ? 'data-kind="lines"' : ""} placeholder="${ea(ph)}">${et(val)}</textarea>` : `<input data-bind="${bind}" value="${ea(val)}" placeholder="${ea(ph)}">`}${o.hint ? `<span class="hint">${o.hint}</span>` : ""}</div>`;
};
function listEditor(list, pathBase, rows){
  if (ADM.lang === "es") return rows.map((r, i) => `<div class="card-box"><div class="top"><span class="t-meta">${pad(i + 1)} — ES</span></div>
    ${F("Title", `${pathBase}.${i}.0`)}${F("Text", `${pathBase}.${i}.1`, {area:true, rows:4})}</div>`).join("");
  return rows.map((r, i) => `<div class="card-box"><div class="top"><span class="t-meta">${pad(i + 1)} —</span><span class="cl-act">
    <button class="ib" data-act="lop" data-op="up" data-list="${list}" data-i="${i}">▲</button><button class="ib" data-act="lop" data-op="down" data-list="${list}" data-i="${i}">▼</button><button class="ib" data-act="lop" data-op="del" data-list="${list}" data-i="${i}">Del</button></span></div>
    ${F("Title", `${pathBase}.${i}.0`)}${F(list === "principles" ? "Text" : "Text (HTML allowed: &lt;strong&gt;, &lt;a&gt;)", `${pathBase}.${i}.1`, {area:true, rows:4})}
    ${list === "principles" ? `<div class="fld"><label>Symbol</label><select data-bind="${pathBase}.${i}.2">${SYMBOLS.map(s => `<option ${r[2] === s ? "selected" : ""}>${s}</option>`).join("")}</select></div>` : ""}</div>`).join("");
}
function viewSite(){
  const D = ADM.data;
  return `<h1>Site texts</h1><p class="muted">Everything that isn't a case. Lists use one item per line.</p>
  <div class="adm-note" style="margin-bottom:8px">Fill any empty field (Spanish, translations, hero phrases, client order) from the project's starter content. Existing text is never overwritten. <button class="hn-btn sm" data-act="import-seed">Import missing content</button></div>
  <h2 class="sh">Identity & contact</h2><div class="g2">${F("Name", "config.name")}${F("Role", "config.role")}</div>
  ${F("Disciplines (one per line)", "config.disciplines")}
  ${F("Client order — one name per line, most relevant first (shown in 5 moving rows on the home)", "config.clients", {rows:10, hint:"Names must match the Client field of your cases. Clients not listed follow automatically (by number of projects, then recency)."})}
  <div class="g2">${F("Email", "config.email", {ph:"you@email.com", hint:"Shows the “Write to me” button when filled"})}${F("LinkedIn URL", "config.linkedin")}</div>${F("Substack URL", "config.substack")}
  <h2 class="sh">Home</h2>${F("Hero headline (static line)", "pages.home.hero", {ph:"I help people, brands and organizations to"})}${F("Hero phrases (one per line — they rotate after the headline)", "pages.home.phrases", {rows:10})}${F("Bio (Practice section)", "pages.home.bio", {area:true, rows:5})}
  <h2 class="sh">Approach</h2>${F("Lead", "pages.approach.lead", {area:true, rows:4})}
  <div class="row-h"><span class="t-meta">Principles</span>${ADM.lang === "es" ? "" : '<button class="hn-btn sm" data-act="ladd" data-list="principles">Add principle</button>'}</div>${listEditor("principles", "pages.approach.principles", D.pages.approach.principles)}
  <h2 class="sh">About</h2>${F("Intro", "pages.about.intro", {area:true, rows:5})}${F("Quote / belief (format: “Statement — Highlight. Rest of text.”)", "pages.about.quote", {area:true, rows:4})}
  <div class="row-h"><span class="t-meta">Experience</span>${ADM.lang === "es" ? "" : '<button class="hn-btn sm" data-act="ladd" data-list="experience">Add block</button>'}</div>${listEditor("experience", "pages.about.experience", D.pages.about.experience)}
  ${F("Education (one per line)", "pages.about.education")}${F("Certifications (one per line)", "pages.about.certifications")}${F("Disciplines & frameworks (one per line)", "pages.about.disciplines")}${F("Teaching", "pages.about.teaching", {area:true, rows:3})}
  <h2 class="sh">Thinking</h2>${F("Lead", "pages.thinking.lead", {area:true, rows:3})}${F("Substack blurb", "pages.thinking.substack", {area:true, rows:4})}${F("Medium / IxDF blurb", "pages.thinking.medium", {area:true, rows:2})}
  ${F("Publications (one per line, HTML allowed — titles of papers usually stay in their original language)", "pages.thinking.publications", {rows:8})}`;
}
/* ---------------------------------------------------------------- translations (UI texts, tags, client names, fixed component texts) */
const EN_WORDS = /\b(of|the|and|ministry|museum|bank|authority|chamber|foundation|university|center|centre|city|school|council|institute|commerce)\b/i;
function textNodes(root, skip){
  const out = [], w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n;
  while ((n = w.nextNode())){ if (skip && n.parentElement && n.parentElement.closest(skip)) continue; const t = n.nodeValue.replace(/\s+/g, " ").trim(); if (t) out.push(t); }
  return out;
}
function patternOnly(t){ const keep = I18N_DICT; I18N_DICT = {}; let r = false; try { r = trText(t) !== t; } finally { I18N_DICT = keep; } return r; }
async function scanUntranslated(){
  const D = ADM.data, dict = D.i18n.es, prevLang = LANG;
  if (prevLang !== "en") setLang("en");                  // render everything in English to collect the source texts
  setData(D);
  // 1. texts that are CONTENT (translated in Cases / Site texts, not here)
  const content = new Set(), frag = document.createElement("div");
  (function walk(o, key){
    if (key === "es" || key === "i18n") return;
    if (typeof o === "string"){ content.add(o.replace(/\s+/g, " ").trim()); frag.innerHTML = o; textNodes(frag).forEach(t => content.add(t)); }
    else if (Array.isArray(o)) o.forEach(x => walk(x));
    else if (o && typeof o === "object") Object.keys(o).forEach(k => walk(o[k], k));
  })({config: D.config, pages: D.pages, projects: D.projects.map(p => ({title: p.title, sub: p.sub, excerpt: p.excerpt, html: p.html}))});
  // 2. every text the site can show: all pages rendered + header/footer + component texts
  const box = document.createElement("div"), keepTitle = document.title;
  box.innerHTML = [home(), work(), approach(), about(), thinking(), notFound()].concat(P.map(p => project(p.slug))).join("");
  document.title = keepTitle;
  const found = textNodes(box, ".prose,[data-phrase],#posts,#home-posts,.mq,.tex,.num")
    .concat(textNodes(document.querySelector(".hdr"), ".lang"), textNodes(document.querySelector(".ftr")))
    .concat(window.HN_UI_STRINGS || []);
  // tags are always translatable; client names only when they look English
  D.projects.forEach(p => { ["industry", "type", "role", "country"].forEach(k => (p[k] || []).forEach(v => found.push(v))); (p.client || []).forEach(c => { if (EN_WORDS.test(c)) found.push(c); }); });
  if (prevLang !== "en") setLang(prevLang); else setData(D);
  let added = 0;
  const blob = [...content].join("\n");
  const clients = new Set(D.projects.flatMap(p => p.client || [])), countries = new Set(D.projects.flatMap(p => p.country || []));
  const tags = new Set(D.projects.flatMap(p => [].concat(p.industry || [], p.type || [], p.role || [], p.client || [], p.country || [])));
  const consider = t => {
    t = String(t).replace(/\s+/g, " ").trim();
    if (t.length < 2 || !/[A-Za-z]/.test(t) || /^[\d\s.,:;/+—–\-·|()#%]+$/.test(t)) return;
    if (t in dict) return;                                             // already has an entry
    const num = t.match(/^\d+ — (.+)$/); if (num) return consider(num[1]); // "04 — Practice" → "Practice"
    if (patternOnly(t) || /^Signal — \d/.test(t)) return;               // counters handled automatically
    if (t.includes(" · ")) { t.split(" · ").forEach(consider); return; }
    if (t.includes(", ") && t.split(", ").every(x => tags.has(x))) { t.split(", ").forEach(consider); return; }
    if (content.has(t) || (t.length >= 12 && blob.includes(t))) return;  // content: translated in Cases / Site texts
    if (countries.has(t) || (clients.has(t) && !EN_WORDS.test(t))) return;
    if (/[áéíóúñ¿¡]/i.test(t) || /^https?:|@|\.(com|org|co)\b/.test(t)) return;
    dict[t] = ""; added++;
  };
  found.forEach(consider);
  ADM.i18nMissing = true; render();
  if (added){ markDirty(); toast(`Found ${added} texts without Spanish. Translate them below and press “Save to Sheets”.`); }
  else toast("Every interface text already has an entry");
}
const i18nRowsHTML = () => {
  const dict = ADM.data.i18n.es, qy = (ADM.i18nFilter || "").toLowerCase();
  const keys = Object.keys(dict).filter(k => (!ADM.i18nMissing || !dict[k]) && (!qy || k.toLowerCase().includes(qy) || String(dict[k] || "").toLowerCase().includes(qy)));
  keys.sort((x, y) => (dict[x] ? 1 : 0) - (dict[y] ? 1 : 0));   // missing first
  return keys.length ? keys.map(k => `<div class="i18n-r${dict[k] ? "" : " miss"}"><div class="i18n-en">${et(k)}</div><textarea rows="${Math.min(6, Math.ceil(k.length / 60))}" data-i18n-k="${ea(k)}" placeholder="Spanish…">${et(dict[k] || "")}</textarea><button type="button" class="ib" data-act="i18n-del" data-k="${ea(k)}" title="Delete">×</button></div>`).join("")
    : `<p class="muted">${ADM.i18nMissing ? "Nothing missing. Every interface text has its Spanish version." : "No matches."}</p>`;
};
function viewI18n(){
  const dict = ADM.data.i18n.es, keys = Object.keys(dict), missing = keys.filter(k => !dict[k]).length;
  return `<div class="row-h"><div><h1>Translations</h1><p class="muted" style="margin:0">${keys.length} interface texts · <b id="i18n-miss">${missing}</b> without Spanish.<br>Menus, buttons, headings, tags, client names and the fixed texts of the components. Case and page content is translated in <b>Cases</b> and <b>Site texts</b> with the ES switch.</p></div>
    <div class="btns" style="margin:0"><button class="hn-btn sm accent" data-act="i18n-scan">Scan site for untranslated text</button><button class="hn-btn sm outline" data-act="i18n-add">Add text</button></div></div>
    <div class="i18n-bar"><input data-i18n-q placeholder="Search English or Spanish…" value="${ea(ADM.i18nFilter || "")}"><label class="chk"><input type="checkbox" data-i18n-missing ${ADM.i18nMissing ? "checked" : ""}> Only missing</label></div>
    <div class="i18n-h"><span>English (as it appears on the site)</span><span>Español</span></div>
    <div class="i18n-t" id="i18n-t">${i18nRowsHTML()}</div>`;
}
function render(){
  const root = q("#adm-body"); if (!root) return;
  ED.el = null;   // the old editor loses focus while it is replaced: it must not be saved as the new language
  q("#adm").classList.toggle("open", ADM.open);
  qa(".adm-lang button").forEach(b => b.classList.toggle("on", b.dataset.alang === ADM.lang));
  qa(".adm-tabs button").forEach(b => b.classList.toggle("on", b.dataset.tab === ADM.tab && ADM.editing == null));
  if (ADM.tab === "site"){ root.innerHTML = viewSite(); }
  else if (ADM.tab === "i18n"){ root.innerHTML = viewI18n(); }
  else if (ADM.editing != null){
    root.innerHTML = viewEditor();
    ED.el = q("#adm-ed"); ED.project = ADM.data.projects[ADM.editing]; ED.range = null;
    ED.touched = false; loadIntoEditor(ADM.lang === "es" ? ((ED.project.es && ED.project.es.html) || ED.project.html) : ED.project.html); bindEditor(); autosize();
    ED.imgs = imageList(edHTML()); ED.alt2 = {};
  } else { root.innerHTML = viewCases(); ED.el = null; ED.project = null; }
  q("#adm").scrollTop = 0; barH();
}
const barH = () => { const b = q(".adm-bar"); if (b) q("#adm").style.setProperty("--bar-h", b.offsetHeight + "px"); };
window.addEventListener("resize", () => { if (ADM.open) barH(); });
const autosize = () => qa(".ed-title,.ed-sub").forEach(t => { t.style.height = "auto"; t.style.height = t.scrollHeight + "px"; });

/* ---------------------------------------------------------------- shell */
function buildShell(){
  document.body.insertAdjacentHTML("beforeend", `
  <div class="adm" id="adm" role="dialog" aria-label="Admin">
    <div class="adm-bar s-matter">
      <span class="brand-a">Hipernova <span class="hl">/ Admin</span></span>
      <div class="adm-tabs"><button data-tab="cases">Cases</button><button data-tab="site">Site texts</button><button data-tab="i18n">Translations</button></div>
      <div class="lang adm-lang" role="group" aria-label="Editing language" title="Language you are editing"><button data-alang="en">EN</button><button data-alang="es">ES</button></div>
      <span class="adm-sp"></span>
      <span class="adm-status" id="adm-status">All changes saved</span>
      <button class="hn-btn sm outline" data-act="preview">Preview site</button>
      <button class="hn-btn sm accent" data-act="save" id="adm-save">Save to Sheets</button>
      <button class="hn-btn sm outline" data-act="logout">Log out</button>
    </div>
    <div class="adm-warn" id="adm-warn" hidden><b>⚠ Database out of date.</b> <span></span> <u>Fix: Apps Script → paste the latest Code.gs → Deploy → Manage deployments → ✎ → New version.</u></div>
    ${DEMO ? `<div class="adm-demo">Demo mode — no Google Sheet connected. Changes are saved in this browser only. Set API_URL in HN_CONFIG to connect the Sheet.</div>` : ""}
    <div class="adm-body" id="adm-body"></div>
  </div>
  <button class="adm-pill" id="adm-pill">Admin</button>`);
}
function showPill(){ q("#adm-pill").classList.add("show"); }
async function enterAdmin(){
  if (!ADM.data){
    try { ADM.data = await loadAdminData(); }
    catch(e){ if (e.auth){ ADM.token = null; SS.del("hn_tok"); q("#adm-pill").classList.remove("show"); toast("Session expired — click the logo 5 times", true); } else toast("Could not load: " + e.message, true); return; }
  }
  ADM.open = true; document.body.style.overflow = "hidden"; window.ADMIN_ON = true; syncSite(); showPill(); render(); markDirty(ADM.dirty);
  checkApi();
}
async function checkApi(){
  if (DEMO) return;
  let msg = "";
  try {
    const r = await fetch(CFG.API_URL + (CFG.API_URL.includes("?") ? "&" : "?") + "action=ping&_=" + Date.now()), j = await r.json();
    if (!j.version) msg = "Your Google Apps Script is an old version (no version number). Spanish, articles and client order will NOT be saved to the Sheet.";
    else if (j.version < API_REQUIRED) msg = `Your Google Apps Script is out of date (${j.version}, needs ${API_REQUIRED}). Some data will not be saved to the Sheet.`;
  } catch(e){ msg = "Cannot reach your Google Apps Script. Changes will not be saved."; }
    ADM.apiWarn = msg; const el = q("#adm-warn"); if (el){ el.hidden = !msg; el.querySelector("span").textContent = msg; }
}
/* after saving, read the Sheet back and make sure it really kept the important fields */
async function verifySave(out){
  const r = await api({action:"readAdmin", token:ADM.token}); if (r.error || !r.data) return ["could not read back"];
  const back = r.data, issues = [], n = (d, f) => d.projects.filter(f).length;
  if (back.projects.length !== out.projects.length) issues.push("cases (" + back.projects.length + " of " + out.projects.length + ")");
  if (n(out, p => p.cover) !== n(back, p => p.cover)) issues.push("cover photos");
  const hasEs = d => d.projects.some(p => p.es && (p.es.title || p.es.html));
  if (hasEs(out) && !hasEs(back)) issues.push("Spanish version");
  if ((out.config.clients || []).length && !(back.config.clients || []).length) issues.push("client order");
  return issues;
}
function closeAdmin(){ commitBody(); ADM.open = false; document.body.style.overflow = ""; q("#adm").classList.remove("open"); syncSite(); route(); }
async function persist(){
  if (ADM.busy) return; commitBody();
  const D = ADM.data;
  for (const p of D.projects){
    if (!p.title.trim()) return toast(`A case has no title (#${D.projects.indexOf(p) + 1})`, true);
    if (p.html.length > 49000) return toast(`“${p.title}” is too long for one Sheets cell (${p.html.length} chars, max 49 000)`, true);
    if (!p.excerpt.trim()){ const m = p.html.match(/<p>([\s\S]*?)<\/p>/); if (m){ const t = m[1].replace(/<[^>]+>/g, "").replace(/&amp;/g,"&").replace(/&lt;/g,"<").replace(/&gt;/g,">").trim(); p.excerpt = t.length > 200 ? t.slice(0, 200).trimEnd() + "…" : t; } }
  }
  D.config.date = stamp();
  const out = JSON.parse(JSON.stringify(D, strip));
  const btn = q("#adm-save"); ADM.busy = true; btn.disabled = true; btn.textContent = "Saving…";
  try {
    if (DEMO){ LS.set("hn_demo_data", JSON.stringify(out)); }
    else {
      const r = await api({action:"save", token:ADM.token, data:out});
      if (r.error){ const e = new Error(r.error); e.auth = r.error === "unauthorized"; throw e; }
      LS.set("hn_cache", JSON.stringify({...out, projects:out.projects.filter(p => p.status !== "draft")}));
    }
    markDirty(false);
    if (DEMO) toast("Saved in this browser (demo)");
    else {
      const bad = await verifySave(out).catch(e => ["could not verify (" + e.message + ")"]);
      if (bad.length){ toast("Saved, but the Sheet did NOT keep: " + bad.join(", ") + ". Update Code.gs (see the banner).", true); checkApi(); }
      else toast("Saved to Google Sheets ✓ " + new Date().toLocaleTimeString([], {hour:"2-digit", minute:"2-digit"}));
    }
  } catch(e){
    if (e.auth){ ADM.token = null; SS.del("hn_tok"); toast("Session expired — log in again (your edits are still here)", true); closeAdmin(); }
    else toast("Save failed: " + e.message, true);
  } finally { ADM.busy = false; btn.disabled = false; btn.textContent = "Save to Sheets"; }
}
async function logout(){
  if (ADM.dirty && !confirm("You have unsaved changes. Log out anyway?")) return;
  ADM.open = false; ADM.data = null; ADM.token = null; ADM.dirty = false; ADM.editing = null; window.ADMIN_ON = false;
  SS.del("hn_tok"); document.body.style.overflow = ""; q("#adm").classList.remove("open"); q("#adm-pill").classList.remove("show");
  try { const s = LS.get(DEMO ? "hn_demo_data" : "hn_cache"); if (s) setData(JSON.parse(s)); } catch(e){}
  route(); loadPublic();
}

/* actions */
function swap(arr, i, j){ if (j < 0 || j >= arr.length) return; [arr[i], arr[j]] = [arr[j], arr[i]]; }
const blank = list => list === "principles" ? ["New principle", "Describe it in two sentences.", "nucleo"] : ["New block", "Describe it."];
const listRef = l => l === "principles" ? ADM.data.pages.approach.principles : ADM.data.pages.about.experience;
async function onClick(e){
  const t = e.target.closest("[data-act],[data-tab],[data-t],[data-alang]"); if (!t) return;
  if (t.dataset.alang){ commitBody(); ADM.lang = t.dataset.alang; return render(); }
  if (t.dataset.tab){ commitBody(); ADM.tab = t.dataset.tab; ADM.editing = null; return render(); }
  if (t.dataset.t){ e.preventDefault(); q("#adm-plusmenu").classList.remove("open"); return runTool(t.dataset.t); }
  const act = t.dataset.act, i = +t.dataset.i, P = ADM.data.projects;
  switch(act){
    case "save": return persist();
    case "import-seed": return importSeed();
    case "i18n-scan": return scanUntranslated();
    case "i18n-add": {
      const v = await ask({title:"Add text", note:"Write the English exactly as it appears on the site.", ok:"Add", fields:[{name:"en", label:"English"}, {name:"es", label:"Español"}],
        onSubmit: x => { if (!x.en.trim()) throw new Error("Write the English text"); return x; }});
      if (v){ ADM.data.i18n.es[v.en.trim()] = v.es.trim(); markDirty(); render(); }
      return;
    }
    case "i18n-del": if (confirm(`Delete “${t.dataset.k}” from the translations?`)){ delete ADM.data.i18n.es[t.dataset.k]; markDirty(); q("#i18n-t").innerHTML = i18nRowsHTML(); } return;
    case "logout": return logout();
    case "preview": { commitBody(); const p = ADM.editing != null ? P[ADM.editing] : null; ADM.open = false; document.body.style.overflow = ""; q("#adm").classList.remove("open"); syncSite(); location.hash = p ? "#/work/" + p.slug : "#/"; route(); return; }
    case "view": { ADM.open = false; document.body.style.overflow = ""; q("#adm").classList.remove("open"); syncSite(); location.hash = "#/work/" + P[i].slug; route(); return; }
    case "back": commitBody(); ADM.editing = null; return render();
    case "edit": ADM.editing = i; return render();
    case "new": {
      const y = new Date().getFullYear(), p = {slug:"", title:"Untitled case", sub:"", year:y, client:[], industry:[], type:[], role:[], country:[], highlight:false, link:"", texture:TEXTURES[Math.floor(Math.random() * TEXTURES.length)], cover:"", excerpt:"", html:"<p><br></p>", status:"draft", _auto:true};
      p.slug = uniqueSlug("untitled-case", p); P.unshift(p); ADM.editing = 0; markDirty(); syncSite(); return render();
    }
    case "dup": { const c = clone(P[i]); c.title += " (copy)"; c.status = "draft"; c.slug = uniqueSlug(c.slug + "-copy", c); P.splice(i + 1, 0, c); markDirty(); syncSite(); return render(); }
    case "del": if (confirm(`Delete “${P[i].title}”? This is applied when you save.`)){ P.splice(i, 1); markDirty(); syncSite(); render(); } return;
    case "up": swap(P, i, i - 1); markDirty(); syncSite(); return render();
    case "down": swap(P, i, i + 1); markDirty(); syncSite(); return render();
    case "star": P[i].highlight = !P[i].highlight; markDirty(); syncSite(); return render();
    case "status": P[i].status = P[i].status === "published" ? "draft" : "published"; markDirty(); syncSite(); return render();
    case "cover-clear": { const p = P[ADM.editing]; p.cover = ""; q("#cover-prev").innerHTML = coverHTML(p); q("[data-cover]").value = ""; markDirty(); return; }
    case "chip-del": { const p = P[ADM.editing]; p[t.dataset.k].splice(+t.dataset.i, 1); q("#chips-" + t.dataset.k).innerHTML = chipsHTML(t.dataset.k, p[t.dataset.k]); markDirty(); return; }
    case "lop": { const L = listRef(t.dataset.list), op = t.dataset.op; if (op === "del") L.splice(i, 1); else swap(L, i, op === "up" ? i - 1 : i + 1); markDirty(); return render(); }
    case "ladd": listRef(t.dataset.list).push(blank(t.dataset.list)); markDirty(); return render();
  }
}
function onInput(e){
  const el = e.target;
  if (el.dataset.i18nK !== undefined){
    ADM.data.i18n.es[el.dataset.i18nK] = el.value; el.closest(".i18n-r").classList.toggle("miss", !el.value.trim());
    const m = q("#i18n-miss"); if (m) m.textContent = Object.values(ADM.data.i18n.es).filter(v => !v).length;
    return markDirty();
  }
  if (el.dataset.i18nQ !== undefined){ ADM.i18nFilter = el.value; q("#i18n-t").innerHTML = i18nRowsHTML(); return; }
  if (el.dataset.i18nMissing !== undefined){ ADM.i18nMissing = el.checked; q("#i18n-t").innerHTML = i18nRowsHTML(); return; }
  if (el.dataset.bind){
    let v = el.value; if (el.dataset.kind === "lines") v = v.split("\n").map(s => s.trim()).filter(Boolean);
    setPath(ADM.data, el.dataset.bind, v); return markDirty();
  }
  if (el.dataset.f && ADM.editing != null){
    const p = ADM.data.projects[ADM.editing], f = el.dataset.f;
    let v = el.type === "checkbox" ? el.checked : el.value;
    if (f === "year") v = v === "" ? null : +v;
    if (ADM.lang === "es" && (f === "title" || f === "sub" || f === "excerpt")){ p.es = p.es || {}; p.es[f] = v; if (el.classList.contains("ed-title") || el.classList.contains("ed-sub")) autosize(); return markDirty(); }
    p[f] = v;
    if (f === "title" && p._auto){ p.slug = uniqueSlug(v || "case", p); const s = q('[data-f="slug"]'); if (s) s.value = p.slug; }
    if (f === "slug"){ p._auto = false; }
    if (el.classList.contains("ed-title") || el.classList.contains("ed-sub")) autosize();
    markDirty();
  }
}
function onChange(e){
  const el = e.target;
  if (el.dataset.cover !== undefined && ADM.editing != null){
    const p = ADM.data.projects[ADM.editing], v = el.value.trim();
    try { p.cover = v ? imageUrl(v) : ""; el.value = p.cover; } catch(x){ toast(x.message, true); return; }
    q("#cover-prev").innerHTML = coverHTML(p); markDirty(); return;
  }
  if (el.dataset.f === "slug"){ const p = ADM.data.projects[ADM.editing]; p.slug = uniqueSlug(el.value || p.title, p); el.value = p.slug; }
}
function onKey(e){
  const el = e.target;
  if (el.dataset && el.dataset.chipIn && (e.key === "Enter" || e.key === ",")){
    e.preventDefault(); const k = el.dataset.chipIn, v = el.value.trim().replace(/,$/, ""); if (!v) return;
    const p = ADM.data.projects[ADM.editing]; if (!p[k].includes(v)) p[k].push(v);
    q("#chips-" + k).innerHTML = chipsHTML(k, p[k]); q(`[data-chip-in="${k}"]`).focus(); markDirty();
  }
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s" && ADM.open){ e.preventDefault(); persist(); }
  if (e.key === "Enter" && el.classList && (el.classList.contains("ed-title") || el.classList.contains("ed-sub"))){ e.preventDefault(); if (ED.el) ED.el.focus(); }
}

/* ---------------------------------------------------------------- hidden entrance: click the logo 5×  */
function bindEntrance(){
  const brand = q(".brand"); let n = 0, tm;
  brand.addEventListener("click", () => {
    n++; clearTimeout(tm); tm = setTimeout(() => n = 0, 2500);
    if (n >= CFG.CLICKS){ n = 0; openLogin(); }
  });
}
async function openLogin(){
  if (ADM.token){ return enterAdmin(); }
  const ok = await ask({title:"Admin access", ok:"Enter", fields:[{name:"pw", label:"Password", type:"password"}],
    note: DEMO ? "Demo mode: the password is <b>" + et(CFG.DEMO_PASSWORD) + "</b>. In production it is checked by your Google Apps Script." : "",
    onSubmit: async v => { try { await login(v.pw); return true; } catch(e){ throw new Error(e.message === "Failed to fetch" ? "Cannot reach the Apps Script URL" : e.message); } }});
  if (ok) enterAdmin();
}

/* ---------------------------------------------------------------- boot */
buildShell();
const adm = q("#adm");
adm.addEventListener("click", onClick); adm.addEventListener("input", onInput); adm.addEventListener("change", onChange); adm.addEventListener("keydown", onKey);
adm.addEventListener("mousedown", e => { if (e.target.closest("#adm-tools button,#adm-bub button,#adm-plusmenu button")) e.preventDefault(); });
q("#adm-pill").addEventListener("click", enterAdmin);
document.addEventListener("click", e => {
  const pl = e.target.closest("#adm-plus");
  if (pl){ saveRange(); const m = q("#adm-plusmenu"), r = pl.getBoundingClientRect(); m.style.left = (r.right + 8) + "px"; m.style.top = r.top + "px"; m.classList.toggle("open"); }
  else if (!e.target.closest("#adm-plusmenu")) { const m = q("#adm-plusmenu"); if (m) m.classList.remove("open"); }
});
document.addEventListener("keydown", e => { if (e.key === "Escape" && ADM.open && !q(".mdl-bg")) { const m = q("#adm-plusmenu"); if (m && m.classList.contains("open")) m.classList.remove("open"); } });
window.addEventListener("beforeunload", e => { if (ADM.dirty){ e.preventDefault(); e.returnValue = ""; } });
/* broken public images disappear (same behaviour as the original site) */
document.addEventListener("error", e => { const t = e.target; if (t && t.tagName === "IMG" && t.closest("#app .prose .c-img")) t.closest("figure").remove(); }, true);
bindEntrance();
if (ADM.token) showPill();
loadPublic();
window.HN_ADMIN = {open:openLogin};
})();
