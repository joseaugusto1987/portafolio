/* =====================================================================
   HIPERNOVA — Work: the project field
   Every published project is a body around a sphere: angle = typology, distance = year,
   size = how many typologies and sectors it touches. The same bodies regroup by
   transformation, sector or both; "List" shows the classic index with its filters.
   · Projects, years, clients, `type` and `industry` come from the Sheet (global P).
     Each project shows once, in its first type and its first industry.
   · `secondary` in field_content.json is a second typology: it only makes the body bigger, it is never shown.
   · Typology texts and the short challenge / "what it makes possible" lines live in
     src/field_content.json (by slug, EN + ES). A project without them still shows, with its subtitle.
   route() calls initField() after each render. Uses globals: P, LANG.
   ===================================================================== */
(function(){
"use strict";
const TXT = /*FIELD_CONTENT*/;
const UI = {
  en: {by: "View by", lens: {all: "All", type: "Transformation", sector: "Sector", cross: "Both", list: "List"}, pause: "Pause motion", play: "Play motion", hint: "Tap a typology to see the questions it helps answer, or a project to see what it makes possible.", drag: " Drag to rotate.",
    tagHint: ": what it is and which questions it answers", count: n => n === 1 ? "1 project" : `${n} projects`, clear: "Clear filters", questions: "Questions it helps answer", challenge: "The challenge", enables: "What it makes possible", none: "No project matches both filters. Remove one to see the field again.",
    close: "Close", see: "See what each one makes possible", and: " and ", transf: "The transformation it enables", same: "The same transformation in another sector", read: "Read the full case", other: "Other"},
  es: {by: "Ver por", lens: {all: "Todos", type: "Transformación", sector: "Sector", cross: "Los dos", list: "Lista"}, pause: "Pausar movimiento", play: "Activar movimiento", hint: "Toca una tipología para ver qué preguntas ayuda a resolver, o un proyecto para ver qué hace posible.", drag: " Arrastra para girar.",
    tagHint: ": qué es y qué preguntas resuelve", count: n => n === 1 ? "1 proyecto" : `${n} proyectos`, clear: "Quitar filtros", questions: "Preguntas que ayuda a resolver", challenge: "El reto", enables: "Lo que hace posible", none: "Ningún proyecto cumple los dos filtros a la vez. Quita uno para volver a ver el campo.",
    close: "Cerrar", see: "Ver qué hace posible cada uno", and: " y ", transf: "Transformación que habilita", same: "La misma transformación en otro sector", read: "Leer el caso completo", other: "Otros"}
};
const TYPE_KEYS = {"Activate Capabilities": "A", "Build Worlds": "C", "Transform Value": "T", "Imagine Possibilities": "I", "Reveal the Invisible": "R"};
const SECTORS = {   // the Sheet's industries, grouped so that the field stays readable
  E: {en: "Energy", es: "Energía", from: ["Energy", "Energy & Construction"]},
  C: {en: "Culture & museums", es: "Cultura y museos", from: ["Culture & Museums"]},
  P: {en: "Government", es: "Gobierno", from: ["Government / Public"]},
  O: {en: "Foundations & NGOs", es: "Fundaciones y ONG", from: ["Third Sector / NGOs"]},
  K: {en: "Education & science", es: "Educación y ciencia", from: ["Education", "Science - Research"]},
  M: {en: "Consumer & retail", es: "Consumo y retail", from: ["Retail", "CPG"]},
  F: {en: "Financial services", es: "Servicios financieros", from: ["Financial Services"]},
  V: {en: "Mobility", es: "Movilidad", from: ["Mobility"]}
};
const sectorKey = v => Object.keys(SECTORS).find(k => SECTORS[k].from.includes(v));
const codes = (l, f) => { const c = [...new Set((l || []).map(f).filter(Boolean))]; return c.length ? c : ["X"]; };   // X = not classified yet
const fieldData = () => {
  const y0 = Math.min(...P.map(p => +p.year || 9999));
  return P.map((p, n) => {
    const c = (TXT.cases[p.slug] || {})[LANG] || {};
    return {n, slug: p.slug, name: c.name || p.title, full: p.title, d: p.sub || "", t: codes(p.type, v => TYPE_KEYS[v])[0], t2: (TXT.cases[p.slug] || {}).secondary ? 1 : 0, s: codes(p.industry, sectorKey), b: c.challenge || "", a: c.enables || "", x: c.fact || "", c: (p.client || []).join(", "), y: +p.year || y0};
  });
};
const VIEW = {lens: "all"};   // remembered while the visitor moves between Work and a case
let live = null;
/* Home › "Universes of impact": a story in five chapters, one card per typology (question, answer, tags) and a bridge to the next; each card opens its panel in Work. */
const universeSlug = t => t.toLowerCase().replace(/\s+/g, "-");
const universeInUrl = () => { const m = location.hash.match(/^#\/universe\/([\w-]+)/), t = m && TXT.types.find(t => universeSlug(t.type) === m[1]); return t ? TYPE_KEYS[t.type] : null; };
function universesHome(){
  const box = document.querySelector("#uni"); if (!box) return;
  const e = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;"), U = UI[LANG] || UI.en, all = fieldData();
  box.innerHTML = [...TXT.types].sort((a, b) => a.chapter - b.chapter).map(t => {
    const v = t[LANG] || t.en, n = all.filter(p => p.t === TYPE_KEYS[t.type]).length;
    return `<li><a href="#/universe/${universeSlug(t.type)}"><span class="uni-n"><b>${t.chapter}</b>${e(v.name)}</span><div><h3>${e(v.challenge).split(/(?<=[.?]) /).map(q => `<span>${q}</span>`).join(" ")}</h3><p>${e(v.brief)}</p></div><div class="uni-r"><span class="uni-t">${v.tags.map(g => `<span class="hn-tag">${e(g)}</span>`).join("")}</span><span class="uni-c">${U.count(n)} →</span></div></a><p class="uni-b">${e(v.bridge)}</p></li>`;
  }).join("");
}
/* Home › Selected work: what a client would look for first. The Sheet's "highlight" column decides which cases appear; while it still
   holds the first selection (HL_OLD), this list is used instead. In both cases SELECTED sets the order. */
const SELECTED = ["creating-the-strategic-priorities-of-coca-cola-en-tu-hogar", "claustro-san-ignacio", "shell-vax-ai-construction-value-propositions", "shopper-compass-mazda", "faro-ct-i", "creating-a-nationwide-network-of-branches-for-the-museum-of-natural-and", "tangible-futures", "future-seeds"];
const HL_OLD = "claustro-san-ignacio creating-a-national-strategy-for-stem-education-in-colombia creating-a-nationwide-network-of-branches-for-the-museum-of-natural-and creating-the-strategic-priorities-of-coca-cola-en-tu-hogar faro-ct-i shell-vax-ai-construction-value-propositions tangible-futures";
/* Mazda's cover is a text slide, unreadable this small: here it shows the floor plan from the same case, zoomed in. */
const SEL_IMG = {"shopper-compass-mazda": ["https://lh3.googleusercontent.com/d/17JV_92l--CXsOon3VGfVmj8cBPIanTQk=w1600", "transform:scale(1.75);transform-origin:4% 68%"]};
/* Client names the Sheet's Translations tab does not cover yet. */
const CLIENT_ES = {"Ministry of Culture": "Ministerio de Cultura", "The Bogotá Chamber of Commerce (CCB)": "Cámara de Comercio de Bogotá"};
function selectedHome(){
  const box = document.querySelector("#sel"); if (!box) return;
  const e = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;"), all = fieldData();
  let l = P.filter(p => p.highlight).map(p => p.slug);
  if ([...l].sort().join(" ") === HL_OLD) l = SELECTED.filter(s => all.some(p => p.slug === s));
  const at = s => SELECTED.includes(s) ? SELECTED.indexOf(s) : SELECTED.length;
  box.innerHTML = l.sort((a, b) => at(a) - at(b)).map(s => {
    const p = all.find(p => p.slug === s), [cover, css] = SEL_IMG[s] || [P[p.n].cover, ""];
    return `<li><a href="#/work/${s}"><span class="sel-i">${cover ? `<img src="${e(cover)}" style="${css}" alt="" loading="lazy" referrerpolicy="no-referrer">` : ""}</span><h3>${e(p.b || p.full)}</h3><div>${p.a || p.d ? `<p>${e(p.a || p.d)}</p>` : ""}${p.x ? `<p class="sel-x">${e(p.x)}</p>` : ""}<small>${e(p.name)} →</small><small>${e([(P[p.n].client || []).map(c => L2(c, CLIENT_ES[c] || c)).filter(c => c.toLowerCase() !== p.name.toLowerCase()).join(", "), p.y].filter(Boolean).join(" · "))}</small></div></a></li>`;
  }).join("");
}
/* Approach › 05: one real challenge per universe, in the order of the story; each one opens its case. */
const CHALLENGES = ["the-future-of-gas-stations-in-the-context-of-energy-transition", "redefining-core-capabilities", "transforming-ccbs-digital-ecosystem", "el-nino-and-la-nina-overlapped-stories", "claustro-san-ignacio"];
function challengesApproach(){
  const box = document.querySelector("#chal"); if (!box) return;
  const e = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;"), all = fieldData();
  box.innerHTML = CHALLENGES.map(s => all.find(p => p.slug === s)).filter(p => p && p.b).map(p => {
    const t = TXT.types.find(t => TYPE_KEYS[t.type] === p.t);
    return `<li><a href="#/work/${p.slug}"><h3>${e(p.b)}</h3><div><p>${e(p.a)}</p><small>${e(p.name)} →</small>${t ? `<small>${e((t[LANG] || t.en).name)}</small>` : ""}</div></a></li>`;
  }).join("");
}
window.initField = function(){
  selectedHome();
  universesHome();
  challengesApproach();
  live && live.abort(); live = null;
  if (!document.querySelector("#fx") || !P.length) return;
  live = new AbortController(); mount(live.signal);
};
function mount(signal){
const U=UI[LANG]||UI.en,P=fieldData(),TY={},SE={};
for(const t of TXT.types){const k=TYPE_KEYS[t.type],v=t[LANG]||t.en;TY[k]={n:v.name,k:v.short,d:v.about,q:v.questions}}
if(P.some(p=>p.t==='X'))TY.X={n:U.other,k:U.other,d:'',q:[]};
for(const k in SECTORS)if(P.some(p=>p.s.includes(k)))SE[k]=SECTORS[k][LANG]||SECTORS[k].en;
if(P.some(p=>p.s[0]==='X'))SE.X=U.other;
document.querySelector('#fx-lens').innerHTML=`<span>${U.by}</span>`+Object.entries(U.lens).map(([k,l])=>`<button data-l="${k}">${l}</button>`).join('');
document.querySelector('#fx-lens').setAttribute('aria-label',U.by);
document.querySelector('#fx-pau').textContent=U.pause;
const $=s=>document.querySelector(s),esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const stage=$('#fx-stage'),dlg=$('#fx-dlg'),S={lens:VIEW.lens,t:null,s:null};
const hit=p=>(!S.t||p.t===S.t)&&(!S.s||p.s[0]===S.s);


// Cada proyecto tiene un solo nodo.
const GK=Object.keys(TY);   // typologies present, in reading order
const nodes=[];
for(const p of P){
  const el=document.createElement('button');
  el.className='nd';
  el.innerHTML=`<span class="dot"></span><b>${esc(p.name)}</b>`;
  el.setAttribute('aria-label',p.name);
  el.onclick=()=>{if(!sky.dragged())open(p)};
  stage.append(el);nodes.push({p,el});
}
let heads=[];
const head=(html,x,y,w,cls,fn,on)=>{const h=document.createElement(fn?'button':'div');h.className='hd '+cls;h.innerHTML=html;h.box=[x,y,w];h.style.cssText=`transform:translate(${x}px,${y}px);width:${w}px;opacity:0`;if(fn){h.onclick=fn;h.setAttribute('aria-pressed',!!on)}stage.append(h);heads.push(h);setTimeout(()=>h.style.opacity=1,30)};
const put=(n,x,y,w)=>{n.x=x;n.y=y;n.el.style.transform=`translate(${x}px,${y}px)`;n.el.style.width=w+'px';n.el.classList.toggle('flip',x>stage.clientWidth*.5)};
const sortN=a=>a.sort((a,b)=>b.p.y-a.p.y);

// ---------- supernova: una esfera y 48 cuerpos; ángulo = tipología, distancia = tiempo ----------
const Y0=Math.min(...P.map(p=>p.y)),Y1=Math.max(Y0+1,...P.map(p=>p.y));
const still=matchMedia('(prefers-reduced-motion:reduce)').matches;
const sky=(()=>{
const S0={glow:.65,size:.75,sun:.55,move:1,dust:.5,grain:.75};
const TAU=Math.PI*2,mix=(a,b,t)=>a.map((v,i)=>Math.round(v+(b[i]-v)*t)),rgb=(c,a=1)=>`rgba(${c},${a})`;
const Y=[254,223,45],M=[217,213,204],K=[34,34,34];
const sprite=(n,f)=>{const c=document.createElement('canvas');c.width=c.height=n;f(c.getContext('2d'),n/2);return c};
const ball=c=>sprite(160,(x,h)=>{const q=x.createRadialGradient(h*.5,h,h*.05,h*.85,h,h*1.12);q.addColorStop(0,rgb(mix(c,[255,255,255],.75)));q.addColorStop(.35,rgb(c));q.addColorStop(.75,rgb(mix(c,K,.45)));q.addColorStop(1,rgb(mix(c,K,.78)));x.fillStyle=q;x.beginPath();x.arc(h,h,h-1,0,TAU);x.fill()});
const halo=c=>sprite(256,(x,h)=>{const q=x.createRadialGradient(h,h,0,h,h,h);[[0,.85],[.12,.5],[.28,.22],[.5,.08],[.75,.02],[1,0]].forEach(([p,a])=>q.addColorStop(p,rgb(c,a)));x.fillStyle=q;x.fillRect(0,0,h*2,h*2)});
const tones=[0,.33,.66,1].map(t=>{const c=mix(M,Y,t);return{b:ball(c),h:halo(c)}});
const sunB=sprite(400,(x,h)=>{const q=x.createRadialGradient(h*.8,h*.72,h*.05,h,h,h);q.addColorStop(0,'#FFF9E0');q.addColorStop(.35,'#FFEB80');q.addColorStop(.72,rgb(Y));q.addColorStop(.94,'#EBCB1E');q.addColorStop(1,'#D9B40F');x.fillStyle=q;x.beginPath();x.arc(h,h,h-1,0,TAU);x.fill()});

// ---------- grano: la luz de cada esfera se reduce a cuatro tonos con dither de Bayer y ruido ----------
const BY=(()=>{let m=[[0]];while(m.length<8){const n=m.length;m=Array.from({length:n*2},(_,y)=>Array.from({length:n*2},(_,x)=>4*m[y%n][x%n]+[[0,2],[3,1]][y/n|0][x/n|0]))}return m.map(r=>r.map(v=>(v+.5)/64-.5))})();
const NZ=Array.from({length:4096},()=>Math.random()-.5);
const speck=(cv2,n,lum,pal)=>{const x=cv2.getContext('2d'),im=x.createImageData(n,n),h=n/2;for(let j=0;j<n;j++)for(let i=0;i<n;i++){const u=(i+.5-h)/h,v=(j+.5-h)/h,q=u*u+v*v;if(q>1)continue;const w=Math.sqrt(1-q),l=lum(u,v,w)*3+BY[j&7][i&7]*1.05+NZ[(j*67+i*13+n*31)&4095]*.45,c=pal[Math.max(0,Math.min(3,Math.round(l)))],o=(j*n+i)*4;im.data[o]=c[0];im.data[o+1]=c[1];im.data[o+2]=c[2];im.data[o+3]=255}x.putImageData(im,0,0);return cv2};
const pals=[0,.33,.66,1].map(t=>{const c=mix(M,Y,t);return[mix(c,K,.86),mix(c,K,.5),c,mix(c,[255,255,255],.8)]}),memo=new Map();
// esfera pequeña: se guarda una por tamaño, tono y dirección de la luz
const grainy=(r,tn,ang)=>{const n=Math.max(7,Math.round(r*2/1.5)),a=((Math.round(ang/TAU*24)%24)+24)%24,k=n*1000+tn*100+a;let c=memo.get(k);if(!c){c=document.createElement('canvas');c.width=c.height=n;const lx=Math.cos(a/24*TAU)*.8,ly=Math.sin(a/24*TAU)*.8;speck(c,n,(u,v,w)=>.1+.82*Math.max(0,u*lx+v*ly+w*.6),pals[tn]);memo.set(k,c)}return c};
// esfera central: su superficie hierve despacio
const sunC=document.createElement('canvas'),sunP=[[205,165,0],[238,202,30],Y,[255,249,224]];let sunT=-9;
const sunGrain=(r,T)=>{const n=Math.max(20,Math.round(r*2/2));if(Math.abs(T-sunT)>.16||sunC.width!==n){sunT=T;if(sunC.width!==n)sunC.width=sunC.height=n;speck(sunC,n,(u,v,w)=>{const f=Math.sin(u*5/(w+.6)+T*.35+Math.sin(v*4-T*.22)*1.6)*Math.sin(v*5/(w+.6)-T*.28+Math.sin(u*3+T*.18)*1.8);return .2+.62*Math.max(0,-.28*u-.36*v+.88*w)+.13*f},sunP)}return sunC};


const cv=$('#fx-cv'),g=cv.getContext('2d'),field=$('#fx-field'),TK=['A','C','T','I','R'];
let sd=7;const rnd=()=>(sd=(sd*16807)%2147483647)/2147483647,gs=()=>(rnd()+rnd()+rnd()+rnd()-2);
const rad=y=>.3+.82*(y-Y0)/(Y1-Y0),B=nodes.map(n=>{
  const p=n.p,l=P.filter(q=>q.t===p.t).sort((a,b)=>a.y-b.y),w=Math.min(3,p.t2+p.s.length),k=TK.indexOf(p.t);
  return{n,p,w,k:k<0?p.n%5:k,j:l.indexOf(p),el:n.el,ph:rnd()*TAU,tn:Math.floor((p.y-Y0)/(Y1-Y0)*3.75),v:.75+rnd()*.5,h:gs(),q:gs(),rn:rnd()}});
const D=Array.from({length:1800},()=>({b:B[rnd()*B.length|0],x:gs()*.17,y:gs()*.1,z:gs()*.17,s:rnd()<.12?1.7:rnd()<.5?1.1:.7,a:.2+rnd()*.5}));
const F=Array.from({length:200},()=>({x:rnd(),y:rnd(),s:rnd()<.1?1.5:.8,a:.12+rnd()*.35,p:rnd()*TAU}));
let mode='',T=0,yaw=.35,pit=.62,W=0,H=0,U=1,ox=0,oy=24,fw=0,ch=0,A=0,t0=0,last=0,seen=true,run=!still,req=0,drag=null,moved=false,hov=null,gi=0,ga=.1*TAU-.1;
const tags=TK.map((k,i)=>{const e=document.createElement('button');e.className='tag';e.setAttribute('aria-label',TY[k].n+U.tagHint);e.onclick=()=>{if(!moved)openType(k)};e.onpointerenter=v=>{if(v.pointerType==='mouse')hov=e};e.onpointerleave=e.onblur=()=>{hov=null};e.onfocus=()=>{if(e.matches(':focus-visible'))hov=e};e.innerHTML=TY[k].n.replace(' ','<br>');stage.append(e);return{e,i}});
const yrs=[...new Set([0,1,2,3].map(i=>Math.round(Y0+(Y1-Y0)*i/3)))].map(y=>{const e=document.createElement('div');e.className='tag yr';e.textContent=y;stage.append(e);return{e,y}});
function goal(b){const r=rad(b.p.y)+b.q*.03,a=b.k/5*TAU+((b.j*2.618)%1-.5)*.8+Math.sin(T*.25*b.v+b.ph)*.035-(r-.7)*.35;return[Math.cos(a)*r,b.h*.09+Math.sin(T*.3+b.ph)*.015,Math.sin(a)*r]}
const proj=(x,y,z)=>{const c=Math.cos(yaw),s=Math.sin(yaw),X=x*c-z*s,Z=x*s+z*c,cp=Math.cos(pit),sp=Math.sin(pit),d=-(Z*cp+y*sp),m=1/(1+d*.22);return[W/2+X*U*m,H/2-(y*cp-Z*sp)*U*m,d,m]};
const dims=new Map(),place=(e,x,y)=>{let d=dims.get(e);if(!d||!d[0])dims.set(e,d=[e.offsetWidth,e.offsetHeight]);const X=Math.max(-8,Math.min(W-d[0]+8,x-d[0]/2)),Y=Math.max(-14,Math.min(H-d[1]+24,y-d[1]/2));e.style.transform=`translate(${X}px,${Y}px)`;return[X,Y,...d]};
document.fonts?.ready.then(()=>dims.clear());
const gapA=()=>{const f=i=>Math.sin((i+.5)/5*TAU-.1+yaw);let m=gi;for(let i=0;i<5;i++)if(f(i)>f(m)+.12)m=i;gi=m;let d=((m+.5)/5*TAU-.1-ga)%TAU;if(d>Math.PI)d-=TAU;if(d<-Math.PI)d+=TAU;return ga+=d*.012};
const spot=()=>{for(const b of B){const q=goal(b);b.x=q[0];b.y=q[1];b.z=q[2];b.s=proj(...q);b.n.x=b.s[0]-14;b.n.y=b.s[1]-14}};
// los nombres se turnan: cuatro a la vez, en orden al azar, y nadie repite hasta que pasaron todos
const NR={on:[],q:[],t:0,gap:0};
function names(dt,boxes,ok){
  const cut=(a,c)=>a[0]<c[0]+c[2]&&c[0]<a[0]+a[2]&&a[1]<c[1]+c[3]&&c[1]<a[1]+a[3];
  const box=b=>{b.bw=b.bw||b.el.querySelector('b').offsetWidth;const R=b.r+8;return[b.s[0]>W*.62?b.s[0]-R-b.bw:b.s[0]+R,b.s[1]-10,b.bw,20]};
  const off=b=>{b.el.classList.remove('main');NR.on.splice(NR.on.indexOf(b),1);if(b.life>3.5)NR.q.unshift(b)};
  NR.t+=dt;NR.gap-=dt;
  for(const b of[...NR.on]){b.life-=dt;const o=box(b);if(b.life<=0||!ok(b)||boxes.some(c=>cut(o,c)))off(b);else boxes.push(o)}
  const first=!NR.on.length;
  while(NR.on.length<4&&(first||NR.gap<=0)){
    const inQ=new Set(NR.q),pool=B.filter(ok);if(!pool.some(b=>inQ.has(b)&&!NR.on.includes(b))){const l=pool.filter(b=>!inQ.has(b)&&!NR.on.includes(b));for(let i=l.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[l[i],l[j]]=[l[j],l[i]]}NR.q.push(...l)}
    const free=b=>{const o=box(b);return ok(b)&&!NR.on.includes(b)&&o[0]>4&&o[0]+o[2]<W-4&&!boxes.some(c=>cut(o,c))&&!B.some(c=>c!==b&&cut(o,[c.s[0]-c.r,c.s[1]-c.r,c.r*2,c.r*2]))};
    const c=NR.q.filter(free),b=c.find(b=>!NR.on.some(n=>n.k===b.k))||c[0];if(!b){NR.gap=.4;break}
    NR.q.splice(NR.q.indexOf(b),1);b.life=first?3+NR.on.length*1.4:5.6;b.el.classList.add('main');NR.on.push(b);boxes.push(box(b));NR.gap=1.2;
  }
}
function paint(dt){
  const on=mode==='all',go=on&&(still||performance.now()-t0>950);
  if(!hov){T+=dt*S0.move;if(!drag)yaw+=dt*S0.move*.05}
  A+=((go?1:0)-A)*(dt?Math.min(1,dt*(go?3:9)):1);if(A<.004)A=0;
  g.clearRect(0,0,fw,ch);g.globalCompositeOperation='source-over';
  g.fillStyle='#F2EFE8';for(const f of F){g.globalAlpha=f.a*(.75+.25*Math.sin(T*1.3+f.p));g.fillRect(f.x*fw,f.y*ch,f.s,f.s)}
  stage.classList.toggle('live',go);
  if(!A){g.globalAlpha=1;return}
  if(on)spot();
  g.save();g.translate(ox,oy);
  g.strokeStyle='#F2EFE8';g.lineWidth=1.2;g.setLineDash([3,10]);g.globalAlpha=.34*A;for(const{y}of yrs){g.beginPath();for(let i=0;i<=90;i++){const a=i/90*TAU,q=proj(Math.cos(a)*rad(y),0,Math.sin(a)*rad(y));g.lineTo(q[0],q[1])}g.stroke()}g.setLineDash([]);
  g.globalCompositeOperation='lighter';const c=Math.cos(T*.15),s=Math.sin(T*.15);
  for(let i=0;i<D.length*S0.dust;i++){const d=D[i],q=proj(d.b.x+d.x*c-d.z*s,d.b.y+d.y,d.b.z+d.x*s+d.z*c);g.globalAlpha=d.a*.7*A*(hit(d.b.p)?1:.15);g.fillStyle=d.b.tn>1?'#FEDF2D':'#D9D5CC';g.fillRect(q[0],q[1],d.s*q[3],d.s*q[3])}
  const gl=S0.glow,cx=W/2,cy=H/2,sr=U*.2*S0.sun*(1+.018*Math.sin(T*1.1));
  const sun=()=>{g.globalCompositeOperation='lighter';g.globalAlpha=gl*.95*A;const h=sr*(3+4.5*gl);g.drawImage(tones[3].h,cx-h,cy-h,h*2,h*2);g.globalCompositeOperation='source-over';g.globalAlpha=A;g.drawImage(sunB,cx-sr,cy-sr,sr*2,sr*2);if(S0.grain){g.globalAlpha=A*S0.grain;g.imageSmoothingEnabled=false;g.drawImage(sunGrain(sr,T),cx-sr,cy-sr,sr*2,sr*2);g.imageSmoothingEnabled=true}};
  let done=false;
  for(const b of [...B].sort((a,b)=>b.s[2]-a.s[2])){
    if(!done&&b.s[2]<0){sun();done=true}
    const[x,y,z,m]=b.s,ok=hit(b.p)?1:.16,f=b===hov,r=b.r=Math.max(2.5,Math.max(U*.021,4.6)*(1+S0.size*([0,-.5,.4,1.35][b.w]+b.rn*.3))*m),near=.62+.38*Math.min(1,Math.max(0,(1.2-z)/2.4));
    g.globalCompositeOperation='lighter';g.globalAlpha=Math.min(1,gl*near*(f?1.6:.9)*(1+.12*Math.sin(T*1.4*b.v+b.ph)))*A*ok;const h=r*(2.4+3.6*gl)*(f?1.35:1);g.drawImage(tones[b.tn].h,x-h,y-h,h*2,h*2);
    g.globalCompositeOperation='source-over';g.globalAlpha=A*ok;g.save();g.translate(x,y);g.rotate(Math.atan2(cy-y,cx-x)+Math.PI);g.drawImage(tones[b.tn].b,-r,-r,r*2,r*2);g.restore();
    if(S0.grain){g.globalAlpha=A*ok*S0.grain;g.imageSmoothingEnabled=false;g.drawImage(grainy(r,b.tn,Math.atan2(cy-y,cx-x)),x-r,y-r,r*2,r*2);g.imageSmoothingEnabled=true}
    if(go){b.el.style.transform=`translate(${b.n.x}px,${b.n.y}px)`;b.el.style.setProperty('--r',r+'px');b.el.classList.toggle('flip',x>W*.62)}
  }
  if(!done)sun();g.restore();g.globalAlpha=1;
  if(!go)return;
  stage.classList.toggle('sel',!!S.t);for(const t of tags)t.e.classList.toggle('on',S.t===TK[t.i]);
  const boxes=[];
  for(const t of tags){const a=t.i/5*TAU-.2,q=proj(Math.cos(a)*1.33,0,Math.sin(a)*1.33);boxes.push(place(t.e,q[0],q[1]))}
  const a=gapA();for(const t of yrs){const r=rad(t.y),q=proj(Math.cos(a)*r,0,Math.sin(a)*r);boxes.push(place(t.e,q[0],q[1]))}
  boxes.push([cx-sr,cy-sr,sr*2,sr*2]);
  names(hov?0:dt,W<700?[[-9e3,-9e3,2e4,2e4]]:boxes,b=>hit(b.p));
}
function loop(now){req=0;if(!run||!seen||signal.aborted)return;const dt=Math.min(.05,(now-last)/1000||.016);last=now;paint(dt);req=requestAnimationFrame(loop)}
const kick=()=>{if(!req&&run&&seen){last=performance.now();req=requestAnimationFrame(loop)}else if(!run)paint(0)};
stage.addEventListener('pointerdown',e=>{if(mode==='all'){drag=[e.clientX,e.clientY,yaw,pit];moved=false}});
addEventListener('pointermove',e=>{if(!drag)return;const dx=e.clientX-drag[0],dy=e.clientY-drag[1];if(Math.abs(dx)+Math.abs(dy)>6)moved=true;if(moved){yaw=drag[2]-dx*.006;if(e.pointerType==='mouse')pit=Math.max(.2,Math.min(1.45,drag[3]+dy*.005));kick()}},{signal});
for(const v of['pointerup','pointercancel'])addEventListener(v,()=>{drag=null},{signal});
for(const b of B){b.el.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')hov=b});b.el.addEventListener('pointerleave',()=>{hov=null});b.el.addEventListener('focus',()=>{if(b.el.matches(':focus-visible'))hov=b});b.el.addEventListener('blur',()=>{hov=null})}
const vo=new IntersectionObserver(e=>{seen=e[0].isIntersecting;kick()});vo.observe(field);signal.addEventListener('abort',()=>vo.disconnect());
const pb=$('#fx-pau');pb.onclick=()=>{run=!run;pb.textContent=run?U.pause:U.play;kick()};if(still)pb.textContent=U.play;
return{dragged:()=>moved,free(){hov=drag=null},
  // posiciones de llegada para que los nodos vuelen hasta su órbita
  enter(w,h){W=w;H=h;if(w<700){pit=1.05;U=Math.min(w*.4,h*.37)}else{pit=.62;U=Math.min(w*.38,h*.6)}spot();return B},
  scene(m,w,h){if(m!==mode||w!==W)t0=performance.now();mode=m;W=w;H=h;fw=field.clientWidth;ox=(fw-w)/2;ch=h+96;const d=Math.min(2,devicePixelRatio||1);cv.width=fw*d;cv.height=ch*d;cv.style.width=fw+'px';cv.style.height=ch+'px';g.setTransform(d,0,0,d,0,0);dims.clear();hov=null;
    if(!run){A=0;t0=0;paint(0);if(m==='all')setTimeout(()=>paint(0),1000)}kick()}};
})();

function draw(){
  const W=stage.clientWidth,L=S.lens;let H=0;if(!W||signal.aborted)return;
  heads.forEach(h=>h.remove());heads=[];
  stage.className=L==='all'?'pts big':L==='cross'?'pts':'';
  if(L==='type'||L==='sector'){
    const key=L==='type'?'t':'s',of=p=>key==='t'?p.t:p.s[0],names=L==='type'?Object.fromEntries(Object.entries(TY).map(([k,v])=>[k,v.n])):SE;
    const G=Object.keys(names).map(k=>({k,l:sortN(nodes.filter(n=>of(n.p)===k))})).filter(g=>g.l.length).sort((a,b)=>b.l.length-a.l.length);
    const nc=W<700?2:W<1000?3:key==='t'?5:4,gap=W<700?12:24,cw=(W-gap*(nc-1))/nc,col=Array(nc).fill(0);
    for(const g of G){
      const c=col.indexOf(Math.min(...col)),x=c*(cw+gap),y=col[c];
      head(`${names[g.k]}<small>${U.count(g.l.length)}</small>`,x,y,cw,'',()=>key==='t'?openType(g.k):pick({[key]:S[key]===g.k?null:g.k}),S[key]===g.k);
      const hh=Math.max(heads.at(-1).offsetHeight,76)+6;
      g.l.forEach((n,i)=>put(n,x,y+hh+i*28,cw));
      col[c]=y+hh+g.l.length*28+32;
    }
    H=Math.max(...col)-32;
  }else if(L==='cross'){
    const ts=GK,m=W<900,lw=m?0:190,cw=(W-lw)/ts.length,step=m?20:28;let y=0;
    ts.forEach((t,i)=>head(m?TY[t].k:TY[t].n,lw+i*cw,0,cw-(m?4:16),'mini',()=>openType(t),S.t===t));
    y=Math.max(...heads.map(h=>h.offsetHeight))+20;
    for(const s in SE){if(!P.some(p=>p.s[0]===s))continue;
      head(SE[s],0,y,W,'mini rw',()=>pick({s:S.s===s?null:s}),S.s===s);
      const y0=y+(m?30:8),per=Math.max(1,Math.floor((cw-8)/step));let mx=1;
      ts.forEach((t,i)=>{const c=sortN(nodes.filter(n=>n.p.s[0]===s&&n.p.t===t));c.forEach((n,j)=>put(n,lw+i*cw+(j%per)*step-(m?6:0),y0+(j/per|0)*step,28));mx=Math.max(mx,Math.ceil(c.length/per))});
      y=y0+mx*step+16;
    }
    H=y;
  }else{
    H=W<700?W*1.4:Math.min(680,W*.56);
    for(const b of sky.enter(W,H))put(b.n,b.n.x,b.n.y,28);
  }
  stage.style.height=H+'px';sky.scene(L,W,H);
  nodes.forEach(n=>n.el.classList.toggle('off',!hit(n.p)));
  
}
function list(){
  const any=S.t||S.s,out=$('#fx-out');out.parentElement.hidden=!any||S.lens==='list';if(!any){out.innerHTML='';return}
  const l=P.filter(hit).sort((a,b)=>b.y-a.y),t=TY[S.t];
  out.innerHTML=`<div class="oh"><div><h2>${[S.t&&t.n,S.s&&SE[S.s]].filter(Boolean).map(esc).join('<br>')}</h2>
  <p>${t?esc(t.d)+' ':''}${U.count(l.length)}.</p><button class="clr" id="fx-clr">${U.clear}</button></div>
  ${t&&t.q.length?`<ul class="qs" aria-label="${U.questions}">${t.q.map(q=>`<li>${esc(q)}</li>`).join('')}</ul>`:''}</div>
  ${l.map(p=>`<button class="it" data-n="${p.n}"><span><strong>${esc(p.name)}</strong><small>${esc([p.c,p.y].filter(Boolean).join(', '))}</small></span><span>${p.b?`<i>${U.challenge}</i>${esc(p.b)}`:esc(p.d)}</span><span class="aft">${p.a?`<i>${U.enables}</i>${esc(p.a)}`:''}${p.x?`<small class="fx">${esc(p.x)}</small>`:''}</span></button>`).join('')||`<p>${U.none}</p>`}`;
  $('#fx-clr').onclick=()=>pick({t:null,s:null});
}
function pick(o){Object.assign(S,o);draw();list()}
// panel de una tipología: qué es, qué preguntas resuelve y sus proyectos
let keep=false;
function openType(t){
  const T=TY[t],l=P.filter(p=>p.t===t).sort((a,b)=>b.y-a.y);
  keep=false;S.s=null;pick({t});sky.free();dlg.classList.add('ty');
  dlg.innerHTML=`<div><button class="x">${U.close}</button><div><h2>${esc(T.n)}</h2><p>${esc(T.d)}</p></div>
  ${T.q.length?`<div class="chg"><h3>${U.questions}</h3>${T.q.map(q=>`<p>${esc(q)}</p>`).join('')}</div>`:''}
  <div><h3>${U.count(l.length)}</h3><div class="rel" style="margin-top:8px">${l.map(q=>`<button data-p="${q.n}">${esc(q.name)}</button>`).join('')}</div></div>
  <button class="hn-btn see" style="align-self:flex-start">${U.see}</button></div>`;
  if(!dlg.open)dlg.showModal();dlg.scrollTop=0;
}
dlg.addEventListener('close',()=>{if(universeInUrl())history.replaceState(null,'','#/work');dlg.classList.remove('ty');if(!keep&&S.t)pick({t:null});keep=false});
function open(p){sky.free();if(!dlg.open)keep=true;
  const near=P.filter(q=>q!==p&&q.t===p.t&&!q.s.some(s=>p.s.includes(s))).slice(0,3);
  dlg.innerHTML=`<div><button class="x">${U.close}</button><div><h2>${esc(p.full)}</h2><p style="font-size:16px">${esc([p.c,p.y,p.s.map(s=>SE[s]).join(U.and)].filter(Boolean).join(', '))}</p></div>
  ${!p.a&&p.d?`<p>${esc(p.d)}</p>`:''}
  ${p.b?`<div><h3>${U.challenge}</h3><p>${esc(p.b)}</p></div>`:''}
  ${p.a?`<div class="chg"><h3>${U.enables}</h3><p>${esc(p.a)}</p>${p.x?`<p style="font:400 16px/1.45 var(--font-body);margin-top:16px;color:#FEDF2D">${esc(p.x)}</p>`:''}</div>`:''}
  <div><h3>${U.transf}</h3><div class="rel" style="margin-top:8px">${`<button data-t="${p.t}">${esc(TY[p.t].n)}</button>`}</div></div>
  ${near.length?`<div><h3>${U.same}</h3><div class="rel" style="margin-top:8px">${near.map(q=>`<button data-p="${q.n}">${esc(q.name)}</button>`).join('')}</div></div>`:''}
  <a class="hn-btn" style="align-self:flex-start" href="#/work/${encodeURIComponent(p.slug)}">${U.read}</a></div>`;
  if(!dlg.open)dlg.showModal();dlg.scrollTop=0;
}
dlg.onclick=e=>{const b=e.target.closest('button');if(e.target===dlg||b?.className==='x')dlg.close();else if(b?.dataset.p)open(P.find(p=>p.n==b.dataset.p));else if(b?.dataset.t){openType(b.dataset.t)}else if(b?.classList.contains('see')){keep=true;dlg.close();$('#fx-out').parentElement.scrollIntoView({behavior:still?'auto':'smooth'})}};
const lens=()=>{const L=VIEW.lens=S.lens,isList=L==='list';$('#fx-lens').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.l===L));$('#fx-hint').textContent=U.hint+(L==='all'?U.drag:'');$('#fx-field').hidden=isList;$('#fx-list').hidden=!isList;list();draw()};
$('#fx-lens').onclick=e=>{const l=e.target.closest('button')?.dataset.l;if(l){S.lens=l;sky.free();lens()}};
$('#fx-out').onclick=e=>{const b=e.target.closest('.it');if(b)open(P.find(p=>p.n==b.dataset.n))};
let lw=0;const ro=new ResizeObserver(()=>{if(stage.clientWidth!==lw){lw=stage.clientWidth;draw()}});ro.observe(stage);signal.addEventListener('abort',()=>ro.disconnect());
lens();
const uni=universeInUrl();if(uni&&TY[uni])openType(uni);
document.fonts?.ready.then(draw);
}
initField();
})();
