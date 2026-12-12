/* K리그 컬러스: 해시 라우터 + 화면 렌더링 (빌드 없음) */
(() => {
"use strict";
const D = window.KL;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

// ------------------------------------------------------------ icons (lucide, 1.5 stroke)
const IC = {
  home: '<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
  shield2: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 12h6"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  won: '<path d="M4 6l3 12 3-9 2 0 3 9 3-12"/><path d="M3 10h18"/><path d="M3 14h18"/>',
  spark: '<path d="M3 3v18h18"/><path d="m7 15 4-4 3 3 5-6"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  trophy: '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/>',
  ball: '<circle cx="12" cy="12" r="9"/><path d="m12 7 4 3-1.5 5h-5L8 10z"/>',
  bars: '<path d="M3 3v18h18"/><path d="M8 17V9"/><path d="M13 17V5"/><path d="M18 17v-6"/>',
  filter: '<path d="M3 5h18l-7 8v6l-4 2v-8z"/>',
  git: '<circle cx="6" cy="6" r="3"/><circle cx="18" cy="18" r="3"/><path d="M6 9v3a6 6 0 0 0 6 6h3"/><circle cx="18" cy="6" r="3"/><path d="M18 9v6"/>',
  book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  chev: '<path d="m9 6 6 6-6 6"/>',
  out: '<path d="M7 17 17 7"/><path d="M8 7h9v9"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
  map: '<circle cx="6" cy="17" r="2"/><circle cx="17" cy="7" r="2"/><circle cx="16" cy="17" r="2"/><circle cx="8" cy="8" r="2"/>',
};
function icons(root = document) {
  $$("i[data-i]", root).forEach(el => {
    if (el.firstChild) return;
    el.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${IC[el.dataset.i] || ""}</svg>`;
  });
}

// ------------------------------------------------------------ data prep
// 검정 바탕에서는 구단 원색(네온)을 그대로 쓴다
const ACC = "var(--accent)", MUTE = "var(--muted-series)", INK = "var(--t1)";
const pctColor = v => v == null ? MUTE : v >= 80 ? "var(--n-lime)" : v <= 20 ? "var(--n-orange)" : "rgba(255,255,255,.42)";
const C = { c1: "var(--c1)", c2: "var(--c2)", c3: "var(--c3)", c4: "var(--c4)", c5: "var(--c5)", c6: "var(--c6)", c7: "var(--c7)", c8: "var(--c8)", c9: "var(--c9)" };
const TEAMS = D.teams.filter(t => t.league === "K1").sort((a, b) => a.rank - b.rank);
const K2T = D.teams.filter(t => t.league === "K2").sort((a, b) => a.rank - b.rank);
const T = Object.fromEntries(D.teams.map(t => [t.id, t]));
const ALL = D.players;
const P = Object.fromEntries(ALL.map(p => [p.id, p]));
const LIVE = ALL.filter(p => !p.left);                 // 두 리그 현 소속 선수
const ACTIVE = LIVE.filter(p => p.league === "K1");
const K2P = LIVE.filter(p => p.league === "K2");
// 지표 정의 다섯째 값이 1이면 낮을수록 좋은 지표(볼미스·파울·오프사이드·실점 등): 백분위를 뒤집는다
const MET = Object.fromEntries(D.metrics.map(([k, l, u, g, rev]) => [k, { k, l, u, g, rev: !!rev }]));
const GKMET = Object.fromEntries(D.gkMetrics.map(([k, l, u, g, rev]) => [k, { k, l, u, g, rev: !!rev }]));
const isRev = (p, k) => !!((p && p.role === "GK" ? GKMET[k] || MET[k] : MET[k] || GKMET[k]) || {}).rev;
const GROUPS = { att: ["공격", INK], pas: ["패스", INK], def: ["수비", INK], sp: ["세트피스", INK], phy: ["피지컬 · 트래킹", INK], off: ["오프더볼", INK], gk: ["골키핑", INK] };
const ROLES = [["GK", "GK"], ["CB", "CB"], ["FB", "풀백"], ["DM", "DM"], ["CM", "CM"], ["AM", "AM"], ["W", "윙어"], ["ST", "ST"]];
const LG = {
  k1: { key: "k1", name: "K리그1", color: C.c3, teams: TEAMS, players: ACTIVE, full: true },
  k2: { key: "k2", name: "K리그2", color: C.c6, teams: K2T, players: K2P, full: true },
};
const lgOf = p => p.league === "K2" ? LG.k2 : LG.k1;

const fmt = {
  n: (v, d = 0) => v == null || isNaN(v) ? "–" : Number(v).toLocaleString("ko-KR", { minimumFractionDigits: d, maximumFractionDigits: d }),
  pv: v => v == null ? "–" : (v >= 100 ? fmt.n(v, 0) : fmt.n(v, 1)),
  won: v => v == null ? "–" : `${fmt.pv(v)}억`,
  m: (k, v) => {
    if (v == null) return "–";
    const meta = MET[k] || GKMET[k];
    if (!meta) return fmt.n(v, 1);
    if (meta.u === "%") return fmt.n(v, 1);
    if (meta.u === "점") return fmt.n(v, 0);
    if (meta.u === "m/90") return fmt.n(v, 0);
    if (k === "acp90") return fmt.n(v, 1);
    return fmt.n(v, 2);
  },
  sgn: (v, d = 0) => `${v > 0 ? "+" : ""}${fmt.n(v, d)}`,
};
const tc = id => (T[id] && T[id].color) || "#858585";
// 차트용 구단 색: 검정 바탕에서 묻히지 않도록 HSL 명도를 55% 이상으로 올린다(hex가 아니면 그대로)
const CC_CACHE = {};
function chartColor(hex) {
  if (typeof hex !== "string" || !/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(hex)) return hex;
  if (CC_CACHE[hex]) return CC_CACHE[hex];
  let h = hex.slice(1); if (h.length === 3) h = [...h].map(c => c + c).join("");
  const [r, g, b] = [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  let hu = 0, sa = 0;
  if (d) {
    sa = d / (1 - Math.abs(2 * l - 1));
    hu = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    hu = (hu * 60 + 360) % 360;
  }
  return (CC_CACHE[hex] = `hsl(${Math.round(hu)} ${Math.round(sa * 100)}% ${Math.round(Math.max(l, .55) * 100)}%)`);
}
// 두 팀을 겹쳐 그릴 때 색상(hue)이 35° 안쪽으로 비슷하면 비교 팀을 보색으로 바꾼다
function pairColors(a, b) {
  const ca = chartColor(a), cb = chartColor(b);
  const hue = c => { const m = /^hsl\((\d+) (\d+)%/.exec(c); return m ? [+m[1], +m[2]] : null; };
  const ha = hue(ca), hb = hue(cb);
  if (!ha || !hb) return [ca, cb];
  const d = Math.min(Math.abs(ha[0] - hb[0]), 360 - Math.abs(ha[0] - hb[0]));
  return d < 35 || (ha[1] < 15 && hb[1] < 15) ? [ca, `hsl(${(ha[0] + 180) % 360} 85% 66%)`] : [ca, cb];
}
const isEst = (p, key) => (p.est || []).includes(key);
const dot = est => `<span class="dot ${est ? "est" : "pub"}" title="${est ? "모델 추정" : "공개 기록"}"></span>`;
const teamTag = id => `<span class="team-tag" style="--tc:${tc(id)}">${esc(T[id] ? T[id].short : id)}</span>`;
const pHref = p => `#/${lgOf(p).key}/player/${p.id}`;
const psub = p => [p.en, p.nat === "KOR" ? "한국" : p.nat].filter(x => x && x !== "?").join(" · ");
const tHref = t => `#/${t.league === "K2" ? "k2" : "k1"}/team/${t.id}`;

Object.setPrototypeOf(T,null);
Object.setPrototypeOf(P,null);
const R = window.KLStats;
const {season, current, measure} = R;
const leagueName = p => p.league === "K1" ? "K리그1" : "K리그2";
const records = p => R.definitions[R.group(p)];
const ageText = p => p.ageYears == null ? "나이 미확인" : p.ageYears+"세";
const minsText = p => fmt.n(p.identityReview ? p.clubMin : p.min)+"분"+(p.est.includes("min")?" 추정":"");
const counts = r => r ? `${r.apps}경기 · ${r.g}골 ${r.a}도움` : "정규 기록 미확인";
const scope = p => p.postseason ? "PO 포함" : p.regular ? "정규리그" : "대회 범위 확인 중";
const pvSort = (a,b) => b.pv-a.pv || a.id.localeCompare(b.id,"ko");
const pvList = LIVE.filter(p=>!p.identityReview).sort(pvSort);
const selOpt = (v,l,sel) => `<option value="${esc(v)}" ${v===sel?"selected":""}>${esc(l)}</option>`;
const setQuery = vals => {
  const q = new URLSearchParams();
  for(const [k,v] of Object.entries(vals)) if(v!=null && v!=="") q.set(k,v);
  QS=q;
  history.replaceState(history.state,"",(location.hash.split("?")[0] || "#/")+(q.size?"?"+q:""));
  activeHash=location.hash;
};
const paramNum = (k,def=0,limit=100000) => {
  const v=Number(QS.get(k));
  return QS.has(k)&&Number.isFinite(v)&&v>=0&&v<=limit?v:def;
};
function matching(p,s) {
  return [p.ko,p.en,T[p.team].short,T[p.team].ko,p.role,p.roleKo,...(p.split||[]).map(x=>T[x.team].short)].some(x=>x && x.toLowerCase().includes(s.toLowerCase()));
}
const poolCache=new Map();
function distribution(p,k) {
  const id=p.league+p.group+k;
  if(!poolCache.has(id)) poolCache.set(id,season.filter(x=>x.league===p.league && x.group===p.group && x.min>=600 && !x.est.includes("min")&&!x.identityReview)
    .map(x=>measure(x,k)).filter(Number.isFinite).sort((a,b)=>a-b));
  return poolCache.get(id);
}
function pct(p,k) {
  const v=measure(p,k), arr=distribution(p,k);
  if(v==null||!arr.length||p.min<600||p.est.includes("min")||p.identityReview)return null;
  const mid=arr.reduce((n,x)=>n+(x<v?1:x===v?.5:0),0);
  const rank=Math.round(mid/arr.length*100);
  return isRev(p,k)?100-rank:rank;
}
function metricValue(p,k) {
  const v=measure(p,k);
  if(v==null) return "–";
  const u=(p.role==="GK"?GKMET:MET)[k]?.u || "";
  return (k==="cs"?fmt.n(v):fmt.m(k,v))+(u==="/90"?" /90분":u);
}
function jumpButton(id,label){
  return `<button type="button" class="btn sm" data-jump="${id}">${label}</button>`;
}
const moreLink=(p,label="비교")=>`<a class="btn sm" href="#/scout/compare/${p.id}">${label}</a>`;
history.scrollRestoration="manual";
function saveLocation(el){
  const root=$("#view");
  if(!el || !root.contains(el)) return;
  const list=$$("a,button,input,select,summary,[tabindex]",root);
  history.replaceState({...history.state,y:scrollY,focusIndex:list.indexOf(el),
    candidateScroll:$("#s-list")?.scrollTop||0,open:$$("details",root).map((d,i)=>d.open?i:-1).filter(i=>i>=0)},"");
}
document.addEventListener("click",e=>{
  const a=e.target.closest("a,[data-href],[data-jump]");
  if(!a)return;
  saveLocation(a);
  if(a.dataset.jump){
    const dest=document.getElementById(a.dataset.jump);
    if(!dest)return;
    history.pushState({...history.state,y:null,jump:a.dataset.jump},"",location.href);
    jumpTo(dest);
  }
},true);
function jumpTo(dest){
  if(dest.tagName==="DETAILS")dest.open=true;
  if(dest.tagName!=="DETAILS")dest.setAttribute("tabindex","-1");
  (dest.tagName==="DETAILS"?$("summary",dest):dest).focus({preventScroll:true});
  dest.scrollIntoView({block:"start"});
}
let activeHash="";
window.addEventListener("popstate",()=>{
  if(activeHash===location.hash) route();
});
$(".skip").onclick=e=>{ e.preventDefault(); $("#view").focus({preventScroll:true});window.scrollTo(0,0); };
function restoreView(view){
  activeHash=location.hash;
  const state=history.state;
  view.focus({preventScroll:true});
  if(state?.jump && state?.y==null && document.getElementById(state.jump)) return jumpTo(document.getElementById(state.jump));
  if($("#s-list"))$("#s-list").scrollTop=state?.candidateScroll||0;
  state?.open?.forEach(i=>{const d=$$("details",view)[i];if(d)d.open=true;});
  if(state?.focusIndex>=0) $$("a,button,input,select,summary,[tabindex]",view)[state.focusIndex]?.focus({preventScroll:true});
  window.scrollTo(0,state?.y||0);
}
function switchLeague(key,href){
  if(!["k1","k2"].includes(key)||!["k1","k2"].includes(NAV.cur))return href;
  const path=location.hash.split("?")[0].split("/");
  const tab=["rank","map"].includes(path[3])?"/"+path[3]:"";
  const q=new URLSearchParams(QS);
  for(const k of [...q.keys()]) if(!["role","metric","min","sort","q","pos"].includes(k))q.delete(k);
  if(QS.get("team"))q.set("reset","team");
  return `#/${key}/${NAV.sub}${tab}${q.size?"?"+q:""}`;
}
function sectionLinks(view) {
  for(const a of $$("#nav [aria-current]"))a.removeAttribute("aria-current");
  for(const a of $$("#nav .on,#subnav .on,.tabs .on"))a.setAttribute("aria-current","page");
  if(QS.get("reset")==="team")view.insertAdjacentHTML("afterbegin",'<p class="meta" role="status">리그가 바뀌어 구단 조건을 해제했습니다.</p>');
}


// ------------------------------------------------------------ router
const routes = Object.create(null);
let QS = new URLSearchParams();
function go(h) { location.hash = h; }
function route() {
  const [hpath, hqs = ""] = location.hash.replace(/^#\/?/, "").split("?");
  QS = new URLSearchParams(hqs);
  const parts = hpath.split("/").filter(Boolean).map(x=>{try{return decodeURIComponent(x);}catch{return "";}});
  const sec = parts[0] || "home";
  const view = $("#view");
  view.innerHTML = "";
  view.classList.remove("enter"); void view.offsetWidth; view.classList.add("enter");
  let sub = "";
  if (sec === "k1" || sec === "k2") {
    const lg = LG[sec];
    const kind = parts[1] || "teams";
    sub = kind === "team" ? "teams" : kind === "player" ? "players" : kind;
    if (kind === "team") viewTeam(view, lg, parts[2]);
    else if (kind === "player") viewPlayer(view, lg, parts[2]);
    else if (kind === "players") viewPlayers(view, lg, parts[2] || "list");
    else viewTeams(view, lg, parts[2] || "list", parts[3]);
  } else if (sec === "scout") {
    sub = parts[1] || "search";
    (SCOUT[sub] || SCOUT.search)(view, parts[2]);
  } else if (sec === "value") {
    sub = parts[1] === "pv" ? "pv" : "kpv";
    (sub === "pv" ? valuePv : viewKpv)(view);
  } else (routes[sec] || routes.home)(view, parts[1]);
  const cur = routes[sec] || sec === "k1" || sec === "k2" || sec === "scout" ? sec : "home";
  const navSec = cur === "k1" || cur === "k2" || cur === "insight" ? "stats" : cur;
  document.body.dataset.sec = cur === "home" && sec === "sources" ? "sources" : cur;
  $$("#nav [data-sec]").forEach(a => a.classList.toggle("on", a.dataset.sec === navSec));
  NAV.cur = cur; NAV.sub = sub; NAV.closed = false; NAV.peek = false;
  drawSubnav();
  tidy(view);
  icons(view);
  sectionLinks(view); restoreView(view);
  if(sec==="value" && QS.has("method") && $(".fold",view))jumpTo($(".fold",view));
}
// ------------------------------------------------------------ 하위 메뉴 (통계는 눌러서 펼친다)
const NAV = { cur: "home", sub: "", peek: false };
const SUBS = {
  stats: [["k1", "K리그1", "#/k1/teams"], ["k2", "K리그2", "#/k2/teams"], ["insight", "분석", "#/insight"]],
  value: [["kpv", "KPV", "#/value/kpv"], ["pv", "PV", "#/value/pv"]],
  scout: [["search", "검색", "#/scout/search"], ["rank", "순위", "#/scout/rank"], ["filter", "조건 검색", "#/scout/filter"], ["compare", "선수 비교", "#/scout/compare"]],
};
function drawSubnav() {
  const inStats = ["k1", "k2", "insight"].includes(NAV.cur);
  const key = NAV.peek ? "stats" : inStats ? (NAV.closed?"":"stats") : SUBS[NAV.cur] ? NAV.cur : "";
  const sn = $("#subnav"), wrap = $("#subwrap"), btn = $("#nav-stats");
  if (key) {
    const on = k => key === "stats" ? inStats && k === NAV.cur : k === NAV.sub;
    let html = SUBS[key].map(([k, l, h]) => `<a href="${esc(switchLeague(k,h))}" class="${on(k) ? "on" : ""}">${l}</a>`).join("");
    if (key === "stats" && (NAV.cur === "k1" || NAV.cur === "k2"))
      html += `<span class="sn-seg">${[["teams", "팀"], ["players", "선수"]].map(([k, l]) => `<a href="#/${NAV.cur}/${k}" class="${NAV.sub === k ? "on" : ""}">${l}</a>`).join("")}</span>`;
    sn.innerHTML = html;
    $$(".on",sn).forEach(a=>a.setAttribute("aria-current","page"));
  }
  wrap.inert=!key;
  wrap.classList.toggle("open", !!key);
  btn.setAttribute("aria-expanded", key === "stats");
  btn.classList.toggle("peek", NAV.peek);
}
// 긴 설명은 접어 두고, 방법론 구역은 눌러서 펼치게 한다
const FOLD = ["산정 기준", "KPV 읽는 법", "한계와 해석"];
function tidy(root) {
  $$(".sec-h, .card", root).forEach(el => {
    const h2 = $(":scope > h2, :scope > .card-h > h2", el);
    if (!h2 || !FOLD.some(t => h2.textContent.trim().startsWith(t)) || el.closest("details") || el.dataset.folded) return;
    const d = document.createElement("details"); d.className = "fold";
    d.innerHTML = `<summary>${esc(h2.textContent.trim())}</summary>`;
    if (el.classList.contains("sec-h")) { const sibs = []; let x = el.nextElementSibling; while (x && !x.classList.contains("sec-h")) { sibs.push(x); x = x.nextElementSibling; } el.replaceWith(d); const body = document.createElement("div"); body.className = "fold-body"; sibs.forEach(z => body.appendChild(z)); d.appendChild(body); }
    else { el.dataset.folded = 1; el.replaceWith(d); d.appendChild(el); el.classList.add("fold-body"); const ch = $(":scope > .card-h", el); if (ch) ch.hidden = true; }
  });
}
function pageHead(view, sec, eyebrow, title, desc, act = "") {
  document.title = `${title} · K리그 컬러스`;
  return `<header class="page-h"><div><h1>${esc(title)}</h1>${desc ? `<p>${desc}</p>` : ""}</div>${act ? `<div class="ph-act">${act}</div>` : ""}</header>`;
}
function tabs(items, on) {
  return `<nav class="tabs">${items.map(([k, l, h], i) => `<a href="${h}" class="${k === on ? "on" : ""}">${esc(l)}</a>`).join("")}</nav>`;
}
function linkRows(root) {
  $$("tr[data-href]", root).forEach(tr => tr.addEventListener("click", e => { if(!e.target.closest("a,button"))go(tr.dataset.href); }));
}

// ------------------------------------------------------------ small components
function minipitch(role, color) {
  const pos = { GK: [50, 92], CB: [50, 76], FB: [18, 68], DM: [50, 60], CM: [50, 50], AM: [50, 36], W: [82, 30], ST: [50, 18] }[role] || [50, 50];
  return `<svg class="minipitch" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
    <rect x="2" y="2" width="96" height="96" rx="2"/><line x1="2" y1="50" x2="98" y2="50"/><circle class="l" cx="50" cy="50" r="12"/>
    <rect x="28" y="2" width="44" height="14"/><rect x="28" y="84" width="44" height="14"/>
    <circle cx="${pos[0]}" cy="${pos[1]}" r="6" fill="${color}" stroke="none"/></svg>`;
}
function bar(v, max, c) {
  const w = Math.max(0, Math.min(100, v / (max || 1) * 100));
  return `<div class="bar" style="--c:${c || INK}"><span style="width:${w}%"></span></div>`;
}
function pname(p, sub) {
  return `<div class="pname"><b>${esc(p.ko)}</b><small>${esc(sub ?? p.en)}</small></div>`;
}
function stat({ label, fig, unit = "", sub = "", tag = "", href = "" }) {
  const tagName = href ? "a" : "div";
  return `<${tagName} class="stat" ${href ? `href="${href}"` : ""}>
    <div class="lbl">${label}${href ? `<span class="arrow" aria-hidden="true">→</span>` : ""}</div>
    <div class="fig">${fig}${unit ? `<small>${unit}</small>` : ""}</div>
    <div class="st-sub">${tag ? `<span class="tag">${tag}</span>` : ""}<span>${sub}</span></div></${tagName}>`;
}

// ------------------------------------------------------------ charts (SVG)
function scatter({ pts, w = 720, hgt = 340, xl, yl, xf = v => v, yf = v => v, fitLine = false, axes = true }) {
  const pad = { l: axes ? 48 : 24, r: 24, t: 20, b: axes ? 40 : 24 };
  const xs = pts.map(p => p.x), ys = pts.map(p => p.y);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const xr = (x1 - x0) || 1, yr = (y1 - y0) || 1;
  const X = v => pad.l + (v - (x0 - xr * .08)) / (xr * 1.16) * (w - pad.l - pad.r);
  const Y = v => hgt - pad.b - (v - (y0 - yr * .1)) / (yr * 1.2) * (hgt - pad.t - pad.b);
  let g = "";
  for (let i = 0; i <= 4; i++) {
    const yv = (y0 - yr * .1) + yr * 1.2 * i / 4, xv = (x0 - xr * .08) + xr * 1.16 * i / 4;
    g += `<line class="grid-l" x1="${pad.l}" x2="${w - pad.r}" y1="${Y(yv)}" y2="${Y(yv)}"/>`;
    if (axes) {
      g += `<text x="${pad.l - 8}" y="${Y(yv) + 4}" text-anchor="end">${yf(yv)}</text>`;
      g += `<text x="${X(xv)}" y="${hgt - pad.b + 18}" text-anchor="middle">${xf(xv)}</text>`;
    } else g += `<line class="grid-l" y1="${pad.t}" y2="${hgt - pad.b}" x1="${X(xv)}" x2="${X(xv)}"/>`;
  }
  if (fitLine) {
    const n = pts.length, mx = xs.reduce((a, b) => a + b) / n, my = ys.reduce((a, b) => a + b) / n;
    const b = pts.reduce((s, p) => s + (p.x - mx) * (p.y - my), 0) / pts.reduce((s, p) => s + (p.x - mx) ** 2, 0);
    const a = my - b * mx;
    g += `<line x1="${X(x0)}" y1="${Y(a + b * x0)}" x2="${X(x1)}" y2="${Y(a + b * x1)}" class="fit"/>`;
  }
  pts = pts.map(p => ({ ...p, c: chartColor(p.c) }));
  const links = pts.filter(p => p.link).map(p => {
    const o = pts.find(q => q.id === p.link);
    return o ? `<line x1="${X(p.x)}" y1="${Y(p.y)}" x2="${X(o.x)}" y2="${Y(o.y)}" stroke="${p.c}" stroke-opacity=".55" stroke-width="1.5" stroke-dasharray="3 4"/>` : "";
  }).join("");
  const dots = pts.slice().sort((a, b) => !!a.ring - !!b.ring || !!b.dim - !!a.dim).map(p => `<g class="pt map-pt" data-href="${p.href || ""}">
      ${p.ring ? `<circle cx="${X(p.x)}" cy="${Y(p.y)}" r="${(p.r || 6) + 6}" fill="none" stroke="${p.c}" stroke-opacity=".6"/>` : ""}
      <circle cx="${X(p.x)}" cy="${Y(p.y)}" r="${p.r || 6}" fill="${p.c}" fill-opacity="${p.dim ? .35 : .95}" stroke="rgba(255,255,255,0.38)" stroke-width="1.2"/>
      <text class="lbl" x="${X(p.x) + (p.r || 6) + 5}" y="${Y(p.y) + 4}" fill-opacity="${p.dim ? .5 : 1}">${esc(p.label || "")}</text></g>`).join("");
  return `<svg class="chart" viewBox="0 0 ${w} ${hgt}" width="100%" role="img" aria-label="${esc(yl || "")} 대비 ${esc(xl || "")}">
    ${g}${axes ? `<text x="${w - pad.r}" y="${hgt - 6}" text-anchor="end">${esc(xl)}</text><text x="${pad.l}" y="12">${esc(yl)}</text>` : ""}${links}${dots}</svg>`;
}
function hookChart(root) {
  $$(".pt", root).forEach(g => g.addEventListener("click", () => g.dataset.href && go(g.dataset.href)));
}
// 원형(레이더) 다이어그램: axes = [label], series = [{c, v:[0..100], name}]
function radar(axes, series, size = 340) {
  const cx = size / 2, cy = size / 2, R = size / 2 - 58, n = axes.length;
  const pt = (i, r) => { const a = -Math.PI / 2 + i * 2 * Math.PI / n; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; };
  let g = "";
  [25, 50, 75, 100].forEach(s => g += `<polygon class="ring" points="${axes.map((_, i) => pt(i, R * s / 100).join(",")).join(" ")}"/>`);
  axes.forEach((l, i) => {
    const [x, y] = pt(i, R), [lx, ly] = pt(i, R + 22);
    g += `<line class="ax" x1="${cx}" y1="${cy}" x2="${x}" y2="${y}"/>`;
    g += `<text x="${lx}" y="${ly + 4}" text-anchor="${Math.abs(lx - cx) < 8 ? "middle" : lx > cx ? "start" : "end"}">${esc(l)}</text>`;
  });
  const solid = series.filter(s => !s.dash).length;
  series.forEach(s => {
    const c = chartColor(s.c);
    const pts = s.v.map((v, i) => pt(i, R * Math.max(4, Math.min(100, v)) / 100));
    if (s.dash) { g += `<polygon points="${pts.map(p => p.join(",")).join(" ")}" fill="none" stroke="${c}" stroke-width="1.4" stroke-dasharray="4 4"/>`; return; }
    g += `<polygon points="${pts.map(p => p.join(",")).join(" ")}" fill="${c}" fill-opacity="${solid > 1 ? .16 : .24}" stroke="${c}" stroke-width="2" stroke-linejoin="round"/>`;
    g += pts.map(p => `<circle cx="${p[0]}" cy="${p[1]}" r="3" fill="${c}"/>`).join("");
  });
  return `<svg class="radar" viewBox="-70 0 ${size + 140} ${size}" width="100%" style="max-width:${size + 120}px;display:block;margin:0 auto" role="img" aria-label="원형 다이어그램">${g}</svg>`;
}
function legend(items) { return `<div class="legend">${items.map(([c, l]) => `<span><i class="sw" style="--c:${c}"></i>${esc(l)}</span>`).join("")}</div>`; }
// 2차원 좌표: 표준화 후 주성분 2개 (거듭제곱법)
function pca2(rows, std = true) {
  const n = rows.length, m = rows[0].length;
  const mu = Array(m).fill(0).map((_, j) => rows.reduce((s, r) => s + r[j], 0) / n);
  const sd = mu.map((u, j) => std ? Math.sqrt(rows.reduce((s, r) => s + (r[j] - u) ** 2, 0) / n) || 1 : 1);
  const Z = rows.map(r => r.map((v, j) => (v - mu[j]) / sd[j]));
  const cov = Array(m).fill(0).map((_, a) => Array(m).fill(0).map((_, b) => Z.reduce((s, r) => s + r[a] * r[b], 0) / n));
  const comps = [];
  for (let c = 0; c < 2; c++) {
    let v = Array(m).fill(0).map((_, i) => 1 + (i * 7 + c * 3) % 5);
    for (let it = 0; it < 200; it++) {
      let nv = cov.map(row => row.reduce((s, x, j) => s + x * v[j], 0));
      comps.forEach(u => { const d = nv.reduce((s, x, j) => s + x * u[j], 0); nv = nv.map((x, j) => x - d * u[j]); });
      const norm = Math.sqrt(nv.reduce((s, x) => s + x * x, 0)) || 1;
      v = nv.map(x => x / norm);
    }
    comps.push(v);
  }
  const tot = cov.reduce((s, r, i) => s + r[i], 0);
  const ev = comps.map(u => cov.map(row => row.reduce((s, x, j) => s + x * u[j], 0)).reduce((s, x, j) => s + x * u[j], 0) / tot);
  return { xy: Z.map(r => comps.map(u => r.reduce((s, x, j) => s + x * u[j], 0))), comps, ev, Z };
}

// ------------------------------------------------------------ HOME
function standings(list,full=false){
  const first=list[0].league==="K1";
  return `<table class="tbl standings ${full?"wide":""}">
    <thead><tr><th>순위</th><th>구단</th><th>경기</th><th class="extra">승</th><th class="extra">무</th><th class="extra">패</th>${full?"<th>득점</th><th>실점</th>":""}<th>득실차</th><th>승점</th>${full?"<th>시즌 기록</th>":""}</tr></thead>
    <tbody>${list.map(t=>`${first && t.rank===7?`<tr class="boundary"><td colspan="${full?11:8}">파이널 A / B · 그룹 안에서 순위 결정</td></tr>`:""}
      <tr data-href="${tHref(t)}" class="link ${!first&&[2,6].includes(t.rank)?"cut":""}"><td class="rank-n">${t.rank}</td>
      <td><a href="${tHref(t)}">${teamTag(t.id)}</a></td><td>${t.p}</td><td class="extra">${t.w}</td><td class="extra">${t.d}</td><td class="extra">${t.l}</td>
      ${full?`<td>${t.gf}</td><td>${t.ga}</td>`:""}<td>${fmt.sgn(t.gf-t.ga)}</td><td class="strong">${t.pts}</td>${full?`<td>${esc(t.note||"")}</td>`:""}</tr>`).join("")}</tbody></table>`;
}
function seasonHighlights(lg) {
  const leader=k=>season.find(p=>p.league===lg.teams[0].league&&p.officialRank?.[k]===1);
  const g=leader("g"),a=leader("a"),champ=lg.teams[0];
  return `<div class="roundup"><a href="${tHref(champ)}">우승 <b>${champ.short}</b></a>
    <a href="${pHref(g)}">득점왕 <b>${g.ko} ${g.regular.g}골</b></a>
    <a href="${pHref(a)}">도움왕 <b>${a.ko} ${a.regular.a}도움</b></a></div>`;
}
routes.home = view => {
  const key=QS.get("league")==="k2"?"k2":"k1";
  document.title="2026 최종 순위 · K리그 컬러스";
  view.innerHTML=`<div class="page-h season-title"><div><h1 data-qa="standings">2026 최종 순위</h1></div>
    <a class="more" href="#/insight">시즌 분석 →</a></div>
    <nav class="seg home-switch" aria-label="리그 선택">${Object.values(LG).map(l=>`<a class="${l.key===key?"on":""}" href="#/?league=${l.key}" ${l.key===key?'aria-current="true"':""}>${l.name}</a>`).join("")}</nav>
    <section class="grid g-2 both-tables">${Object.values(LG).map(l=>`<article class="card league-board ${l.key} ${l.key===key?"chosen":""}">
      <div class="card-h"><h2>${l.name}</h2><a class="more" href="#/${l.key}/teams">전체 표 →</a></div>
      ${standings(l.teams)}
      ${l.key==="k2"?'<p class="meta">1·2위 자동 승격 · 3~6위 플레이오프 진출</p>':""}
      ${seasonHighlights(l)}</article>`).join("")}</section>
    <section class="grid g-2">
      <article class="card"><div class="card-h"><h2>K1·K2 통합 PV 상위 5개 기록</h2><a href="#/value/pv" class="more">PV 순위 →</a></div>
      <p class="meta">구단 보유가치 · 모델 추정</p>${pvList.slice(0,5).map((p,i)=>item(p,i+1,fmt.won(p.pv))).join("")}</article>
      <article class="card"><div class="card-h"><h2>더 깊이 보기</h2></div>
      ${[["scout/compare","대체 선수 찾기","플레이 스타일과 영입 조건 비교"],["value/kpv","이적료 추정","국내·해외 시장에 따른 KPV"],["k1/teams/map","닮은 팀 비교","18개 지표로 본 경기 방식"],["k2/teams/lower","K3·K4 순위","최종 성적과 승강 규정"]].map(([h,l,s])=>`<a class="data-link" href="#/${h}"><div>${l}<small>${s}</small></div>↗</a>`).join("")}</article>
    </section>`;
  linkRows(view);
};
function item(p,rank,value,sub="",tail=""){
  return `<div class="person-line"><span class="rank-n">${rank}</span><a href="${pHref(p)}"><b>${esc(p.ko)}</b><small>${teamTag(p.team)} · ${p.role} ${sub}</small></a><strong class="num">${value}</strong>${tail}</div>`;
}
function teamList(box, lg){
  box.innerHTML=`<section class="card"><div class="card-h"><h2>2026 최종 순위</h2><span class="meta">${lg.teams[0].p}경기 기준</span></div>
    <div class="phone-table">${standings(lg.teams)}</div>
    <details class="all-table"><summary>승·무·패 및 득실 전체 표 · 좌우 이동</summary>
      <div class="wide-wrap" tabindex="0" role="region" aria-label="구단별 성적 · 좌우 이동">${standings(lg.teams,true)}</div>
    </details>${seasonHighlights(lg)}<p class="meta">${lg.key==="k2"?"정규리그 32경기 · 1·2위 자동 승격, 3~6위 PO 진출":"파이널 라운드 포함"} · 2026.12.11 기준</p></section>`;
  const size=matchMedia("(min-width: 901px)");
  $(".all-table",box).open=size.matches;
  const adjust=()=>{if(box.isConnected)$(".all-table",box).open=size.matches;else size.removeEventListener("change",adjust);};
  size.addEventListener("change",adjust);
  window.addEventListener("hashchange",()=>size.removeEventListener("change",adjust),{once:true});
  linkRows(box);
}


function lowerTable(list, key) {
  const note = key && D.lowerNote && D.lowerNote[key];
  return `<table class="tbl"><thead><tr><th>#</th><th>팀</th><th class="r">경기</th><th class="r">승</th><th class="r">무</th><th class="r">패</th><th class="r">득</th><th class="r">실</th><th class="r">승점</th><th>비고</th></tr></thead><tbody>
  ${list.map(t => `<tr><td class="rank-n">${t.rank}</td><td><b style="font-weight:500">${esc(t.ko)}</b></td>
    <td class="r num">${t.p}</td><td class="r num">${t.w}</td><td class="r num">${t.d}</td><td class="r num">${t.l}</td><td class="r num">${t.gf}</td><td class="r num">${t.ga}</td>
    <td class="r num" style="color:var(--t1);font-weight:600">${t.pts}</td><td class="meta">${esc(t.note || "")}</td></tr>`).join("")}</tbody></table>${note ? `<p class="meta" style="margin-top:12px">${esc(note)}</p>` : ""}`;
}

// ------------------------------------------------------------ TEAM FEATURES · 유사 게임모델
// 게임모델 지표 18개(kleague/tools/build_data.py GM_DEF와 같은 순서). 5개 국면마다 가중치 합이 1이 되도록 나눠
// 지표가 많은 국면이 지도를 독차지하지 않게 한다. 결과(득실·승점)와 스쿼드 지표는 넣지 않는다.
const GM_MOM = { build: "빌드업", prog: "전진", route: "공격 루트", def: "수비", shape: "구조" };
const GM_F = [ // 키, 이름, 국면, 단위, 소수
  ["pass", "경기당 패스 시도", "build", "회", 0], ["acc", "패스 성공률", "build", "%", 1],
  ["gklong", "골키퍼 롱패스 비중", "build", "%", 1], ["back", "후방(GK·CB) 패스 비중", "build", "%", 1],
  ["long", "롱패스 비중", "prog", "%", 1], ["fwd", "전방 패스 비중", "prog", "%", 1], ["tilt", "공격지역 패스 비중", "prog", "%", 1],
  ["shotpass", "패스 100회당 슈팅", "prog", "", 2], ["aerial", "공중 경합 비중", "prog", "%", 1],
  ["crossdep", "공격지역 패스 대비 크로스", "route", "%", 1], ["wide", "측면(풀백·윙어) 키패스 비중", "route", "%", 1],
  ["drib", "패스 100회당 드리블", "route", "", 2], ["box", "박스 안 슈팅 비중", "route", "%", 1],
  ["intens", "수비 행동(상대 점유 50% 환산)", "def", "회", 1], ["deep", "걷어내기·블록 비중", "def", "%", 1], ["height", "전방 수비 가담 지수", "def", "", 1],
  ["cbm", "센터백 출전 비중", "shape", "%", 1], ["stm", "스트라이커 출전 비중", "shape", "%", 1],
];
const GM_W = GM_F.map(f => 1 / GM_F.filter(g => g[2] === f[2]).length);
const GM_CACHE = {};
function gmSpace(lg) {
  if (GM_CACHE[lg.key]) return GM_CACHE[lg.key];
  const n = lg.teams.length;
  const stat = GM_F.map(([k]) => { const v = lg.teams.map(t => t.gm[k]); const mu = v.reduce((a, b) => a + b) / n;
    return [mu, Math.sqrt(v.reduce((a, b) => a + (b - mu) ** 2, 0) / n) || 1]; });
  const z = {}, x = {};
  lg.teams.forEach(t => {
    z[t.id] = GM_F.map(([k], j) => Math.max(-2.5, Math.min(2.5, (t.gm[k] - stat[j][0]) / stat[j][1])));
    x[t.id] = z[t.id].map((v, j) => v * Math.sqrt(GM_W[j]));
  });
  return (GM_CACHE[lg.key] = { z, x });
}
const gmZ = (lg, t, k) => gmSpace(lg).z[t.id][GM_F.findIndex(f => f[0] === k)];
// 원형 다이어그램 축: 국면 지수(여러 지표의 z 평균) 또는 단일 지표
const RADAR_ALL = [
  ["build", "짧은 빌드업", ["pass", "acc", "-gklong"]], ["prog", "직선 전진", ["long", "fwd", "tilt", "shotpass"]],
  ["crossdep", "크로스", ["crossdep"]], ["wide", "측면 창출", ["wide"]], ["drib", "드리블", ["drib"]], ["box", "박스 안 슈팅", ["box"]],
  ["defi", "수비 강도", ["intens", "-deep"]], ["height", "전방 수비 가담", ["height"]],
];
const RADAR = { k1: RADAR_ALL, k2: RADAR_ALL };
const radarVal = (lg, t, ks) => ks.reduce((s, k) => s + (k[0] === "-" ? -gmZ(lg, t, k.slice(1)) : gmZ(lg, t, k)), 0) / ks.length;
function teamPctl(lg, t, key) {
  const ks = RADAR_ALL.find(a => a[0] === key)[2];
  const vals = lg.teams.map(x => radarVal(lg, x, ks)).sort((a, b) => a - b), v = radarVal(lg, t, ks);
  return Math.round(vals.indexOf(v) / Math.max(vals.length - 1, 1) * 100);
}
// 유사도: 18개 지표 전체 공간(지도 두 축만이 아니라)에서의 가중 거리. 국면 5개 평균 제곱거리 d로 100·exp(−d/2).
function similarTeams(lg, t0) {
  const X = gmSpace(lg).x, nm = Object.keys(GM_MOM).length;
  return lg.teams.filter(t => t.id !== t0.id).map(t => {
    const d = X[t.id].reduce((s, v, j) => s + (v - X[t0.id][j]) ** 2, 0) / nm;
    return { t, s: 100 * Math.exp(-0.5 * d) };
  }).sort((a, b) => b.s - a.s);
}
// 데이터별 팀 순위: [키, 이름, 값, 소수, 그룹, 낮을수록 위(asc), 부호 있는 지표(signed)]
const TR_GROUPS = [["res", "성적·득실"], ["att", "공격"], ["def", "수비·점유"], ["fin", "구단 정보"]];
const gmOpt = (k, g) => { const f = GM_F.find(x => x[0] === k); return [`gm-${k}`, f[1], t => t.gm[k], f[4] || 1, g, false, false, f[3]]; };
const T_RANK_ALL = [
  ["pts", "승점", t => t.pts, 0, "res"], ["gd", "득실차", t => t.gf - t.ga, 0, "res", false, true], ["gf", "득점", t => t.gf, 0, "res"],
  ["ga", "실점(적은 순)", t => t.ga, 0, "res", true],
  ["xg90", "np-xG (90분당)", t => t.xg90, 2, "att"], ["poss", "볼 점유율", t => t.poss, 1, "def", false, false, "%"],
  ["shots", "경기당 슈팅", t => t.style.shots, 1, "att"], ["cross", "경기당 크로스", t => t.style.cross, 1, "att"],
  ["direct", "롱패스 비중", t => t.style.direct * 100, 1, "att", false, false, "%"], ["tilt", "공격지역 패스 비중", t => t.style.tilt, 1, "att", false, false, "%"],
  gmOpt("gklong", "att"), gmOpt("fwd", "att"), gmOpt("crossdep", "att"), gmOpt("wide", "att"),
  ["press", "경기당 볼 탈취", t => t.style.press, 1, "def"], gmOpt("intens", "def"), gmOpt("height", "def"), gmOpt("deep", "def"),
  ["att", "평균 관중", t => t.att, 0, "fin"], ["occ", "좌석 점유율", t => t.occ, 1, "fin", false, false, "%"], ["squadPv", "스쿼드 PV(억 원)", t => t.squadPv, 1, "fin"],
  ["pay", "2025 연봉 총액(억 원)", t => t.pay, 1, "fin"],
  ["avgAge", "평균 나이(낮은 순)", t => t.avgAge, 1, "fin", true], ["u23Share", "23세 이하 출전 비중", t => t.u23Share * 100, 0, "fin", false, false, "%"],
];
const T_RANK = { k1: T_RANK_ALL, k2: T_RANK_ALL };
const newTS = () => ({ rank: "pts", sel: null, cmp: null, mode: "pca", gx: "own", gy: "act", view: "card", type: "all", diff: "gap", lower: "k3", ovl: false, pos: "all", sort: "min", dir: -1 });
const TSTATE = { k1: newTS(), k2: newTS() };

function viewTeams(view, lg, tab, id) {
  const base = `#/${lg.key}/teams`;
  const ttl = { rank: `${lg.name} 팀 순위`, map: `${lg.name} 스타일 지도`, lower: "K3 · K4리그 순위" }[tab] || `${lg.name} ${lg.teams.length}개 구단`;
  view.innerHTML = pageHead(view, lg.key, `${lg.name} · 팀 분석`, ttl,
    tab === "map" ? "두 축의 위치와 18개 지표로 계산한 유사도 순서는 다를 수 있습니다." : tab === "lower" ? "세미프로 3·4부 리그 순위입니다." : "") +
    tabs([["list", "최종 순위", base], ["rank", "지표별 순위", `${base}/rank`], ["map", "스타일 지도", `${base}/map`],
      ...(lg.key === "k2" ? [["lower", "K3 · K4", `${base}/lower`]] : [])], tab) +
    `<div id="tv"></div>`;
  const box = $("#tv", view);
  if (tab === "rank") return teamRank(box, lg);
  if (tab === "map") return teamMap(box, lg, id);
  if (tab === "lower" && lg.key === "k2") return teamLower(box);
  teamList(box, lg);
}

function teamLower(box) {
  const S = TSTATE.k2;
  box.innerHTML = `<section class="card" style="margin-top:24px"><div class="card-h"><h2>K3 · K4리그</h2>
    <div class="seg" id="lw" style="margin-left:auto"><button data-v="k3">K3리그</button><button data-v="k4">K4리그</button></div></div>
    <div class="tbl-wrap" id="lwt"></div></section>`;
  const draw = () => {
    $$("#lw button", box).forEach(b => b.classList.toggle("on", b.dataset.v === S.lower));
    $("#lwt", box).innerHTML = lowerTable(D[S.lower], S.lower);
  };
  $$("#lw button", box).forEach(b => b.onclick = () => { S.lower = b.dataset.v; draw(); });
  draw();
}

function teamRank(box, lg) {
  const S = TSTATE[lg.key];
  const opts = T_RANK[lg.key];
  S.rank=opts.some(o=>o[0]===QS.get("metric"))?QS.get("metric"):"pts";
  box.innerHTML=`<section class="card"><div class="tr-groups">
    <div class="chips">${opts.filter(o=>["pts","gd","xg90","poss"].includes(o[0])).map(([k,l])=>`<button class="chip" data-v="${k}">${l}</button>`).join("")}</div>
    <select aria-label="팀 순위 지표">${TR_GROUPS.map(([g,gl])=>`<optgroup label="${gl}">${opts.filter(o=>o[4]===g).map(([k,l])=>selOpt(k,l,S.rank)).join("")}</optgroup>`).join("")}</select></div>
    <div id="tr-t"></div></section>`;
  const select=$("select",box);
  const draw=(save=true)=>{
    select.value=S.rank;
    if(save){setQuery({metric:S.rank});drawSubnav();}
    $$(".tr-groups .chip", box).forEach(c => c.classList.toggle("on", c.dataset.v === S.rank));
    const [k, l, f, d, g, asc, signed, u = ""] = opts.find(o => o[0] === S.rank);
    const list = lg.teams.filter(t => f(t) != null && !isNaN(f(t))).sort((a, b) => asc ? f(a) - f(b) : f(b) - f(a));
    const vals = list.map(f), avg = vals.reduce((a, b) => a + b, 0) / (vals.length || 1);
    const mn = signed ? Math.min(0, ...vals) : 0, mx = Math.max(0, ...vals), span = (mx - mn) || 1;
    const pos = v => (v - mn) / span * 100;
    const cell = (t) => {
      const v = f(t);
      if (signed) {
        const z = pos(0), x0 = pos(Math.min(0, v)), w = Math.abs(v) / span * 100;
        return `<div class="rbar"><i class="zero" style="left:${z}%"></i><span class="${v >= 0 ? "pos" : "neg"}" style="left:${x0}%;width:${Math.max(w, .6)}%"></span><i class="avg" style="left:${pos(avg)}%"></i></div>`;
      }
      return `<div class="rbar"><span style="left:0;width:${Math.max(pos(v), .6)}%;background:${chartColor(t.color)}"></span>${k==="pay"?"":`<i class="avg" style="left:${pos(avg)}%"></i>`}</div>`;
    };
    const val = v => signed ? fmt.sgn(v, d) : fmt.n(v, d) + u;
    const note=k==="pay"?`2025 지급액 공개 ${list.length}/${lg.teams.length}팀 · 당시 소속 표기 · 미수록 팀 제외`:
      (k==="pts"&&lg.key==="k1"?"파이널 구분 없는 승점순 · ":"")+(asc?"낮은 순 · ":"")+"동률은 최종 순위 우선 · 평균 "+val(avg)+
      (g!=="res"&&g!=="fin"&&lg.key==="k2"?" · PO 진출 4팀은 PO 포함":"");
    $("#tr-t",box).innerHTML=`<p class="meta" role="status">${note}</p>
      <table class="tbl tr-tbl"><thead><tr><th>${k==="pts"?"승점순":"순서"}</th><th>구단</th><th>최종 순위</th><th class="hide-sm"></th><th class="r">${esc(l)}</th></tr></thead><tbody>
      ${list.map((t,i)=>`<tr data-href="${tHref(t)}" class="link"><td>${i+1}</td><td><a href="${tHref(t)}">${teamTag(t.id)}</a> ${k==="pay"?t.payLeague:""}</td><td>${t.rank}위</td>
      <td class="hide-sm">${cell(t)}</td><td class="r num">${val(f(t))}</td></tr>`).join("")}</tbody></table>`;
    linkRows(box);
  };
  select.onchange=()=>{S.rank=select.value;draw();};
  $$(".tr-groups .chip", box).forEach(c => c.onclick = () => { S.rank = c.dataset.v; draw(); });
  draw(false);
}

// 국면별 게임모델 태그(빌드 단계 build_data.py gm_profile이 리그 안 z점수 ±0.5 기준으로 붙인다)
function gmProfile(t, u) {
  const row = (x, m) => { const g = x.gmTags.find(y => y.m === m); return `<b style="font-weight:500">${esc(g.v)}</b>${g.s ? `<small class="meta" style="display:block">${esc(g.s)}</small>` : ""}`; };
  return `<table class="tbl gm-prof"><tbody>${Object.entries(GM_MOM).map(([m, l]) => `<tr><td class="t2" style="width:84px">${l}</td><td>${row(t, m)}</td>${u ? `<td>${row(u, m)}</td>` : ""}</tr>`).join("")}</tbody></table>`;
}
// 지표 하나의 리그 안 백분위(0~100, 값이 클수록 높음)
function gmPct(lg, t, k) {
  const v = lg.teams.map(x => x.gm[k]).sort((a, b) => a - b), x = t.gm[k];
  let lo = 0; while (lo < v.length && v[lo] < x) lo++;
  let hi = lo; while (hi < v.length && v[hi] === x) hi++;
  return Math.round(((lo + hi - 1) / 2) / Math.max(v.length - 1, 1) * 100);
}
// 두 팀의 차이가 가장 큰 지표(z점수 기준)
function keyDiff(lg, a, b) {
  const za = gmSpace(lg).z[a.id], zb = gmSpace(lg).z[b.id];
  let j = 0; za.forEach((v, i) => { if (Math.abs(v - zb[i]) > Math.abs(za[j] - zb[j])) j = i; });
  const [k, l, , u, d] = GM_F[j];
  return { l, a: `${fmt.n(a.gm[k], d)}${u}`, b: `${fmt.n(b.gm[k], d)}${u}` };
}

// 지도 보기: 종합 PCA + 직관적 2축 프리셋 3개. 프리셋 축은 모두 공식 기록에서 바로 읽는 값이다.
// 게임모델 축 지수 4개. 모두 사이트 데이터(포털 공식 기록 + 게임모델 지표)의 리그 안 z점수 평균이다.
// 항목: [이름, 값 함수, 부호]. 부호가 -1이면 값이 작을수록 지수가 올라간다.
const GI_ITEM = {
  poss: ["점유율", t => t.poss], pass: ["경기당 패스", t => t.gm.pass], acc: ["패스 성공률", t => t.gm.acc], back: ["후방 패스 비중", t => t.gm.back],
  long: ["롱패스 비중", t => t.gm.long], gklong: ["GK 롱패스 비중", t => t.gm.gklong], aerial: ["공중 경합 비중", t => t.gm.aerial],
  fwd: ["전방 패스 비중", t => t.gm.fwd], tilt: ["공격지역 패스 비중", t => t.gm.tilt], shotpass: ["패스 100회당 슈팅", t => t.gm.shotpass],
  drib: ["패스 100회당 드리블", t => t.gm.drib], intens: ["수비 강도", t => t.gm.intens], height: ["전방 수비 가담", t => t.gm.height],
  deep: ["걷어내기·블록 비중", t => t.gm.deep], shots: ["경기당 슈팅", t => t.style.shots], xg: ["np-xG/90", t => t.xg90],
  press: ["경기당 볼 탈취", t => t.style.press],
};
const GI = {
  act: { n: "능동 · 수동", lo: "수동형", hi: "능동형", d: "공을 쥐고, 상대 진영을 차지하고, 높은 곳에서 적극적으로 되찾는 정도(공·수 10개 지표 통합)",
    items: [["poss", 1], ["pass", 1], ["tilt", 1], ["shots", 1], ["xg", 1], ["intens", 1], ["height", 1], ["deep", -1], ["long", -1], ["gklong", -1]] },
  own: { n: "소유 · 비소유", lo: "비소유", hi: "소유", d: "공을 오래 갖는 정도", items: [["poss", 1], ["pass", 1], ["acc", 1], ["back", 1]] },
  pass: { n: "숏패스 · 다이렉트", lo: "숏패스", hi: "다이렉트", d: "짧게 연결하는가, 길고 곧게 보내는가", items: [["long", 1], ["gklong", 1], ["aerial", 1], ["fwd", 1], ["acc", -1]] },
  tempo: { n: "템포", lo: "낮은 템포", hi: "높은 템포", d: "적은 패스로 빨리 전진·마무리하고, 공을 잃으면 곧바로 되찾으려는 정도",
    items: [["shotpass", 1], ["fwd", 1], ["drib", 1], ["intens", 1], ["press", 1], ["pass", -1]] },
};
const GI_CACHE = {};
function giVal(lg, key, t) {
  const ck = lg.key + key;
  if (!GI_CACHE[ck]) {
    const n = lg.teams.length, raw = {};
    const zs = GI[key].items.map(([k, sg]) => { const f = GI_ITEM[k][1], v = lg.teams.map(f), mu = v.reduce((a, b) => a + b) / n, sd = Math.sqrt(v.reduce((a, b) => a + (b - mu) ** 2, 0) / n) || 1; return x => sg * (f(x) - mu) / sd; });
    lg.teams.forEach(x => raw[x.id] = zs.reduce((s, z) => s + z(x), 0) / zs.length);
    const v = Object.values(raw), mu = v.reduce((a, b) => a + b) / n, sd = Math.sqrt(v.reduce((a, b) => a + (b - mu) ** 2, 0) / n) || 1;
    GI_CACHE[ck] = Object.fromEntries(Object.entries(raw).map(([k, x]) => [k, (x - mu) / sd]));
  }
  return GI_CACHE[ck][t.id];
}
const MAP_MODES = [
  ["pca", "종합 게임모델 (PCA)"],
  ["gi", "게임모델 축 선택"],
  ["poss", "점유율 × 공격지역 패스", { x: t => t.poss, y: t => t.gm.tilt, xl: ["점유율 낮음", "점유율 높음"], yl: ["공격지역 패스 적음", "공격지역 패스 많음"],
    q: ["저점유 · 전방 직행", "고점유 · 전방 장악", "저점유 · 후방 대기", "고점유 · 후방 순환"], fx: v => `${fmt.n(v, 1)}%`, fy: v => `${fmt.n(v, 1)}%`, xn: "점유율", yn: "공격지역 패스 비중" }],
  ["press", "수비 강도 × 전방 수비 가담", { x: t => t.gm.intens, y: t => t.gm.height, xl: ["수비 강도 낮음", "수비 강도 높음"], yl: ["수비 라인 중심", "전방부터 가담"],
    q: ["낮은 강도 · 전방 가담", "전방 압박형", "낮은 블록형", "후방 강수비형"], fx: v => `${fmt.n(v, 1)}회`, fy: v => fmt.n(v, 1), xn: "수비 행동(상대 점유 50% 환산)", yn: "전방 수비 가담 지수" }],
  ["xg", "np-xG/90 × 경기당 실점", { x: t => t.xg90, y: t => -t.ga / t.p, xl: ["np-xG 낮음", "np-xG 높음"], yl: ["실점 많음", "실점 적음"],
    q: ["수비 우위형", "공수 우위", "공수 열세", "공격 우위형"], fx: v => fmt.n(v, 2), fy: v => fmt.n(-v, 2), xn: "np-xG (90분당)", yn: "경기당 실점" }],
];
const GM_SHORT = { pass: "패스", acc: "패스 성공", gklong: "GK 롱킥", back: "후방 패스", long: "롱패스", fwd: "전방 패스", tilt: "공격지역 패스",
  shotpass: "슈팅 전환", aerial: "공중 경합", crossdep: "크로스", wide: "측면 창출", drib: "드리블", box: "박스 슈팅", intens: "수비 강도",
  deep: "걷어내기", height: "전방 수비", cbm: "센터백", stm: "스트라이커" };

function gmScatter({ pts, sel, cmp, near, sims, axisL, quad, cx, cy, w = 760, hgt = 480 }) {
  const pad = { l: 26, r: 26, t: 46, b: 46 };
  const xs = pts.map(p => p.x), ys = pts.map(p => p.y);
  const x0 = Math.min(...xs, cx), x1 = Math.max(...xs, cx), y0 = Math.min(...ys, cy), y1 = Math.max(...ys, cy);
  const xr = (x1 - x0) || 1, yr = (y1 - y0) || 1;
  const X = v => pad.l + 18 + (v - x0) / xr * (w - pad.l - pad.r - 96);
  const Y = v => hgt - pad.b - 14 - (v - y0) / yr * (hgt - pad.t - pad.b - 28);
  pts.forEach(p => { p.sx = X(p.x); p.sy = Y(p.y); p.col = chartColor(p.c); });
  const CX = X(cx), CY = Y(cy);
  let g = `<rect x="${pad.l}" y="${pad.t}" width="${w - pad.l - pad.r}" height="${hgt - pad.t - pad.b}" class="map-frame"/>`;
  g += `<line class="cross" x1="${pad.l}" x2="${w - pad.r}" y1="${CY}" y2="${CY}"/><line class="cross" y1="${pad.t}" y2="${hgt - pad.b}" x1="${CX}" x2="${CX}"/>`;
  // 사분면 워터마크: [좌상, 우상, 좌하, 우하]
  const qp = [[pad.l + 10, pad.t + 20, "start"], [w - pad.r - 10, pad.t + 20, "end"], [pad.l + 10, hgt - pad.b - 10, "start"], [w - pad.r - 10, hgt - pad.b - 10, "end"]];
  const two = w < 600;   // 좁은 화면은 두 줄로
  quad.forEach((s, i) => {
    const parts = two ? s.split(" · ") : [s], up = i >= 2 && parts.length > 1 ? -14 : 0;
    g += `<text class="quad" x="${qp[i][0]}" y="${qp[i][1] + up}" text-anchor="${qp[i][2]}">${parts.map((t, j) => `<tspan x="${qp[i][0]}" dy="${j ? 14 : 0}">${esc(t)}</tspan>`).join("")}</text>`;
  });
  // 축 방향 라벨(테두리 바깥 띠)
  g += `<text class="axl" transform="translate(${w - pad.r + 16} ${CY}) rotate(90)" text-anchor="middle">${esc(axisL.r)} →</text>`;
  g += `<text class="axl" transform="translate(${pad.l - 10} ${CY}) rotate(-90)" text-anchor="middle">← ${esc(axisL.l)}</text>`;
  g += `<text class="axl" x="${CX}" y="${pad.t - 12}" text-anchor="middle">↑ ${esc(axisL.t)}</text>`;
  g += `<text class="axl" x="${CX}" y="${hgt - pad.b + 22}" text-anchor="middle">↓ ${esc(axisL.b)}</text>`;
  if (axisL.yn) g += `<text class="axt" x="${pad.l}" y="14">세로축 · ${esc(axisL.yn)}</text>`;
  if (axisL.xn) g += `<text class="axt" x="${w - pad.r}" y="${hgt - 6}" text-anchor="end">가로축 · ${esc(axisL.xn)}</text>`;
  // 연결선 + 유사도 배지
  const ps = pts.find(p => p.id === sel);
  const linkIds = [...new Set([...near, cmp])].filter(id => id !== sel);
  const badgeBoxes = [];
  linkIds.forEach(id => {
    const o = pts.find(p => p.id === id), s = sims.find(r => r.t.id === id);
    const on = id === cmp;
    g += `<line x1="${ps.sx}" y1="${ps.sy}" x2="${o.sx}" y2="${o.sy}" stroke="${o.col}" stroke-opacity="${on ? .95 : .5}" stroke-width="${on ? 2.2 : 1.4}" stroke-dasharray="${on ? "6 4" : "3 4"}"/>`;
    // 배지가 다른 점 위에 놓이면 선을 따라 조금 옮긴다
    let mx = 0, my = 0;
    for (const f of [.5, .38, .62, .28, .72]) {
      mx = ps.sx + (o.sx - ps.sx) * f; my = ps.sy + (o.sy - ps.sy) * f;
      if (!pts.some(q => Math.abs(q.sx - mx) < q.r + 16 && Math.abs(q.sy - my) < q.r + 11) && !badgeBoxes.some(b => Math.abs(b.x + 15 - mx) < 30 && Math.abs(b.y + 10 - my) < 20)) break;
    }
    badgeBoxes.push({ x: mx - 15, y: my - 10, w: 30, h: 20 });
    g += `<g class="badge${on ? " on" : ""}"><rect x="${mx - 15}" y="${my - 10}" width="30" height="20" rx="10" style="stroke:${o.col}"/><text x="${mx}" y="${my + 4}" text-anchor="middle">${fmt.n(s.s, 0)}</text></g>`;
  });
  // 라벨 겹침 회피: 이미 놓인 라벨 상자와 겹치면 위/아래/왼쪽으로 옮긴다
  const boxes = [...pts.map(p => ({ x: p.sx - p.r - 1, y: p.sy - p.r - 1, w: 2 * p.r + 2, h: 2 * p.r + 2 })), ...badgeBoxes];
  const hit = (a) => a.x < pad.l + 2 || a.x + a.w > w - pad.r - 2 || a.y < pad.t + 2 || a.y + a.h > hgt - pad.b - 2 || boxes.some(b => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y);
  const order = pts.slice().sort((a, b) => (b.id === sel) - (a.id === sel) || (b.id === cmp) - (a.id === cmp) || a.sy - b.sy);
  order.forEach(p => {
    const tw = [...p.label].length * 12 + 4;
    const cand = [[p.r + 5, 4, "start"], [p.r + 5, -10, "start"], [p.r + 5, 17, "start"], [-p.r - 5, 4, "end"], [-tw / 2 + 0, -p.r - 6, "mid"], [-tw / 2, p.r + 15, "mid"], [p.r + 5, -22, "start"], [p.r + 5, 29, "start"]];
    let pick = cand[0];
    for (const c of cand) {
      const bx = c[2] === "end" ? p.sx + c[0] - tw : c[2] === "mid" ? p.sx - tw / 2 : p.sx + c[0];
      const bb = { x: bx, y: p.sy + c[1] - 11, w: tw, h: 14 };
      if (!hit(bb)) { pick = c; boxes.push(bb); break; }
    }
    p.lx = pick[2] === "mid" ? p.sx : p.sx + pick[0]; p.ly = p.sy + pick[1]; p.la = pick[2] === "mid" ? "middle" : pick[2];
  });
  const dots = pts.slice().sort((a, b) => (a.id === sel || a.id === cmp) - (b.id === sel || b.id === cmp) || b.dim - a.dim).map(p => `<g class="pt map-pt${p.id === sel ? " sel" : ""}${p.id === cmp ? " cmp" : ""}" data-id="${p.id}" tabindex="0">
      ${p.id === sel ? `<circle cx="${p.sx}" cy="${p.sy}" r="${p.r + 7}" fill="none" stroke="${p.col}" stroke-width="2"/>` : ""}
      ${p.id === cmp ? `<circle cx="${p.sx}" cy="${p.sy}" r="${p.r + 6}" fill="none" stroke="${p.col}" stroke-width="1.6" stroke-dasharray="3 3"/>` : ""}
      <circle cx="${p.sx}" cy="${p.sy}" r="${p.r}" fill="${p.col}" fill-opacity="${p.dim ? .45 : 1}" stroke="rgba(255,255,255,0.38)" stroke-width="1.2"/>
      <circle cx="${p.sx}" cy="${p.sy}" r="${p.r + 4}" fill="transparent"/>
      <text class="lbl" x="${p.lx}" y="${p.ly}" text-anchor="${p.la}" fill-opacity="${p.dim ? .6 : 1}">${esc(p.label)}</text></g>`).join("");
  return `<svg class="chart gm-map" viewBox="0 0 ${w} ${hgt}" width="100%" role="img" aria-label="유사 게임모델 지도">${g}${dots}</svg>`;
}

function teamMap(box, lg, id) {
  const S = TSTATE[lg.key];
  if (id && T[id] && lg.teams.includes(T[id])) { if (S.sel !== id) S.cmp = null; S.sel = id; }
  if (!S.sel || !lg.teams.find(t => t.id === S.sel)) { S.sel = lg.teams[0].id; S.cmp = null; }
  const t0 = T[S.sel];
  const sims = similarTeams(lg, t0);
  if (!S.cmp || S.cmp === S.sel || !lg.teams.find(t => t.id === S.cmp)) S.cmp = sims[0].t.id;
  const axes = RADAR[lg.key];
  box.innerHTML = `
  <section class="grid g-map" style="margin-top:24px">
    <div class="card map-card">
      <div class="card-h map-h"><h2>게임모델 좌표</h2>
        <div class="map-ctl"><label class="field inline"><span>기준 팀</span>
          <select id="tm-s">${lg.teams.map(t => `<option value="${t.id}" ${t.id === t0.id ? "selected" : ""}>${esc(t.ko)}</option>`).join("")}</select></label>
          <a class="btn sm" href="${tHref(t0)}">${esc(t0.short)} 상세 →</a></div></div>
      ${(()=>{
        const near=sims[0].t, gap=keyDiff(lg,t0,near);
        const close=GM_F.slice().sort(([a],[b])=>{
          const z=gmSpace(lg).z, dist=k=>Math.abs(z[t0.id][k]-z[near.id][k]);
          return dist(GM_F.findIndex(f=>f[0]===a))-dist(GM_F.findIndex(f=>f[0]===b));
        })[0];
        return `<p class="lead">가장 닮은 팀 ${near.short} · ${Math.round(sims[0].s)}점</p>
        <p class="meta">${t0.short} / ${near.short} · 공통점은 ${close[1]} (${fmt.n(t0.gm[close[0]],close[4])}${close[3]} / ${fmt.n(near.gm[close[0]],close[4])}${close[3]}), 차이는 ${gap.l} (${gap.a} / ${gap.b})</p>`;
      })()}
      <div class="seg seg-wrap" id="tm-mode">${MAP_MODES.filter(([k])=>k!=="xg"||lg.key==="k1").map(([k, l]) => `<button data-v="${k}">${esc(l)}</button>`).join("")}</div>
      <div class="gi-ctl" id="tm-gi" hidden>
        <label class="field inline"><span>가로축</span><select id="tm-gx">${Object.entries(GI).map(([k, g]) => `<option value="${k}">${g.lo} ↔ ${g.hi}</option>`).join("")}</select></label>
        <label class="field inline"><span>세로축</span><select id="tm-gy">${Object.entries(GI).map(([k, g]) => `<option value="${k}">${g.lo} ↔ ${g.hi}</option>`).join("")}</select></label>
        <button class="btn xs" id="tm-gswap" type="button">축 바꾸기 ⇄</button>
      </div>
      <div class="map-stage"><div id="tm-plot"></div><div class="map-tip" id="tm-tip" hidden></div></div>
      <p class="note" id="tm-note" style="margin-top:8px"></p>
      <details><summary>전체 팀 유사도와 가장 큰 차이</summary>
      ${sims.map(({t,s})=>{
        const diff=keyDiff(lg,t0,t);
        return `<a class="data-link" href="${tHref(t)}"><div>${t.ko}<small>${diff.l} · ${t0.short} ${diff.a} / ${t.short} ${diff.b}</small></div><strong>${Math.round(s)}점</strong></a>`;
      }).join("")}</details>
    </div>
    <div class="card">
      <div class="card-h"><h2>${esc(t0.short)} 게임모델</h2><span class="meta">${esc(t0.model || "")}</span></div>
      ${gmProfile(t0)}
      <div class="card-h" style="margin-top:20px"><h2>닮은 팀</h2><span class="meta">행을 누르면 비교 팀이 바뀝니다</span></div>
      <div id="tm-sims"></div>
    </div>
  </section>
  <section class="grid g-2" style="margin-top:16px">
    <div class="card">
      <div class="card-h"><h2>원형 다이어그램</h2><span class="meta">게임모델 축 · 리그 안 백분위</span></div>
      <div id="tm-radar"></div>
    </div>
    <div class="card">
      <div class="card-h"><h2>핵심 차이 지표</h2><div class="seg" id="tm-diff" style="margin-left:auto"><button data-v="gap">차이 큰 순</button><button data-v="mom">국면별</button></div></div>
      <div id="tm-cmp"></div>
    </div>
  </section>`;

  const drawPlot = () => {
    $$("#tm-mode button", box).forEach(b => b.classList.toggle("on", b.dataset.v === S.mode));
    $("#tm-gi", box).hidden = S.mode !== "gi";
    const near = sims.slice(0, 3).map(s => s.t.id);
    const mode = MAP_MODES.find(m => m[0] === S.mode);
    let xy, axisL, quad, cx = 0, cy = 0, note;
    if (S.mode === "pca") {
      const sp = gmSpace(lg), pc = pca2(lg.teams.map(t => sp.x[t.id]), false);
      xy = pc.xy;
      const ld = pc.comps.map(u => GM_F.map((f, j) => [f[0], u[j]]).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 2));
      const side = (l, s) => l.map(([k, v]) => `${GM_SHORT[k]}${v * s > 0 ? "↑" : "↓"}`).join(" ");
      axisL = { r: side(ld[0], 1), l: side(ld[0], -1), t: side(ld[1], 1), b: side(ld[1], -1), xn: `주성분 1 (설명력 ${Math.round(pc.ev[0] * 100)}%)`, yn: `주성분 2 (${Math.round(pc.ev[1] * 100)}%)` };
      const one = (c, s) => { const [k, v] = ld[c][0]; return `${GM_SHORT[k]} ${v * s > 0 ? "많음" : "적음"}`; };
      quad = [`${one(0, -1)} · ${one(1, 1)}`, `${one(0, 1)} · ${one(1, 1)}`, `${one(0, -1)} · ${one(1, -1)}`, `${one(0, 1)} · ${one(1, -1)}`];
      note = `가로축 설명력 ${Math.round(pc.ev[0] * 100)}%, 세로축 ${Math.round(pc.ev[1] * 100)}%. 두 축이 게임모델 지표 18개 차이의 ${Math.round((pc.ev[0] + pc.ev[1]) * 100)}%를 설명합니다. 가운데 십자선은 리그 평균입니다. 유사도 배지는 지도 두 축이 아니라 18개 지표 전체로 계산합니다.`;
    } else if (S.mode === "gi") {
      if (S.gx === S.gy) S.gy = Object.keys(GI).find(k => k !== S.gx);
      const gx = GI[S.gx], gy = GI[S.gy];
      $("#tm-gx", box).value = S.gx; $("#tm-gy", box).value = S.gy;
      xy = lg.teams.map(t => [giVal(lg, S.gx, t), giVal(lg, S.gy, t)]);
      axisL = { r: gx.hi, l: gx.lo, t: gy.hi, b: gy.lo, xn: `${gx.lo} ↔ ${gx.hi}`, yn: `${gy.lo} ↔ ${gy.hi}` };
      quad = [`${gx.lo} · ${gy.hi}`, `${gx.hi} · ${gy.hi}`, `${gx.lo} · ${gy.lo}`, `${gx.hi} · ${gy.lo}`];
      const its = g => g.items.map(([k, sg]) => `${GI_ITEM[k][0]}${sg < 0 ? "(역)" : ""}`).join(", ");
      note = `가로축 ${gx.lo} ↔ ${gx.hi}: ${gx.d}. 지표 ${its(gx)}. 세로축 ${gy.lo} ↔ ${gy.hi}: ${gy.d}. 지표 ${its(gy)}. 각 지표를 ${lg.name} 안 z점수로 바꿔 평균한 값이며 십자선(0)이 리그 평균입니다. (역)은 값이 작을수록 오른쪽·위쪽입니다.`;
    } else {
      const m = mode[2];
      xy = lg.teams.map(t => [m.x(t), m.y(t)]);
      cx = xy.reduce((s, p) => s + p[0], 0) / xy.length; cy = xy.reduce((s, p) => s + p[1], 0) / xy.length;
      axisL = { r: m.xl[1], l: m.xl[0], t: m.yl[1], b: m.yl[0], xn: m.xn, yn: m.yn };
      quad = m.q;
      note = `가로축 ${m.xn}, 세로축 ${m.yn}. 십자선은 리그 평균(${m.fx(cx)}, ${m.fy(cy)})입니다.${S.mode === "press" ? " 이벤트 위치 데이터가 없어 PPDA·수비 라인 높이 대신 공식 기록으로 계산한 수비 강도와 전방 수비 가담 지수를 씁니다." : ""} 유사도 배지는 18개 게임모델 지표 전체로 계산합니다.`;
    }
    const pts = lg.teams.map((t, i) => ({ id: t.id, x: xy[i][0], y: xy[i][1], c: t.color, label: t.short, r: t.id === t0.id ? 9 : t.id === S.cmp ? 8 : 7,
      dim: t.id !== t0.id && t.id !== S.cmp && !near.includes(t.id) }));
    const narrow = box.clientWidth < 640;
    $("#tm-plot", box).innerHTML = gmScatter({ pts, sel: t0.id, cmp: S.cmp, near, sims, axisL, quad, cx, cy, w: narrow ? 400 : 760, hgt: narrow ? 460 : 480 });
    $("#tm-note", box).textContent = note;
    const tip = $("#tm-tip", box), stage = $(".map-stage", box);
    $$(".map-pt", box).forEach(g => {
      const t = T[g.dataset.id];
      const show = () => {
        const s = sims.find(r => r.t.id === t.id), kd = t.id === t0.id ? null : keyDiff(lg, t0, t);
        tip.innerHTML = `<b style="color:${chartColor(t.color)}">${esc(t.ko)}</b><span class="meta">${t.rank}위 · ${esc(t.form)}</span>
          <p>${esc(t.model || "")}</p>${s ? `<div class="tip-row"><span>${esc(t0.short)}와 유사도</span><b>${fmt.n(s.s, 0)}</b></div>` : `<div class="tip-row"><span>기준 팀</span></div>`}
          ${kd ? `<div class="tip-row"><span>가장 큰 차이 · ${esc(kd.l)}</span><b>${esc(kd.a)} vs ${esc(kd.b)}</b></div>` : ""}
          ${t.id !== t0.id ? `<small class="meta">눌러서 비교 팀으로</small>` : ""}`;
        tip.hidden = false;
        const r = g.querySelector("circle:not([fill=transparent])").getBoundingClientRect(), sb = stage.getBoundingClientRect();
        let x = r.left - sb.left + r.width / 2 + 14, y = r.top - sb.top - 8;
        if (x + 240 > sb.width) x = r.left - sb.left - 254;
        tip.style.left = `${Math.max(4, x)}px`; tip.style.top = `${Math.max(4, Math.min(y, sb.height - tip.offsetHeight - 4))}px`;
      };
      g.addEventListener("mouseenter", show); g.addEventListener("focus", show);
      g.addEventListener("mouseleave", () => tip.hidden = true); g.addEventListener("blur", () => tip.hidden = true);
      g.addEventListener("click", () => { if (t.id !== t0.id) { S.cmp = t.id; drawAll(); } });
      g.addEventListener("keydown", e => { if (e.key === "Enter" && t.id !== t0.id) { S.cmp = t.id; drawAll(); } });
    });
  };
  const drawSide = () => {
    $("#tm-sims", box).innerHTML = sims.slice(0, 6).map((r, i) => `<div class="sim-item sim-row${r.t.id === S.cmp ? " on" : ""}" data-id="${r.t.id}" role="button" tabindex="0">
        <span class="rank-n">${i + 1}</span><div class="pname"><b>${teamTag(r.t.id)}</b><small>${esc(r.t.model || `${r.t.rank}위 · 승점 ${r.t.pts}`)}</small></div>${bar(r.s, 100, chartColor(r.t.color))}<span class="sim-score" style="color:${chartColor(r.t.color)}">${fmt.n(r.s, 0)}</span>
        <a class="btn xs" href="#/${lg.key}/teams/map/${r.t.id}" title="${esc(r.t.short)}를 기준 팀으로">기준으로</a></div>`).join("");
    $$("#tm-sims .sim-row", box).forEach(el => {
      el.onclick = e => { if (e.target.closest("a")) return; S.cmp = el.dataset.id; drawAll(); };
      el.onkeydown = e => { if (e.key === "Enter" && !e.target.closest("a")) { S.cmp = el.dataset.id; drawAll(); } };
    });
  };
  const drawCmp = () => {
    const u = T[S.cmp], s = sims.find(r => r.t.id === u.id);
    const [ca, cb] = pairColors(t0.color, u.color);
    $("#tm-radar", box).innerHTML = radar(axes.map(a => a[1]), [{ c: ca, v: axes.map(a => teamPctl(lg, t0, a[0])) }, { c: cb, v: axes.map(a => teamPctl(lg, u, a[0])) }]) +
      legend([[ca, `${t0.short} (기준)`], [cb, `${u.short} (비교 · 유사도 ${fmt.n(s.s, 0)})`]]);
    $$("#tm-diff button", box).forEach(b => b.classList.toggle("on", b.dataset.v === S.diff));
    const rows = GM_F.map(([k, l, m, un, d]) => { const pa = gmPct(lg, t0, k), pb = gmPct(lg, u, k); return { k, l, m, a: `${fmt.n(t0.gm[k], d)}${un}`, b: `${fmt.n(u.gm[k], d)}${un}`, diff: pa - pb }; });
    const row = r => `<div class="dv-row"><span class="dv-l">${esc(r.l)}</span><span class="dv-v">${esc(r.a)}</span>
      <div class="dv-bar"><i class="z"></i>${r.diff > 0 ? `<span style="right:50%;width:${r.diff / 2}%;background:${ca}"></span>` : r.diff < 0 ? `<span style="left:50%;width:${-r.diff / 2}%;background:${cb}"></span>` : ""}</div>
      <span class="dv-v r">${esc(r.b)}</span></div>`;
    const list = S.diff === "gap" ? rows.slice().sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff)).slice(0, 10)
      : rows;
    $("#tm-cmp", box).innerHTML = `<div class="dv-head"><span></span><b style="color:${ca}">${esc(t0.short)}</b><span class="meta">← 백분위 차이 →</span><b class="r" style="color:${cb}">${esc(u.short)}</b></div>` +
      (S.diff === "gap" ? list.map(row).join("") : Object.entries(GM_MOM).map(([m, ml]) => `<div class="dv-grp">${ml}</div>` + list.filter(r => r.m === m).map(row).join("")).join("")) +
      `<p class="note" style="margin-top:10px">막대는 두 팀의 리그 안 백분위 차이입니다. 왼쪽으로 길면 ${esc(t0.short)}, 오른쪽으로 길면 ${esc(u.short)}의 값이 더 큽니다.${S.diff === "gap" ? " 차이가 큰 10개 지표만 보여 줍니다." : ""}</p>`;
  };
  const drawAll = () => { drawPlot(); drawSide(); drawCmp(); };
  $("#tm-s", box).onchange = e => go(`#/${lg.key}/teams/map/${e.target.value}`);
  $$("#tm-mode button", box).forEach(b => b.onclick = () => { S.mode = b.dataset.v; drawPlot(); });
  $("#tm-gx", box).onchange = e => { S.gx = e.target.value; if (S.gx === S.gy) S.gy = Object.keys(GI).find(k => k !== S.gx); drawPlot(); };
  $("#tm-gy", box).onchange = e => { S.gy = e.target.value; if (S.gy === S.gx) S.gx = Object.keys(GI).find(k => k !== S.gy); drawPlot(); };
  $("#tm-gswap", box).onclick = () => { [S.gx, S.gy] = [S.gy, S.gx]; drawPlot(); };
  $$("#tm-diff button", box).forEach(b => b.onclick = () => { S.diff = b.dataset.v; drawCmp(); });
  drawAll();
}

function viewTeam(view, lg, id) {
  const t = T[id];
  if (!t || !lg.teams.includes(t)) { view.innerHTML = `<div class="empty">팀을 찾을 수 없습니다.</div>`; return; }
  const S = TSTATE[lg.key];
  const axes = RADAR[lg.key];
  const sims = similarTeams(lg, t).slice(0, 4);
  const top = sims[0].t;
  const radarCard = `<div class="card">
      <div class="card-h"><h2>원형 다이어그램</h2><label class="switch" title="닮은 팀 1위 겹쳐 보기"><input type="checkbox" id="tt-ovl" ${S.ovl ? "checked" : ""}><span class="sw-track"></span><span class="sw-l">닮은 팀 1위 겹쳐 보기</span></label></div>
      <div id="tt-radar"></div>
    </div>`;
  const simCard = `<div class="card"><div class="card-h"><h2>닮은 팀</h2><a class="more" href="#/${lg.key}/teams/map/${t.id}">좌표에서 보기</a></div>
      ${sims.map((r, i) => `<a class="sim-item" href="${tHref(r.t)}" style="grid-template-columns:28px minmax(0,1fr) 48px"><span class="rank-n">${i + 1}</span><div class="pname"><b>${teamTag(r.t.id)}</b><small>${esc(r.t.model || `${r.t.rank}위 · 승점 ${r.t.pts}`)}</small></div><span class="sim-score" style="color:${chartColor(r.t.color)}">${fmt.n(r.s, 0)}</span></a>`).join("")}</div>`;

  const roster = ALL.filter(p => p.team === id);
  const sv = (x, key) => key === "poss" ? x.poss : key === "xg90" ? x.xg90 : x.gm[key];
  // [라벨, 키, 단위, 낮을수록 좋음, 추정 여부, 소수 자릿수, 표시 배율, 국면]
  const styleRows = [
    ["볼 점유율", "poss", "%", false, false, 1, 1, ""], ["np-xG (90분당)", "xg90", "", false, false, 2, 1, ""],
    ...GM_F.map(([key, l, m, u, d]) => [l, key, u, false, false, d, 1, m]),
  ].map(([l, key, u, inv, est, d, mul, m]) => {
    const vals = lg.teams.map(x => sv(x, key)), v = sv(t, key);
    const lo = Math.min(...vals), hi = Math.max(...vals);
    const rank = vals.slice().sort((a, b) => inv ? a - b : b - a).indexOf(v) + 1;
    return { l, u, est, d, m, avg:vals.reduce((a,b)=>a+b,0)/vals.length, v: v * mul, frac: hi > lo ? (inv ? hi - v : v - lo) / (hi - lo) : .5, rank };
  });
  const occ = t.occ != null ? t.occ : t.att && t.cap ? t.att / t.cap * 100 : null;
  document.title=t.ko+" · K리그 컬러스";
  const desc={SEO:"측면에서 기회를 만들고 박스 안에서 마무리했다.",GWN:"중앙을 좁혀 지키고 김대원의 세트피스로 기회를 만들었다.",ULS:"이동경이 빠르게 공격을 이어 주고 야고가 마무리했다.",GWJ:"후방에서 짧은 패스로 풀어 갔지만 76골을 내줬다."};
  const attack={"박스 안 마무리":"페널티 박스 안까지 공을 가져가 슈팅했다.","측면 창출":"측면에서 동료에게 슈팅 기회를 만들어 줬다.","중앙 창출":"중앙에서 슈팅 기회를 만들었다.","드리블 돌파":"드리블로 수비를 벗겨내며 전진했다.","중거리 슈팅":"박스 밖에서도 자주 슈팅을 시도했다.","크로스 루트":"측면에서 크로스로 박스 안을 공략했다."};
  const summary=desc[id]||attack[t.gmTags[2].v.split(" · ")[0]]||"특정 공격 경로에 치우치지 않고 기회를 만들었다.";
  const proof=t.gmTags[2].v.split(" · ")[0];
  const support={"크로스 루트":["크로스 비중","crossdep"],"측면 창출":["측면 키패스 비중","wide"],"드리블 돌파":["패스 100회당 드리블","drib"],"중앙 창출":["측면 키패스 비중","wide"]}[proof]||["박스 안 슈팅 비중","box"];
  const po=t.p!==t.xgP;
  const rosterAll=roster.filter(p=>current.includes(p));
  const shortList=ids=>ids.map(pid=>P[pid]).map(p=>item(p,"",fmt.n(p.clubMin)+"분","· "+ageText(p))).join("");
  view.innerHTML=`<section class="card spotlight">
    <div class="context"><a href="#/${lg.key}/teams">← ${lg.name}</a><span>2026 최종</span></div>
    <div class="title-pair"><h1>${esc(t.ko)}</h1><strong>${t.rank}위 · ${t.pts}점</strong></div>
    <p>${t.p}경기　${t.w}승 ${t.d}무 ${t.l}패　·　${t.gf}득점 ${t.ga}실점 (${fmt.sgn(t.gf-t.ga)})</p>
    <p class="meta">${esc(t.manager)} 감독 · ${t.form} ${t.note?" · "+esc(t.note):""}</p>
    <div class="lead">${summary}</div>
    ${proofs([["볼 점유율",fmt.n(t.poss,1)+"%"],[support[0],fmt.n(t.gm[support[1]],1)+(support[1]==="drib"?"회":"%")],["시즌 np-xG",fmt.n(t.xg,2)]])}
    <p class="meta">포털 기록 · ${po?"PO 포함 ":""}${t.xgP}경기 · np-xG는 PK 제외 기대득점</p>
    <div class="links">${jumpButton("tactics","전술 기록 보기")}<a class="btn sm" href="#/${lg.key}/teams/map/${id}">닮은 팀 비교</a>${jumpButton("squad","선수단")}${jumpButton("club-info","구단 정보")}</div>
  </section>
  <div class="team-columns">
    <section class="card" id="squad"><div class="card-h"><h2 data-qa="roster-heading">선수단</h2>
      <select aria-label="선수단 정렬" id="roster-sort">${[["clubMin","구단 출전시간"],["apps","경기 수"],["g","득점"],["a","도움"],["q","시즌 모델 평점"],["pv","시즌 PV"]].map(([k,l])=>selOpt(k,l,S.sort)).join("")}</select></div>
      <div class="chips" id="tt-pos">${["all","GK","DF","MF","FW"].map(k=>`<button class="chip" data-v="${k}">${k==="all"?"전체":k}</button>`).join("")}</div>
      <p class="meta">현 소속 · 구단별 정규 기록${po?" · 출전시간은 PO 포함":""}</p>
      <div id="roster-body"></div></section>
    <div class="team-aside">
      <details id="tactics" class="card reveal"><summary>전술 기록 · 기본 2개와 전술 18개</summary>
        <h3>${esc(t.model)}</h3><p class="prose">${esc(t.modelText)}</p>
        ${gmProfile(t)}
        <p class="meta">90분 이상 출전 기록 기반 · ${po?"PO 포함 ":""}${t.xgP}경기 · 높은 값부터 순서대로 표시</p>
        <div class="measure header"><span>지표</span><span>구단</span><span>리그 평균</span><span>순위</span></div>
        ${styleRows.map((r,i)=>`${r.m&&r.m!==styleRows[i-1].m?`<h3>${GM_MOM[r.m]}</h3>`:""}<div class="measure"><span>${r.l}</span><b>${fmt.n(r.v,r.d)}${r.u}</b><span>${fmt.n(r.avg,r.d)}${r.u}</span><span>${r.rank}위</span></div>`).join("")}
        <a class="more" href="#/sources">단위와 출처 →</a></details>
      <section class="card lineup"><div class="card-h"><h2>출전시간 기준 11명</h2><span class="meta">${t.form}</span></div>
        <p class="meta">현 소속 선수의 구단 출장 시간 기준${po?" · PO 포함":""} · 실제 선발과 다를 수 있습니다.</p>${pitchXI(t)}
        <details><summary>명단으로 보기</summary>${shortList(t.xi.map(x=>x.pid))}</details>
        <details><summary>핵심 선수와 유망주</summary><p class="meta">시즌 모델 평점에서 6.5를 뺀 값 × 구단 출전시간</p>${shortList(t.key)}
        <p class="meta">24세 이하 · 구단 300분 이상 · PV순</p>${shortList(t.prospects)||"해당 선수 없음"}</details></section>
      ${simCard}${radarCard}
      <details id="club-info" class="card reveal"><summary>구단 정보와 재정</summary>
        ${facts([["연고 · 홈구장",esc(t.city)+" · "+esc(t.stadium)],["창단 · 운영",esc(t.founded)+" · "+esc(t.owner)],["평균 관중",fmt.n(t.att)+"명"],["좌석 점유율",fmt.n(occ,1)+"%"],["출전시간 가중 평균 나이",fmt.n(t.avgAge,1)+"세 · "+t.ageSample+"개 기록"],["23세 이하 출전 비중",fmt.n(t.u23Share*100)+"%"],["2025 연봉 총액",t.pay?fmt.won(t.pay)+" 원 · "+t.payLeague+" 소속":esc(t.payNote)],["스쿼드 PV",fmt.won(t.squadPv)+" 원 · 현 소속 기준"]])}
        ${t.budget?`<p class="meta">운영비는 연봉 비중 ${t.owner.includes("기업")?60:55}%를 가정하면 약 ${fmt.won(t.budget)} 원입니다. 실제 결산 금액은 확인되지 않았습니다.</p>`:""}
      </details>
    </div>
  </div>`;
  let shown=history.state?.rosterN||30;
  if(S.sort==="min")S.sort="clubMin";
  const drawRoster=()=>{
    $$("#tt-pos button",view).forEach(b=>{b.classList.toggle("on",b.dataset.v===S.pos);b.setAttribute("aria-pressed",b.dataset.v===S.pos);});
    const list=rosterAll.filter(p=>S.pos==="all"||p.group===S.pos);
    const val=p=>["apps","g","a"].includes(S.sort)?p.club?.[S.sort]:(p.identityReview&&["q","pv"].includes(S.sort)?null:p[S.sort]);
    list.sort((a,b)=>(val(b)??-1)-(val(a)??-1));
    $("#roster-body",view).innerHTML=list.slice(0,shown).map(p=>{
      const r=p.club, v=val(p);
      const unit={g:"골",a:"도움",apps:"경기",q:"점",pv:"억",clubMin:"분"}[S.sort];
      return `<a class="roster-item" href="${pHref(p)}"><div><b>${esc(p.ko)}</b> <span class="meta">${p.role}</span>
      <small>${r?(p.role==="GK"&&p.real.cs!=null&&!p.split?`${r.apps}경기 · 무실점 ${p.real.cs}경기`:counts(r)):"정규 기록 미확인"}${p.split&&!p.identityReview?` · 시즌 ${p.regular.g}골`:""}${S.sort!=="clubMin"?" · "+fmt.n(p.clubMin)+"분":""}</small></div>
      <strong>${v==null?"–":fmt.n(v,S.sort==="q"?2:S.sort==="pv"?1:0)+unit+(p.est.includes("min")&&S.sort==="clubMin"?" 추정":"")}</strong></a>`;
    }).join("")+(list.length>shown?'<button class="btn more-list">선수 더 보기</button>':"");
    const next=$(".more-list",view);
    if(next) next.onclick=()=>{shown+=30;history.replaceState({...history.state,rosterN:shown},"");drawRoster();};
  };
  $("#roster-sort",view).onchange=e=>{S.sort=e.target.value;drawRoster();};
  $$("#tt-pos button",view).forEach(b=>b.onclick=()=>{S.pos=b.dataset.v;drawRoster();});
  drawRoster();


  const drawRadar = () => {
    const ser = [{ c: "rgba(255,255,255,.55)", v: axes.map(() => 50), dash: true }, { c: t.color, v: axes.map(a => teamPctl(lg, t, a[0])) }];
    const [ca, cb] = pairColors(t.color, top.color);
    ser[1].c = ca;
    if (S.ovl) ser.push({ c: cb, v: axes.map(a => teamPctl(lg, top, a[0])) });
    $("#tt-radar", view).innerHTML = radar(axes.map(a => a[1]), ser) +
      legend([[ca, t.short], ["rgba(255,255,255,.55)", "백분위 50 기준선"], ...(S.ovl ? [[cb, `${top.short} (닮은 팀 1위 · ${fmt.n(sims[0].s, 0)})`]] : [])]) +
      `<p class="note" style="margin-top:8px">${lg.name} ${lg.teams.length}팀 중 백분위입니다.</p>`;
  };
  $("#tt-ovl", view).onchange = e => { S.ovl = e.target.checked; drawRadar(); };
  drawRadar();
}
const PITCH_LAY = {
  "4-4-2": [[50, 92], [12, 70], [37, 77], [63, 77], [88, 70], [12, 43], [37, 51], [63, 51], [88, 43], [34, 17], [66, 17]],
  "4-2-3-1": [[50, 92], [12, 70], [37, 77], [63, 77], [88, 70], [34, 55], [66, 55], [14, 32], [50, 35], [86, 32], [50, 12]],
  "4-3-3": [[50, 92], [12, 70], [37, 77], [63, 77], [88, 70], [50, 57], [27, 43], [73, 43], [16, 20], [50, 12], [84, 20]],
  "3-4-3": [[50, 92], [26, 76], [50, 78], [74, 76], [10, 52], [37, 54], [63, 54], [90, 52], [18, 24], [50, 14], [82, 24]],
  "3-5-2": [[50, 92], [26, 76], [50, 78], [74, 76], [10, 50], [32, 52], [50, 58], [68, 52], [90, 50], [36, 18], [64, 18]],
  "4-1-4-1": [[50, 92], [12, 70], [37, 77], [63, 77], [88, 70], [50, 60], [12, 40], [37, 44], [63, 44], [88, 40], [50, 14]],
  "3-4-2-1": [[50, 92], [26, 76], [50, 78], [74, 76], [10, 52], [37, 56], [63, 56], [90, 52], [34, 32], [66, 32], [50, 13]],
  "4-4-1-1": [[50, 92], [12, 70], [37, 77], [63, 77], [88, 70], [12, 46], [37, 54], [63, 54], [88, 46], [50, 32], [50, 13]],
  "5-3-2": [[50, 92], [8, 64], [28, 76], [50, 79], [72, 76], [92, 64], [27, 48], [50, 54], [73, 48], [36, 18], [64, 18]],
};
function pitchXI(t) {
  const lay = PITCH_LAY[t.form] || PITCH_LAY["4-4-2"];
  const xg=p=>p.identityReview?null:p.real?.xg;
  return `<div class="pitch-wrap">
    <svg viewBox="0 0 68 80" preserveAspectRatio="none" aria-hidden="true">
      <rect x=".5" y=".5" width="67" height="79" rx="2" fill="#07130c" stroke="rgba(26,255,156,.55)"/>
      <line x1=".5" y1="40" x2="67.5" y2="40" stroke="rgba(26,255,156,.35)"/>
      <circle cx="34" cy="40" r="7" fill="none" stroke="rgba(26,255,156,.35)"/>
      <rect x="16" y=".5" width="36" height="12" fill="none" stroke="rgba(26,255,156,.35)"/>
      <rect x="16" y="67.5" width="36" height="12" fill="none" stroke="rgba(26,255,156,.35)"/>
    </svg>
    ${t.xi.map((x, i) => { const player=P[x.pid], p=player&&{...player,min:player.clubMin,g:player.club?.g??"–",a:player.club?.a??"–"}; if (!p) return ""; const [lx, ly] = lay[i] || [50, 50]; return `
      <a class="pl" href="${pHref(p)}" style="left:${lx}%;top:${ly}%;--tc:${chartColor(t.color)}">
        <span class="dotp">${esc(p.no || "")}</span><b>${esc(p.ko)}</b><small>${fmt.n(p.min)}분</small>
        <span class="pop ${ly < 40 ? "below" : ""} ${lx < 25 ? "al" : lx > 75 ? "ar" : ""}" role="tooltip"><b>${esc(p.ko)} · ${esc(p.roleKo)}</b>
          <span><i>출전시간</i>${fmt.n(p.min)}분</span><span><i>골 · 도움</i>${p.g} · ${p.a}</span>
          <span><i>시즌 np-xG</i>${xg(p) != null ? fmt.n(xg(p), 1) : "–"}</span><span><i>시즌 모델 평점</i>${p.identityReview?"–":fmt.n(p.q, 2)}</span>
          <span><i>ADIDAS POINT</i>${!p.identityReview && p.ap != null ? fmt.n(p.ap) : "–"}</span></span></a>`; }).join("")}
  </div>`;
}

function proofs(entries){
  return `<div class="proofs">${entries.filter(x=>x[1]!=null&&x[1]!=="–").map(([k,v])=>`<div><small>${k}</small><b>${v}</b></div>`).join("")}</div>`;
}
function facts(rows){
  return `<dl class="facts-list">${rows.map(([k,v])=>`<div><dt>${k}</dt><dd>${v}</dd></div>`).join("")}</dl>`;
}
function comparisonChart(a,b){
  const keys=records(a).filter(([k])=>pct(a,k)!=null&&(!b||pct(b,k)!=null));
  const groups=a.role==="GK"?keys.map(([k,l])=>[l,[k]]):["att","pas","def","sp"].map(g=>[GROUPS[g][0],keys.filter(m=>m[3]===g).map(x=>x[0])]).filter(x=>x[1].length);
  if(groups.length<3)return '<p class="meta">비교 가능한 백분위가 부족합니다.</p>';
  const colors=["var(--ser-a)","var(--ser-b)"];
  const players=b?[a,b]:[a];
  const series=players.map((p,i)=>({c:colors[i],v:groups.map(([,ks])=>ks.reduce((s,k)=>s+pct(p,k),0)/ks.length)}));
  return radar(groups.map(x=>x[0]),series,320)+legend(players.map((p,i)=>[colors[i],p.ko]))+
    `<p class="meta">리그·포지션별 백분위 · ${groups.map(([label],i)=>label+" "+series.map(s=>Math.round(s.v[i])).join(" / ")).join(" · ")}</p>`;
}
function recordDetails(p){
  const rows=records(p);
  const label=p.group==="GK"?"골키퍼":{FW:"공격수",MF:"미드필더",DF:"수비수"}[p.group];
  return `<p class="meta">${leagueName(p)} ${label} · 600분 이상 · 보유자만 비교합니다. 동률은 중간 순위이며 ↓는 낮을수록 좋은 지표입니다.</p>
    <p class="meta">${scope(p)} · 포털 제공 및 기록 환산. 성공률은 시도 수에 따라 평균 쪽으로 보정합니다. ${p.postseason&&p.role==="GK"?"무실점·실점은 정규리그 기준입니다.":""}</p>
    ${p.real.xgMinutes?`<p class="explain">np-xG · 포털 제공 ${metricValue(p,"xg90")} · 기대득점 표 기준 ${fmt.n(p.real.xgMinutes)}분으로, 일반 출전시간과 다를 수 있습니다. PK 제외 득점 ÷ np-xG는 누계 1.00 이상만 산출합니다.</p>`:""}
    <div class="measure header"><span>지표</span><span>기록</span><span>백분위</span><span>대상</span></div>
    ${Object.keys(GROUPS).map(g=>{
      const fields=rows.filter(r=>r[3]===g);
      if(!fields.length)return "";
      return `<h3>${GROUPS[g][0]}</h3>${fields.map(([k,l])=>{
        const pc=pct(p,k),val=measure(p,k);
        const why=k==="fin"&&p.real.xg!=null&&p.real.xg<1?"기준 미달":k==="ga90"&&p.postseason?"범위 차이":"미집계";
        return `<div class="measure"><span>${l}${isRev(p,k)?" ↓":""}</span><b>${val==null?why:metricValue(p,k)}</b><span class="percent" style="--level:${pc??0}%;--ink:${pctColor(pc)}">${pc??"–"}</span><span>${distribution(p,k).length}명</span></div>`;
      }).join("")}`;
    }).join("")}
    <p class="meta">${!p.identityReview&&p.ap!=null?`ADIDAS POINT ${fmt.n(p.ap)}점 · 공격 ${fmt.n(p.apAtt)} / 패스 ${fmt.n(p.apPas)} / 수비 ${fmt.n(p.apDef)}`:"ADIDAS POINT 미집계"}${!p.identityReview&&p.yc!=null?` · 경고 ${p.yc} / 퇴장 ${p.rc}`:""}</p>
    <a class="more" href="#/sources">출처와 산출 기준 →</a>`;
}
function viewPlayer(view,lg,id){
  const p=P[id];
  if(!p || lgOf(p)!==lg){view.innerHTML='<p class="empty">선수 기록을 찾을 수 없습니다.</p>';return;}
  if(p.mergedInto&&!p.identityReview)return viewPlayer(view,lg,p.mergedInto);
  const t=T[p.team],gk=p.role==="GK", b=p.pvb,r=p.regular,po=p.postseason;
  document.title=p.ko+" · "+t.short+" · K리그 컬러스";
  const m=k=>metricValue(p,k);
  const xg=measure(p,"xg90")==null?null:fmt.n(p.real.xg,2);
  const evidence=!r||p.identityReview?[]:gk?[["실점",p.real.ga],["롱패스 성공률",m("gkl")],["패스 성공",m("acp90")]]:
    p.group==="DF"?[["공중 경합 승률",m("aer")],["차단",m("cut90")],["전진 패스",m("prg90")]]:
    [p.group==="FW"?["슈팅",m("sh90")]:["키패스",m("cc90")],["PK 제외 득점",xg?p.real.npg:null],["np-xG (PK 제외)",xg]];
  const sims=R.recommend(p).slice(0,5);
  const known=!p.identityReview;
  view.innerHTML=`<section class="card spotlight">
    <div class="context"><a href="${tHref(t)}">← ${esc(t.ko)}</a><span>${lg.name} · 2026</span></div>
    <div class="title-pair"><h1>${esc(p.ko)}</h1><span>${p.no?esc(p.no)+"번 · ":""}${esc(p.roleKo)} (${p.role})</span></div>
    <p class="meta">${[known?psub(p):"",ageText(p),known&&p.height?p.height+"cm":"",p.loan,p.own?"원소속 "+p.own:"",known?p.left:""].filter(Boolean).map(esc).join(" · ")}</p>
    <div class="title-pair performance"><span>정규리그 ${r?r.apps+"경기":"미확인"}${!po&&r?" · "+minsText(p):""}</span>
    <strong data-qa="season-ga">${!r?"기록 확인 중":gk?`무실점 ${p.real.cs??"–"}경기`:`${r.g}골 ${r.a}도움`}</strong></div>
    ${gk&&r?`<p class="meta">정규리그 ${r.g}골 ${r.a}도움</p>`:""}
    ${po?`<p>PO ${counts(po)} · 출전시간 ${minsText(p)} (PO 포함)</p>`:""}
    ${p.split&&known?`<div class="split">${p.split.map(x=>`<a href="${tHref(T[x.team])}">${teamTag(x.team)} ${counts(x.regular)} · ${fmt.n(x.min)}분${po&&x.team===p.team?" (PO 포함)":""}</a>`).join("")}</div>`:""}
    ${p.other?`<p class="meta">리그별 별도 집계 · ${p.other.map(x=>`<a class="more" href="${pHref(P[x.id])}">${leagueName(x)} ${T[x.team].short} 기록 →</a>`).join("")}</p>`:""}
    ${!known?'<p class="explain">수원과 용인의 동명 기록을 분리했습니다. 개인 식별이 필요한 세부 비교와 가치는 보류합니다.</p>':""}
    ${po?`<p class="meta">세부 기록은 PO 포함${gk?" · 실점과 무실점은 정규리그 기준":""}</p>`:""}
    ${proofs(evidence)}
    ${p.min<600||isEst(p,"min")?'<p class="meta">출전시간 600분 미만 또는 추정 · 백분위 제외</p>':""}
    <div class="links">${jumpButton("all-stats","전체 기록 보기")}${known&&r?moreLink(p,"비교·대체 선수 찾기"):""}</div>
  </section>
  <details id="all-stats" class="card reveal"><summary>시즌 전체 기록과 백분위</summary>
    ${po?`<p>PO 포함 ${r.apps+po.apps}경기 · ${r.g+po.g}골 ${r.a+po.a}도움</p>`:""}
    ${known&&r?recordDetails(p):"확인된 정규 기록 외의 지표는 대조가 끝난 뒤 제공합니다."}</details>
  ${known?`<section class="grid g-2">
    <div class="card"><div class="card-h"><h2>구단 보유가치 PV</h2><strong class="price">${fmt.won(p.pv)} 원</strong></div>
      <p class="meta">모델 추정 · ${p.contract}년 계약 만료 가정${po?" · PO 포함":""}${p.pvAtFloor?" · 하한 적용":""}</p>
      ${!p.left?`<a class="data-link" href="#/value/kpv?open=${encodeURIComponent(id)}">이적료 추정 보기 →</a>`:""}
      <details><summary>PV 계산 근거와 연봉 가정</summary>
      ${facts([["모델 평점",fmt.n(p.q,2)],["사용가치",fmt.won(b.uv)],["교환가치",fmt.won(b.ev)],["성장 옵션",fmt.won(b.op)],["추정 범위",fmt.won(p.pvLo)+" ~ "+fmt.won(p.pvHi)],["개인 연봉 추정",p.wage!=null?fmt.won(p.wage):"근거 부족"]])}
      <p class="meta">사용·교환 각 50% + 성장 옵션 · 기여 승점 ${b.par}점 · 연간 기여 ${b.annual}억 원 · 계약 계수 ${b.cf} · 시장 배수 ${b.mult} · 모형 나이 ${fmt.n(p.age,1)}세. 연봉은 2025 구단 총액의 82%를 평점·출전시간·국적·나이로 배분한 추정치입니다.</p>
      <a class="more" href="#/value/pv?method=1">전체 산정 기준 →</a></details></div>
    <div class="card"><div class="card-h"><h2>유사 선수</h2><a class="more" href="#/scout/compare/${p.id}?mode=style">스타일 비교 →</a></div>
      <p class="meta">스타일 기준 · 두 리그 400분 이상</p>
      ${sims.map(({p:x,score},i)=>item(x,i+1,Math.round(score)+"점")).join("")||"공통 기록 부족"}</div>
    </section>
    <details class="card reveal"><summary>포지션별 강점 비교</summary>${comparisonChart(p)}</details>
    <details class="card reveal"><summary>모델 추정 지표</summary>
      <p class="prose">${gk?"선방률·실점 방지·선방·공중볼 처리·스위퍼·이동거리는 실측 자료가 없어 개인 수치와 비교를 보류합니다.":"피지컬과 오프더볼 8개 항목은 추적 자료가 없어 선수별 수치와 순위를 보류합니다."}</p>
      ${r&&!gk&&p.mReal.includes("cc90")&&p.m.xa90!=null?`<p>자체 추정 xA ${fmt.n(p.m.xa90,2)} /90분 · 키패스와 도움 기반</p><p class="meta">키패스/90 × 0.1 × 60% + 도움 × 90 ÷ 출전 분(최소 300) × 0.85 × 40%. 공개 비교에서 제외합니다.</p>`:""}</details>`:""}`;
}


const SCOUT=Object.create(null);
const searchPool=season.filter(p=>!p.other||p.currentId===p.id);
const roleOpts=[["all","전체 포지션"],["DF","수비수"],["MF","미드필더"],["FW","공격수"],...ROLES];
const leagues=[["all","두 리그"],["K1","K리그1"],["K2","K리그2"]];
const options=(pairs,k)=>pairs.map(([v,l])=>selOpt(v,l,k)).join("");
const selectBox=(key,label,html)=>`<label class="field"><span>${label}</span><select id="f-${key}">${html}</select></label>`;
const numberBox=(key,label,v)=>`<label class="field"><span>${label}</span><input class="inp" id="f-${key}" type="number" min="0" placeholder="제한 없음" value="${v||""}"></label>`;
const matchRole=(p,role)=>role==="all"||p.group===role||p.role===role;
const basic=[["g","득점"],["a","도움"],["ga","공격 포인트"],["apps","출전 경기"],["min","출전시간"],["ap","ADIDAS POINT"],["pv","PV · 모델"],["q","모델 평점"]];
function metricOptions(gk,key){
  const defs=R.definitions[gk?"gk":"field"];
  return Object.entries(GROUPS).map(([g,[label]])=>{
    const opts=defs.filter(x=>x[3]===g).map(([k,l,u,,rev])=>selOpt(k,l+" ("+u+")"+(rev?" ↓":""),key)).join("");
    return opts?`<optgroup label="${label}">${opts}</optgroup>`:"";
  }).join("");
}
function directory(view,lg,mode){
  const stats=!!lg,rank=mode==="rank",advanced=mode==="filter";
  const title=(stats?lg.name+" ":"")+({list:"선수 목록",rank:"선수 순위",filter:"조건으로 선수 찾기",search:"선수·구단 검색"})[mode];
  const F={q:QS.get("q")||"",lg:lg?lg.key.toUpperCase():QS.get("lg")||"all",role:QS.get("role")||"all",
    team:QS.get("team")||"",min:paramNum("min",advanced?600:0),metric:QS.get("metric")||(rank?"g":"min"),
    age:paramNum("age"),pv:paramNum("pv"),nat:QS.get("nat")||"all",sort:QS.get("sort")||"desc"};
  if(!roleOpts.some(r=>r[0]===F.role))F.role="all";
  if(!leagues.some(r=>r[0]===F.lg))F.lg="all";
  if(F.team&&(!T[F.team]||F.lg!=="all"&&T[F.team].league!==F.lg))F.team="";
  if(rank)F.q="";
  if(!advanced){F.nat="all";F.age=F.pv=0;}
  if(!advanced&&!rank){F.metric="min";F.min=0;}
  const checks=advanced?QS.getAll("test").map(s=>s.split(":")).filter(([k,v])=>R.definitions[F.role==="GK"?"gk":"field"].some(m=>m[0]===k)&&+v>=0&&+v<=100).slice(0,8):[];
  let n=history.state?.limit||30;
  const base=lg?"#/"+lg.key+"/players":"";
  const teams=()=>[["","전체 구단"],...D.teams.filter(t=>F.lg==="all"||t.league===F.lg).map(t=>[t.id,t.short])];
  const metrics=()=>options(basic,F.metric)+metricOptions(F.role==="GK",F.metric);
  const minOpts=[[0,"전체 출전"],[400,"400분 이상"],[600,"600분 이상"],[900,"900분 이상"],[1800,"1,800분 이상"]];
  if(!minOpts.some(([k])=>k===F.min))F.min=minOpts[0][0];
  const sortField=selectBox("metric",rank?"순위 지표":"정렬 기준",metrics());
  view.innerHTML=pageHead(view,"","",""+title,"")+(stats?tabs([["list","선수 목록",base],["rank","지표별 순위",base+"/rank"]],mode):"")+
    `<section class="card browse"><div class="controls">
      ${!stats?selectBox("lg","리그",options(leagues,F.lg)):""}
      ${rank?"":`<label class="field"><span>이름 또는 구단</span><input class="inp" id="f-q" type="search" placeholder="이름·영문·약칭" value="${esc(F.q)}"></label>`}
      ${selectBox("team","구단",options(teams(),F.team))}
      ${selectBox("role","포지션",options(roleOpts,F.role))}
      ${rank||advanced?selectBox("min","표본",options(minOpts,F.min))+sortField:""}
      ${advanced?numberBox("age","최대 나이",F.age)+numberBox("pv","최대 PV(억 원)",F.pv)+selectBox("nat","국적",options([["all","전체"],["kr","한국"],["abroad","외국"]],F.nat)):""}
    </div>
    ${advanced?`<div class="conditions"></div><div class="links"><button class="btn sm" id="add-condition">+ 백분위 조건</button><button class="btn sm" id="reset-filter">초기화</button></div>
    <p class="meta">백분위는 리그·포지션 그룹별 600분 이상 기준입니다. 추가한 조건을 모두 만족하는 선수만 표시합니다.</p>`:""}
    <div role="status" class="meta feedback"></div><div class="links">
    ${!advanced&&!rank?`<a id="advanced" class="more" href="#/scout/filter">스카우팅 조건 검색 →</a>`:""}
    ${rank||advanced?'<button type="button" class="btn sm" id="dir"></button>':""}</div>
    <div id="clubs-found"></div><div class="card-h"><h2 id="count" aria-live="polite"></h2><span class="meta" id="label"></span></div>
    <p class="meta" id="criterion"></p><div id="directory-results"></div></section>`;
  const control=k=>$("#f-"+k,view);
  const results=$("#directory-results",view);
  function draw(save=true){
    const gk=F.role==="GK",k=F.metric;
    const def=R.definitions[gk?"gk":"field"].find(m=>m[0]===k);
    const valid=basic.some(m=>m[0]===k)||def;
    if(!valid){F.metric="min";if(control("metric"))control("metric").value=F.metric;return draw(save);}
    const official=rank&&stats&&["g","a","ga"].includes(k)&&!F.min&&!F.team&&F.role==="all"&&F.sort==="desc";
    const label=def?def[1]:basic.find(m=>m[0]===k)[1];
    const value=p=>{
      if(def)return (p.role==="GK")===gk?measure(p,k):null;
      if(k==="ga")return p.regular?p.regular.g+p.regular.a:null;
      if(k==="min")return isEst(p,"min")?null:p.identityReview?p.clubMin:p.min;
      if(["g","a","apps"].includes(k))return p.regular?.[k];
      return p.identityReview?null:p[k];
    };
    const source=stats?season:current;
    const q=F.q.trim();
    let list=source.filter(p=>(F.lg==="all"||F.lg===p.league)&&(!F.team||F.team===p.team)&&matchRole(p,F.role)&&(!q||matching(p,q))
    &&(!F.min||(!isEst(p,"min")&&(p.identityReview?p.clubMin:p.min)>=F.min))
    &&(!F.age||(p.ageYears!=null&&p.ageYears<=F.age))&&(!F.pv||(!p.identityReview&&p.pv<=F.pv))
    &&(F.nat==="all"||(F.nat==="kr"?p.nat==="KOR":!["KOR","?"].includes(p.nat)))
    &&checks.every(([key,v])=> (pct(p,key)??-1)>=Number(v)) && (!(rank||advanced)||value(p)!=null));
    const dir=(def?.[4]?1:-1)*(F.sort==="asc"?-1:1);
    list.sort((a,b)=>{
      if(official){
        const byRank=(a.officialOrder?.[k]??999)-(b.officialOrder?.[k]??999);
        if(byRank)return byRank;
      }
      return dir*((value(a)??0)-(value(b)??0)) || a.id.localeCompare(b.id,"ko");
    });
    if(save){
      const q=new URLSearchParams();
      for(const [key,v] of Object.entries(F))if(!(key==="lg"&&stats)&&v!==""&&v!=="all"&&(v||key==="min"))q.set(key,v);
      checks.forEach(([k,v])=>q.append("test",k+":"+v));
      QS=q;
      history.replaceState({...history.state,limit:n},"",location.hash.split("?")[0]+"?"+q);
      activeHash=location.hash;drawSubnav();
    }
    if($("#advanced",view))$("#advanced",view).href="#/scout/filter?"+new URLSearchParams({lg:F.lg,team:F.team,role:F.role,q:F.q});
    $("#clubs-found",view).innerHTML=mode==="search"&&q?D.teams.filter(t=>(F.lg==="all"||F.lg===t.league)&&[t.ko,t.en,t.short].some(v=>v.toLowerCase().includes(q.toLowerCase()))).map(t=>`<a class="data-link" href="${tHref(t)}">${teamTag(t.id)} 구단 보기 →</a>`).join(""):"";
    $("#count",view).textContent=`${list.length}개 중 ${Math.min(n,list.length)}개`;
    $("#label",view).textContent=label;
    if($("#dir",view))$("#dir",view).textContent=dir===1?"낮은 순 ↑":"높은 순 ↓";
    $("#criterion",view).textContent=(official?"정규리그 · 연맹 상위 30명은 공식 순서, 이후 수록 기록순":stats?"시즌 기록 · 이적자는 리그 합계":"현 소속 기준 · 리그 간 이적 중복 제외")+
      (def||k==="min"?" · PO 출전자는 해당 경기 포함":"")+(k==="xg90"?" · 포털 제공 90분당":"")+(k==="fin"?" · 누계 np-xG 1.00 이상":"")+(k==="pv"?" · 0.3억 표시 구간은 순위 생략":"");
    results.innerHTML=list.slice(0,n).map((p,i)=>{
      const v=value(p);
      const f=def?metricValue(p,k):k==="pv"?fmt.won(v):k==="min"?minsText(p):fmt.n(v,k==="q"?2:0)+({g:"골",a:"도움",apps:"경기",ga:"개"}[k]||"");
      const number=k==="pv"?(v===.3?"–":list.findIndex(x=>x.pv===v)+1):official&&p.officialRank?.[k]||i+1;
      const meta="· "+(k==="min"?ageText(p):minsText(p))+(p.postseason?" · 분/지표 PO 포함":"")+(p.left&&!p.identityReview?" · 이적":"");
      return item(p,number,f,meta,!stats&&!p.identityReview?moreLink(p):"");
    }).join("")||'<p class="empty">일치하는 선수가 없습니다. 조건을 줄여 보세요.</p>';
    if(n<list.length){
      results.insertAdjacentHTML("beforeend",`<button class="btn more-list">더 보기 · ${list.length-n}개 남음</button>`);
      $(".more-list",results).onclick=()=>{const idx=n;n+=30;draw();$$(".person-line a:first-of-type",results)[idx]?.focus({preventScroll:true});};
    }
  }
  const change=()=>{n=30;draw();};
  const drawConditions=()=>{
    if(!advanced)return;
    const el=$(".conditions",view);
    el.innerHTML=checks.map(([k,v],i)=>`<div class="condition"><select aria-label="조건 ${i+1} 지표">${metricOptions(F.role==="GK",k)}</select><label><input class="inp" value="${Number(v)}" aria-label="최소 백분위" type="number" min="0" max="100"> 이상</label><button class="btn sm">제거</button></div>`).join("");
    $$(".condition",el).forEach((r,i)=>{
      $("button",r).onclick=()=>{checks.splice(i,1);drawConditions();change();};
      $("select",r).onchange=e=>{checks[i][0]=e.target.value;change();};
      $("input",r).onchange=e=>{e.target.value=checks[i][1]=Math.min(100,Math.max(0,+e.target.value));change();};
    });
    $("#add-condition",view).disabled=checks.length>=8;
  };
  if(advanced){
    $("#add-condition",view).onclick=()=>{checks.push([F.role==="GK"?"csp":"cc90",70]);drawConditions();change();};
    $("#reset-filter",view).onclick=()=>{QS=new URLSearchParams();history.replaceState(null,"","#/scout/filter");route();};
  }
  if(rank||advanced)$("#dir",view).onclick=()=>{F.sort=F.sort==="asc"?"desc":"asc";change();};
  for(const k of Object.keys(F)){
    const el=control(k);
    if(!el)continue;
    el.oninput=()=>{
      const wasGK=F.role==="GK";
      F[k]=typeof F[k]==="number"?Math.max(0,+el.value):el.value;
      if(k==="lg"){F.team="";control("team").innerHTML=options(teams(),"");}
      if(k==="role"&&wasGK!==(F.role==="GK")){
        checks.length=0;
        F.metric=rank?(wasGK?"g":"cs"):"min";
        if(control("metric"))control("metric").innerHTML=metrics();
        $(".feedback",view).textContent="포지션에 맞게 지표를 바꾸고 이전 세부 조건을 해제했습니다.";
        drawConditions();
      }
      if(k==="metric")F.sort="desc";
      change();
    };
  }
  drawConditions();draw(false);
}
function viewPlayers(view,lg,tab){directory(view,lg,tab==="rank"?"rank":"list");}
for(const key of ["search","filter","rank"])SCOUT[key]=view=>directory(view,null,key);


SCOUT.compare=(view,id)=>{
  const selected=P[id];
  const A=selected?.mergedInto&&!selected.identityReview?P[selected.mergedInto]:selected||pvList[0];
  const defaults=R.defaults(A);
  const weights={...defaults};
  for(const k in weights)weights[k]=Math.round(paramNum("w"+k,weights[k],3)*2)/2;
  const opts={mode:QS.get("mode")==="style"?"style":"transfer",weights,
    lg:leagues.some(([v])=>v===QS.get("lg"))?QS.get("lg"):"all",maxAge:paramNum("age"),maxPv:paramNum("pv")};
  let chosen=P[QS.get("b")];
  if(chosen?.mergedInto&&!chosen.identityReview)chosen=P[chosen.mergedInto];
  if(chosen&&R.same(A,chosen))chosen=null;
  const describe=p=>`${p.ko} · ${T[p.team].short} · ${p.role}`;
  const picker=(k,title)=>`<div class="picker"><label class="field"><span>${title}</span><input id="c-${k}" autocomplete="off" class="inp" type="search" placeholder="이름·구단 검색"></label><div hidden class="pick-options"></div></div>`;
  view.innerHTML=pageHead(view,"","","선수 비교","")+
    `<section class="card compare-tools">
      <div class="pair-select">${picker("a","기준 선수")}<button class="btn sm" id="swap" aria-label="두 선수 바꾸기">⇄</button>${picker("b","직접 비교")}</div>
      <div class="controls">
        <div class="field"><span>추천 기준</span><div class="seg" id="s-mode"><button data-v="transfer">이적 대체</button><button data-v="style">스타일</button></div></div>
        ${selectBox("league","후보 리그",options(leagues,opts.lg))}
        ${numberBox("budget","최대 PV(억 원)",opts.maxPv)}${numberBox("age","최대 나이",opts.maxAge)}
      </div>
      <p id="mode-help" class="meta"></p>
      <details id="s-w"><summary>영역별 가중치와 계산 방식</summary>
        <div class="weights">${Object.keys(weights).map(k=>`<label>${k==="pas"&&A.role==="GK"?"배급":GROUPS[k][0]} <output id="out-${k}">${weights[k]}</output><input type="range" min="0" max="3" step=".5" data-key="${k}" value="${weights[k]}"></label>`).join("")}</div>
        <button class="btn sm" id="default-w">가중치 초기화</button>
        <p class="meta">각 영역에서 두 선수의 표준점수 차이 제곱을 평균낸 뒤 가중치를 적용합니다. 필드 선수의 세트피스 가중치는 기본 0입니다. 공통 지표가 활성 영역마다 절반 이상, 전체 70% 이상일 때 계산합니다. 0인 영역은 제외합니다. 유사도는 영입 성공 확률을 뜻하지 않습니다.</p>
        <a class="more" href="#/sources">공식 및 변경 내용 →</a>
      </details></section>
    <div class="compare-grid">
      <section class="card picks"><div class="card-h"><h2>추천 후보</h2><span class="meta" id="s-cnt" aria-live="polite"></span></div><div id="s-list"></div></section>
      <section class="card" id="c-rows" aria-live="polite"></section>
    </div>`;
  const field=k=>$("#c-"+k,view);
  const write=()=>{
    const params={b:chosen?.id,mode:opts.mode,lg:opts.lg,age:opts.maxAge||"",pv:opts.maxPv||""};
    for(const k in weights)if(weights[k]!==defaults[k])params["w"+k]=weights[k];
    setQuery(params);
    activeHash=location.hash;
  };
  const changeA=(p,b)=>{
    write();
    const q=new URLSearchParams(location.hash.split("?")[1]||"");
    const peer=b||chosen;
    if(peer&&!R.same(peer,p))q.set("b",peer.id);else q.delete("b");
    if(R.group(A)!==R.group(p))Object.keys(weights).forEach(k=>q.delete("w"+k));
    const href="#/scout/compare/"+p.id+"?"+q;
    go(href);
  };
  function draw(save=true){
    const results=R.recommend(A,opts);
    const best=results.slice(0,15);
    const B=chosen||best[0]?.p;
    const hit=chosen&&results.find(r=>r.p===chosen);
    const result=chosen?(hit||R.score(A,chosen,opts)):best[0];
    const transfer=opts.mode==="transfer";
    const mode=transfer?"이적 대체":"스타일";
    $("#mode-help",view).textContent=(transfer?"같은 역할 · 다른 팀 · 기존 모델 평점과 PV 반영":"공개 기록과 환산 지표만 비교 · 평점·PV 제외")+" · 400분 이상 · PO 출전자 세부 기록은 PO 포함";
    $$("#s-mode button",view).forEach(el=>{
      el.classList.toggle("on",el.dataset.v===opts.mode);el.setAttribute("aria-pressed",el.dataset.v===opts.mode);
    });
    field("a").value=describe(A);
    field("b").value=B?describe(B):"";
    for(const k of ["a","b"])field(k).defaultValue=field(k).value;
    $("#swap",view).disabled=!B;
    $("#swap",view).onclick=()=>changeA(B,A);
    $("#s-cnt",view).textContent=`${results.length}명 중 ${best.length}명`;
    $("#s-list",view).innerHTML=best.map(({p,score},i)=>`<div data-qa="candidate" class="candidate ${B===p?"selected":""}">
      <button type="button" data-id="${p.id}" aria-pressed="${B===p}">
       <span class="rank-n">${i+1}</span><span><b data-qa="candidate-name">${esc(p.ko)}</b><small>${teamTag(p.team)} · ${p.role} · PV ${fmt.won(p.pv)}</small></span>
       <strong class="sim-score" data-qa="candidate-score">${Math.round(score)}점</strong></button><a aria-label="${esc(p.ko)} 프로필" href="${pHref(p)}">프로필</a></div>`).join("")||
       `<p class="empty">${Object.values(weights).every(w=>!w)?"비교할 영역을 선택해 주세요.":A.identityReview?"선수별 기록 확인 중입니다.":"조건을 만족하는 후보가 없습니다."}</p>`;
    $$("#s-list button",view).forEach(b=>b.onclick=()=>{chosen=P[b.dataset.id];draw();$(".selected button",view)?.focus({preventScroll:true});});
    const detail=$("#c-rows",view);
    if(save)write();
    if(!B){detail.innerHTML="<p>후보 조건을 조정하거나 직접 비교할 선수를 검색하세요.</p>";return;}
    const direct=chosen&&!hit;
    const row=(l,a,b)=>`<div class="compare-row"><b>${a}</b><span>${l}</span><b>${b}</b></div>`;
    const can=R.group(A)===R.group(B)&&!A.identityReview&&!B.identityReview;
    const both=records(A).filter(([k])=>measure(A,k)!=null&&measure(B,k)!=null);
    const metric=([k,l])=>row(l,metricValue(A,k),metricValue(B,k));
    detail.innerHTML=`<div class="card-h"><h2>${mode} 유사도</h2><strong id="match-score" class="price">${result.score!=null?Math.round(result.score)+"점":"–"}</strong></div>
      <div class="compare-row pair-names">${[A,B].map(x=>`<a href="${pHref(x)}"><b>${esc(x.ko)}</b><small>${T[x.team].short} · ${x.role}</small></a>`).join("<span>VS</span>")}</div>
      ${chosen?`<p class="meta">${direct?"후보 조건 밖 · 직접 선택":"선택한 비교 상대"} <button id="auto-pick" class="more">자동 추천으로</button></p>`:""}
      ${result.reason?`<p class="explain">${result.reason}</p>`:`<p class="meta">공통 지표 ${result.common} / ${result.total} · 표준점수 차이가 큰 항목</p>
       ${result.changes.map(c=>metric([c.k,c.label])).join("")}`}
      <details id="full-cmp"><summary>상세 비교 보기</summary>
      ${row("나이",ageText(A),ageText(B))}${row("정규리그",counts(A.regular),counts(B.regular))}
      ${row("출전시간",minsText(A),minsText(B))}${row("세부 기록",scope(A),scope(B))}
      ${can?row("모델 평점",fmt.n(A.q,2),fmt.n(B.q,2))+row("PV",fmt.won(A.pv),fmt.won(B.pv)):""}
      ${can&&result.score!=null?comparisonChart(A,B):""}
      ${can?both.map(metric).join(""):""}<p class="meta">공통 기록만 표시합니다. 값이 없는 지표는 각 프로필에서 확인할 수 있습니다.</p></details>`;
    if(chosen)$("#auto-pick",view).onclick=()=>{chosen=null;draw();};
  }
  for(const k of ["a","b"]){
    const input=field(k),pop=input.closest(".picker").querySelector(".pick-options");
    const show=()=>{
      const term=input.value.trim();
      const pool=searchPool.filter(p=>!p.identityReview&&(k==="a"||!R.same(A,p))&&matching(p,term)).sort(pvSort);
      pop.hidden=false;
      pop.innerHTML=pool.slice(0,30).map(p=>`<button data-id="${p.id}">${esc(describe(p))}</button>`).join("")||"결과 없음";
      $$("button",pop).forEach(el=>el.onclick=()=>{
        const p=P[el.dataset.id];pop.hidden=true;
        if(k==="a"&&p!==A)changeA(p);else {if(k==="b")chosen=p;draw();}
      });
    };
    input.onfocus=()=>{input.select();};
    input.oninput=show;
    input.onkeydown=e=>{
      if(e.isComposing)return;
      if(e.key==="Escape"){pop.hidden=true;draw(false);input.blur();}
      if(e.key==="ArrowDown"){e.preventDefault();if(pop.hidden){input.value="";show();}$("button",pop)?.focus();}
      if(e.key==="Enter"&&!pop.hidden&&input.value.trim())$("button",pop)?.click();
    };
    pop.onkeydown=e=>{
      if(e.key==="Escape"){pop.hidden=true;input.focus();}
      if(["ArrowDown","ArrowUp"].includes(e.key)){e.preventDefault();(e.key==="ArrowDown"?e.target.nextElementSibling:e.target.previousElementSibling)?.focus();}
    };
    input.closest(".picker").onfocusout=e=>{if(!e.currentTarget.contains(e.relatedTarget)&&!pop.hidden){pop.hidden=true;input.value=input.defaultValue;}};
  }
  $$("#s-mode button",view).forEach(b=>b.onclick=()=>{opts.mode=b.dataset.v;draw();});
  $("#f-league",view).onchange=e=>{opts.lg=e.target.value;draw();};
  $("#f-budget",view).oninput=e=>{opts.maxPv=Math.max(0,+e.target.value);draw();};
  $("#f-age",view).oninput=e=>{opts.maxAge=Math.max(0,+e.target.value);draw();};
  const sliders=$$("#s-w input",view);
  sliders.forEach(s=>s.oninput=()=>{weights[s.dataset.key]=+s.value;$("#out-"+s.dataset.key,view).value=s.value;draw();});
  $("#default-w",view).onclick=()=>{Object.assign(weights,defaults);sliders.forEach(s=>{s.value=weights[s.dataset.key];$("#out-"+s.dataset.key,view).value=s.value;});draw();};
  draw(false);
};



const valueLinks=`<nav class="links value-links"><a href="#/value/pv">이 선수의 구단 보유가치는? <b>PV</b></a><a href="#/value/kpv">영입하려면 이적료가 얼마일까? <b>KPV</b></a></nav>`;
routes.value = () => {};
function valuePv(view) {
  const pr = D.params;

  const top=pvList;
  const byTeam = D.teams.slice().sort((a, b) => b.squadPv - a.squadPv);
  const u23=top.filter(p=>p.ageYears!=null&&p.ageYears<=23);
  view.innerHTML=valueLinks+pageHead(view,"value","","구단 보유가치 PV","사용가치와 교환가치를 절반씩 반영하고 성장 옵션을 더한 추정치입니다. 계약 연도는 나이와 이적 이력으로 추정합니다.")+`
  <section class="grid g-3">
    ${stat({ label: `최고 PV ${dot(true)}`, fig: fmt.pv(top[0].pv), unit: "억원", sub: `${esc(top[0].ko)} · ${esc(T[top[0].team].short)}`, href: pHref(top[0]) })}
    ${stat({ label: `스쿼드 PV 1위 ${dot(true)}`, fig: fmt.n(byTeam[0].squadPv, 0), unit: "억원", sub: esc(byTeam[0].ko), href: tHref(byTeam[0]) })}
    ${stat({ label: `23세 이하 1위 ${dot(true)}`, fig: fmt.pv(u23[0].pv), unit: "억원", sub: `${esc(u23[0].ko)} · ${u23[0].ageYears}세`, href: pHref(u23[0]) })}
  </section>
  <section class="grid g-main">
    <div class="card"><div class="card-h"><h2>PV 순위</h2><a class="more" href="#/scout/rank?metric=pv">현 소속 선수 순위 →</a></div>
      <p class="meta">리그별 현역 기록 · 같은 금액은 공동 순위 · 동명 기록 검토 중인 선수 제외</p>
      ${top.slice(0,25).map(p=>item(p,top.findIndex(x=>x.pv===p.pv)+1,fmt.won(p.pv)," · "+ageText(p)+" · "+p.contract+"년 만료 가정")).join("")}
      <details><summary>0.3억 표시 구간 · 세부 순위 생략 (${top.filter(p=>p.pv===.3).length}개)</summary>
      <p class="meta">모델의 최솟값과 반올림된 값이 함께 표시됩니다.</p>
      ${top.filter(p=>p.pv===.3).map(p=>item(p,"",fmt.won(p.pv))).join("")}</details></div>
    <div class="card"><div class="card-h"><h2>구단별 스쿼드 PV</h2><span class="meta">현 소속 기준 · 억 원</span></div>
      ${byTeam.map(t => `<a class="act" href="${tHref(t)}" style="grid-template-columns:10px 72px minmax(0,1fr) 64px"><span class="sw" style="--c:${t.color}"></span><span>${esc(t.short)}</span>${bar(t.squadPv, byTeam[0].squadPv, chartColor(t.color))}<span class="v" style="text-align:right">${fmt.n(t.squadPv, 1)}</span></a>`).join("")}
    </div>
  </section>
  <section class="card"><div class="card-h"><h2>나이와 PV</h2><span class="meta">900분 이상 · 하늘색 K리그1 · 분홍 K리그2</span></div>
    ${scatter({ pts: top.filter(p => p.min >= 900 && p.ageYears!=null).map(p => ({ x: p.ageYears, y: p.pv, c: p.league === "K2" ? "#ff2bd6" : "#00e5ff", r: 3.5, label: p.pv > top[12].pv ? p.ko : "", href: pHref(p) })), xl: "나이", yl: "PV(억원)", w: 1000, hgt: 360, xf: v => fmt.n(v, 0), yf: v => fmt.n(v, 0) })}
  </section>
  <div class="sec-h"><h2>산정 기준</h2></div>
  <section class="grid g-main">
    <div class="card">
      <div class="card-h"><h2>한 줄 요약</h2></div>
      <div class="prose">
        <p>PV는 <b>선수가 남은 계약 동안 구단에 벌어 줄 승점의 현재가치(사용가치)</b>와 <b>지금 시장에서 팔 수 있는 값(교환가치)</b>을 반씩 섞고, 23세 이하에게는 <b>성장 옵션</b>을 더한 값입니다. 기업가치 평가의 DCF와 유사 거래 배수법을 함께 쓰는 방식과 같습니다.</p>
        <p>화면의 만 나이와 별도로 기존 평가 모형의 소수 나이를 계산에 사용합니다. 계약 연도는 나이·이적 여부·평점에 따른 추정입니다.</p>
      </div>
      <div class="formula" style="margin-top:16px">PV = 0.5 × 사용가치 + 0.5 × 교환가치 + 성장 옵션

사용가치 = Σ(t=1..T) 기여승점ₜ × 승점 시장가 ÷ (1 + ${pr.disc})ᵗ
기여승점 = (평점 − ${pr.qRepl}) × (출전시간 ÷ 시즌 분) × 포지션 가중 × 리그 계수
          (시즌 분: K리그1 3,420분 · K리그2 2,880분 / 리그 계수: K리그1 ${pr.k} · K리그2 ${pr.kK2})
교환가치 = 연간 기여액 × 시장 배수(나이) × 보정 배수 × 계약 계수 × 해외 이적 프리미엄 × 공격 포인트 프리미엄
성장 옵션 = 교환가치 × 0.07 × (24 − 나이) × min(1, 출전 비중 + 0.3)   (23세 이하)</div>
    </div>
    <div class="card">
      <div class="card-h"><h2>핵심 파라미터</h2></div>
      <dl class="kv">
        <dt>승점 1점의 시장가</dt><dd class="num">K리그1 ${pr.price}억원 · K리그2 ${pr.priceK2}억원</dd>
        <dt>계산 근거</dt><dd>2026 K1 김천 제외 11팀의 2025 지급액 1,351.9억 ÷ (610 − 44 − 24 × 11) ≈ 4.48억. K2는 팀당 55억 가정으로 935억 ÷ (731 − 24 × 32/38 × 17) ≈ 2.41억. 개인 PV 하한은 0.3억 원입니다.</dd>
        <dt>할인율</dt><dd class="num">${pr.disc * 100}% (무위험 3% + 스포츠 자산 위험 6%)</dd>
        <dt>대체 수준 평점</dt><dd class="num">${pr.qRepl}</dd>
        <dt>시장 배수 보정</dt><dd class="num">× ${pr.calib}</dd>
        <dt>보정 근거</dt><dd>오베르단 전북→파지아노 오카야마 2026년 8월 보도 이적료 21억원 기준 · 배수 보정은 0.5~2.5 사이로 제한</dd>
      </dl>
      <p class="note">오베르단은 시장 배수 보정 사례입니다. 한 사례에 맞춘 결과는 독립적인 검증 자료로 사용할 수 없습니다.</p>
    </div>
  </section>
  <section class="grid g-3">
    <div class="card"><div class="card-h"><h2>시장 배수 · 나이</h2><span class="meta">골키퍼는 3세 늦게 적용</span></div>
      <table class="tbl"><thead><tr><th>나이 이하</th><th class="r">배수</th></tr></thead><tbody>${pr.mult.map(([a, m]) => `<tr><td class="num">${a === 99 ? "34+" : a}</td><td class="r num">${m}</td></tr>`).join("")}</tbody></table></div>
    <div class="card"><div class="card-h"><h2>연간 성장률 · 나이</h2></div>
      <table class="tbl"><thead><tr><th>나이 이하</th><th class="r">기여 변화</th></tr></thead><tbody>${pr.growth.map(([a, g]) => `<tr><td class="num">${a === 99 ? "34+" : a}</td><td class="r num">${g > 0 ? "+" : ""}${Math.round(g * 100)}%</td></tr>`).join("")}</tbody></table></div>
    <div class="card"><div class="card-h"><h2>계약 계수 · 포지션 가중</h2></div>
      <table class="tbl"><tbody>
        <tr><td>잔여 0년(만료)</td><td class="r num">${pr.cf[0]}</td></tr><tr><td>잔여 1년</td><td class="r num">${pr.cf[1]}</td></tr><tr><td>잔여 2년</td><td class="r num">${pr.cf[2]}</td></tr><tr><td>잔여 3년 이상</td><td class="r num">1.0</td></tr>
        ${Object.entries(pr.roleW).map(([r, w]) => `<tr><td>${r}</td><td class="r num">${w}</td></tr>`).join("")}
      </tbody></table></div>
  </section>
  <section class="card">
    <div class="card-h"><h2>한계와 해석</h2></div>
    <div class="prose">
      <p><b>계약 만료일은 공개되지 않아 나이·시즌 중 이적 여부로 추정했습니다.</b> 계약 계수가 PV에 크게 작용하므로 실제 계약 정보가 생기면 가장 먼저 바꿔야 할 입력입니다.</p>
      <p><b>평점은 출전 비중·공격 생산·팀 성적·포털 경기 기록에 K리그 공식 ADIDAS POINT(90분당, 같은 리그·포지션 그룹 안 표준점수)를 더한 모델 평점입니다.</b> 골키퍼는 90분당 실점을 리그 평균과 비교해 더합니다. 시즌 중 해외로 떠나 ADIDAS POINT 집계에서 빠진 선수는 포털 경기 기록만으로 평가합니다.</p>
      <p>병역 미필 리스크, 국가대표 경력, 유니폼 판매 같은 상업 가치는 공개 자료가 부족해 반영하지 않았습니다. 해외 이적 가능성이 높은 24세 이하 국내 선수에게만 1.15배 프리미엄을 줍니다.</p>
      <p>스쿼드 PV는 현 소속별로 합산하고 동명 기록 확인 중인 선수는 제외합니다. 군 복무·임대 선수의 실제 보유 권리와 다를 수 있습니다.</p>
    </div>
  </section>`;
  linkRows(view);
  hookChart(view);
}

// ------------------------------------------------------------ KPV 2-Track (국내 KPV-D / 해외 KPV-G)
// 엔진: js/kpv-engine.js (tools/kpv/kpvEngine.ts 원본에서 타입만 지운 파일, 수식·계수 그대로)
// 보완 자료: js/kpv-supplement.js (병역·국제무대·수상·계약·바이아웃, 출처 포함)
const KE = window.KPV;
const KSUP = window.KPV_SUP || { src: {}, military: [], intl: [], awards: [], contract: [], buyout: [] };
const kMap = arr => Object.fromEntries((arr || []).map(([t, n, v, s]) => [`${t}:${n}`, { v, s }]));
const KS = { mil: kMap(KSUP.military), intl: kMap(KSUP.intl), award: kMap(KSUP.awards), con: kMap(KSUP.contract), bo: kMap(KSUP.buyout) };
const KPOS = { ST: "FW", W: "WG", AM: "AM", CM: "CM", DM: "DM", FB: "FB", CB: "CB", GK: "GK" };
const KPOS_KO = { FW: "스트라이커", WG: "윙어", AM: "공격형 MF", CM: "중앙 MF", DM: "수비형 MF", FB: "풀백", CB: "센터백", GK: "골키퍼" };
const KMIL_KO = { done: "군필", exempt: "면제", unmil: "미필", foreign: "외국인" };
const KINTL_KO = { none: "없음", u23: "연령별 대표", nt: "A대표" };
const KAWARD_KO = { none: "", best11: "베스트11", mvp_or_topscorer: "MVP·득점왕" };
const KCONTRACT_DEFAULT = 1.5;       // 계약 비공개 시 기본값(년)
const KMIL_FALLBACK_AGE = 28;        // 병역 확인 불가 한국 선수: 만 28세 이상 군필, 이하 미필로 가정(상무 지원 상한 만 27세)
// 매수 구단 티어 선택은 화면에서 뺐다(2026-12-12 사용자 요청): 국내 트랙은 엔진 기본값 "big"(계수 1.0)으로만 계산한다.
const KDOM_TIER = "big";
const KMKT = [["big5", "유럽 빅5"], ["eu_mid", "유럽 중소 · 2부 · MLS"], ["me", "중동"], ["j1", "일본 J1"], ["csl_new", "중국 CSL"], ["j2", "일본 J2"]];
const KPOS_GROUP = [["all", "전체", []], ["att", "공격수", ["FW", "WG"]], ["mid", "미드필더", ["AM", "CM", "DM"]], ["def", "수비수", ["FB", "CB"]], ["gk", "골키퍼", ["GK"]]];
const KAGE = [["", "전체"], ["20", "U-20 (20세 이하)"], ["22", "U-22 (22세 이하)"], ["23", "23세 이하"], ["25", "25세 이하"], ["28", "28세 이하"]];
const KVAL = [["", "전체"], ["5", "5억 이상"], ["10", "10억 이상"], ["20", "20억 이상"]];
const KSORT = [["value_desc", "KPV 높은 순"], ["value_asc", "KPV 낮은 순"], ["age_asc", "나이 어린 순"], ["perf_desc", "활약도 높은 순"], ["minutes_desc", "출전시간 순"]];

function kpvInput(p) {
  const key = `${p.team}:${p.ko}`;
  const position = KPOS[p.role];
  const age = Math.floor(p.age);
  let mil, milNote = "", milSrc = null, milEst = false;
  if (p.nat !== "KOR") { mil = "foreign"; milNote = `국적 ${p.nat}`; }
  else if (KS.mil[key]) { mil = KS.mil[key].v; milSrc = KS.mil[key].s; }
  else if (p.team === "GIM") { mil = "done"; milNote = "김천상무 복무 중 · 전역 시 군필"; }
  else if ((p.split || []).some(x => x.team === "GIM")) { mil = "done"; milNote = "2026 시즌 중 김천상무 전역"; }
  else { milEst = true; mil = age >= KMIL_FALLBACK_AGE ? "done" : "unmil"; milSrc = "sangmu";
    milNote = age >= KMIL_FALLBACK_AGE ? "확인 자료 없음 · 상무 지원 상한(만 27세)을 넘겨 군필로 가정" : "확인 자료 없음 · 미필로 가정"; }
  const award = KS.award[key], intl = KS.intl[key], con = KS.con[key], bo = KS.bo[key];
  const awardTier = award ? award.v : "none";
  const cleanSheets = p.role === "GK" ? ((p.real && p.real.cs) ?? (p.m && p.m.cs) ?? 0) : 0;
  const perfScore = KE.estimatePerfScore({ position, minutes: p.min, goals: p.g, assists: p.a, cleanSheets, avgRating: p.q, awardTier });
  return {
    id: p.id, name: p.ko, club: T[p.team].ko, league: p.league === "K2" ? "k2" : "k1", age, position, minutes: p.min, perfScore,
    contractYears: con ? con.v : KCONTRACT_DEFAULT, militaryStatus: mil, intlLevel: intl ? intl.v : "none",
    buyoutKrw: bo ? bo.v : null, isDistress: false, isContractEstimated: !con,
    // 화면용 메타
    p, team: p.team, cleanSheets, awardTier, awardSrc: award && award.s, intlSrc: intl && intl.s, conSrc: con && con.s, boSrc: bo && bo.s,
    isMilitaryEstimated: milEst, milNote, milSrc,
  };
}
let KIN = null;
const kInputs = () => KIN || (KIN = LIVE.map(kpvInput));
const kCalc = (i, S) => S.t === "g" ? KE.calculateKpvOverseas(i, S.mkt) : KE.calculateKpvDomestic(i, KDOM_TIER);

// 화면 상태 <-> URL 쿼리
const KDEF = { t: "d", mkt: "eu_mid", q: "", amin: null, amax: null, pos: [], lg: [], club: [], mil: [], vmin: null, vmax: null, fa: false, bo: false, sort: "value_desc" };
function kRead(qs) {
  const S = JSON.parse(JSON.stringify(KDEF));
  const num = k => { const v = qs.get(k); return v === null || v === "" || isNaN(+v) ? null : +v; };
  const list = (k, ok) => (qs.get(k) || "").split(",").filter(x => ok.includes(x));
  if (qs.get("t") === "g") S.t = "g";
  if (KMKT.some(([k]) => k === qs.get("mkt"))) S.mkt = qs.get("mkt");
  S.q = qs.get("q") || "";
  S.amin = num("amin"); S.amax = num("amax"); S.vmin = num("vmin"); S.vmax = num("vmax");
  S.pos = list("pos", Object.keys(KPOS_KO)); S.lg = list("lg", ["k1", "k2"]);
  S.club = list("club", D.teams.map(t => t.id)); S.mil = list("mil", Object.keys(KMIL_KO));
  S.fa=false; S.bo=false;
  if (KSORT.some(([k]) => k === qs.get("sort"))) S.sort = qs.get("sort");
  return S;
}
function kWrite(S, open) {
  const qs = new URLSearchParams();
  Object.keys(KDEF).forEach(k => {
    const v = S[k], d = KDEF[k];
    if (Array.isArray(v)) { if (v.length) qs.set(k, v.join(",")); }
    else if (typeof v === "boolean") { if (v) qs.set(k, "1"); }
    else if (v != null && v !== "" && v !== d) qs.set(k, v);
  });
  if (open) qs.set("open", open);
  const s = qs.toString().replace(/%2C/g, ",");
  history.replaceState(history.state, "", `#/value/kpv${s ? "?" + s : ""}`); activeHash=location.hash;
}
const kFilterState = S => ({
  search: "", minAge: S.amin, maxAge: S.amax, positions: S.pos, leagues: S.lg,
  clubs: S.club.map(id => T[id].ko), militaryStatuses: S.mil, minValueKrw: S.vmin, maxValueKrw: S.vmax,
  onlyExpiringContract: S.fa, onlyWithBuyout: S.bo, sortBy: S.sort,
});
const kWon = v => `${fmt.n(v, 1)}억 원`;
const kEur = v => `€${fmt.n(v, 2)}M`;
const kMarketLabel = S => S.t === "g" ? `해외 · ${KMKT.find(([k]) => k === S.mkt)[1]}` : "국내 이적";
const kSrcLink = s => s && KSUP.src[s] ? `<a class="k-src" href="${KSUP.src[s][1]}" target="_blank" rel="noopener">${esc(KSUP.src[s][0])}</a>` : "";
function kBadges(r, long) {
  const b = [];
  if (r.kpv.isBuyoutCapped) b.push(`<span class="pill k-cap">바이아웃 상한 적용</span>`);
  if (r.isContractEstimated) b.push(`<span class="pill k-est" title="잔여 계약 비공개 · 기본값 ${KCONTRACT_DEFAULT}년 적용">${long ? "계약기간 추정치" : "계약 추정"}</span>`);
  if(r.isMilitaryEstimated||r.p.nat==="?")b.push(`<span class="pill k-est">${milLabel(r)}</span>`);
  return b.join("");
}

const posLabel=k=>({FW:"FW/ST",WG:"WG/W"})[k]||k;
const milLabel=r=>r.p.nat==="?"?"국적 미확인 · 모델상 외국인 계수 적용":r.isMilitaryEstimated?"병역 미확인 · 연령 가정 반영":KMIL_KO[r.militaryStatus];
function viewKpv(view) {
  const S = kRead(QS);
  let shown = history.state?.kShown||20, openId = QS.get("open");
  const ages=kInputs().map(i=>i.p.ageYears).filter(Number.isFinite);
  const ageMax=Math.max(...ages), ageMin=Math.min(...ages);
  document.title = "KPV 선수가치 · K리그 컬러스";
  view.innerHTML=valueLinks+pageHead(view,"value","","이적료 추정 KPV","잔여 계약 1.5년 가정 · 기준액 ±20% · 1유로 1,600원 고정")+`
  ${QS.has("fa")||QS.has("bo")?'<p class="meta" role="status">공개 자료가 없어 FA·바이아웃 조건을 해제했습니다.</p>':""}
  <div class="k-stick" id="k-stick">
    <div class="seg k-track" id="k-track" role="tablist" aria-label="시장 기준">
      <button data-v="d" role="tab">국내 이적 기준 <b>KPV-D</b></button>
      <button data-v="g" role="tab">해외 진출 기준 <b>KPV-G</b></button>
    </div>
  </div>
  <div class="filters k-filters">
    <button class="btn fbar" id="f-toggle" aria-expanded="false" aria-controls="f-panel"><i data-i="filter"></i>필터</button>
    <aside class="card fpanel" id="f-panel">
      <div class="fsec"><h3>매수 시장 <span class="t3">· KPV-G</span></h3>
        <div class="chips" id="k-mkt">${KMKT.map(([k, l]) => `<button class="chip" data-v="${k}">${l}</button>`).join("")}</div>
        <p class="note" id="k-mkt-n">해외 진출 기준(KPV-G)에 적용됩니다. 고르면 해외 기준으로 바뀝니다.</p></div>
      <div class="fsec"><h3>연령</h3>
        <div class="chips" id="k-age">${KAGE.map(([v, l]) => `<button class="chip" data-v="${v}">${l}</button>`).join("")}</div>
        <label class="k-slider"><span class="t3">최대 나이 <b class="num" id="k-amax-v"></b></span>
          <input type="range" id="k-amax-r" min="${ageMin}" max="${ageMax}" step="1"></label>
        <div class="rng"><input class="inp num" type="number" id="k-amin" min="${ageMin}" max="${ageMax}" placeholder="최소" aria-label="최소 나이">
          <input class="inp num" type="number" id="k-amax" min="${ageMin}" max="${ageMax}" placeholder="최대" aria-label="최대 나이"></div></div>
      <div class="fsec"><h3>포지션</h3>
        <div class="chips" id="k-pg">${KPOS_GROUP.map(([k, l]) => `<button class="chip" data-v="${k}">${l}</button>`).join("")}</div>
        <div class="chips" id="k-pos">${Object.keys(KPOS_KO).map(k => `<button class="chip" data-v="${k}" title="${KPOS_KO[k]}">${posLabel(k)}</button>`).join("")}</div></div>
      <div class="fsec"><h3>리그 · 구단</h3>
        <div class="chips" id="k-lg"><button class="chip" data-v="k1">K리그1</button><button class="chip" data-v="k2">K리그2</button></div>
        <select id="k-club" aria-label="구단 추가"><option value="">구단 선택 (여러 개 가능)</option>
          <optgroup label="K리그1">${TEAMS.map(t => `<option value="${t.id}">${esc(t.ko)}</option>`).join("")}</optgroup>
          <optgroup label="K리그2">${K2T.map(t => `<option value="${t.id}">${esc(t.ko)}</option>`).join("")}</optgroup></select>
        <div class="chips" id="k-clubs"></div></div>
      <div class="fsec"><h3>병역 · 확인 자료만 필터 적용</h3>
        <div class="chips" id="k-mil"><button class="chip" data-v="">전체</button>${Object.entries(KMIL_KO).map(([k, l]) => `<button class="chip" data-v="${k}">${l}</button>`).join("")}</div></div>
      <div class="fsec"><h3>예상 이적료</h3>
        <div class="chips" id="k-val">${KVAL.map(([v, l]) => `<button class="chip" data-v="${v}">${l}</button>`).join("")}</div>
        <div class="rng"><input class="inp num" type="number" id="k-vmin" min="0" step="1" placeholder="최소 억" aria-label="최소 몸값(억원)">
          <input class="inp num" type="number" id="k-vmax" min="0" step="1" placeholder="최대 억" aria-label="최대 몸값(억원)"></div>
      </div>
    </aside>
    <section class="card" style="min-width:0">
      <div class="k-head">
        <input class="inp" id="k-q" type="search" placeholder="선수명 · 구단명 검색" aria-label="선수명 · 구단명 검색">
        <select id="k-sort" aria-label="정렬">${KSORT.map(([k, l]) => `<option value="${k}">${l}</option>`).join("")}</select>
      </div>
      <div class="k-active"><span class="count" id="k-count" aria-live="polite"></span><div class="chips" id="k-chips"></div><button class="btn sm tint" id="k-reset">필터 초기화</button></div>
      <div id="k-list"></div>
    </section>
  </div>
  <section class="card"><div class="card-h"><h2>KPV 읽는 법</h2><span class="meta">자료 기준 ${esc(KSUP.asOf || D.built)}</span></div>
    <div class="prose">
      <p><b>KPV = 기준가 × 활약도 × 연령 × 포지션 × 계약 × 병역 × 국제무대 × 시장계수</b> (국내 트랙은 매각 압박 계수 포함). 기준가는 K리그1 국내 7.94억 · 해외 11.63억이고 K리그2는 각각 0.914배 · 0.716배입니다. 원 모델 설명에 따르면 2017~2026년 공개 이적료 117건으로 5겹 교차검증한 오차는 국내 MAPE 21.7%, 해외 19.0%(전체 20.3%, R² 0.928)입니다.</p>
      <p><b>활약도(0~100)</b>는 사이트 DB의 평점·출전시간·득점·도움·클린시트(골키퍼)와 2026 시상식 수상으로 자동 계산합니다. 평점은 이 사이트의 모델 평점(ADIDAS POINT 포함)이고, 필드 선수의 팀 클린시트는 DB에 없어 0으로 넣습니다.</p>
      <p><b>보완 자료</b> 병역(아시안게임 금메달·상무 복무), 국제무대(2026 월드컵·11월 A매치·U-23 아시안컵·아시안게임), 수상(2026 K리그 대상)은 공개 기사로 채웠습니다.
        잔여 계약은 모두 1.5년을 가정합니다. PV 계약 추정과 별개입니다. 확인된 바이아웃 금액은 없습니다.
        병역 미확인은 계산에서만 28세 기준 가정을 적용하며 특정 병역 필터에서 제외합니다. 위 표본과 오차 수치는 원 모델이 제시한 결과로 독립 검증하지 않았습니다.</p>
      <p class="t3">출처: ${Object.keys(KSUP.src).map(kSrcLink).join(" · ")}</p>
    </div>
  </section>
  <dialog class="k-modal" id="k-modal" aria-labelledby="k-m-title"></dialog>`;

  const stick = $("#k-stick", view);
  const topH = () => $(".top").offsetHeight;
  const alignSticky=()=>{
  stick.style.top = `${topH()}px`;
  $("#f-panel", view).style.top = `${topH() + stick.offsetHeight + 16}px`;
  $("#f-panel", view).style.maxHeight = `calc(100vh - ${topH() + stick.offsetHeight + 32}px)`;

  };
  const observer=new ResizeObserver(alignSticky);
  observer.observe($(".top"));observer.observe(stick);alignSticky();
  window.addEventListener("hashchange",()=>observer.disconnect(),{once:true});
  const listEl = $("#k-list", view), modal = $("#k-modal", view);
  const setOn = (sel, fn) => $$(sel+" button",view).forEach(c=>{
    const on=fn(c.dataset.v);
    c.classList.toggle("on",on);
    if(!c.hasAttribute("role"))c.setAttribute("aria-pressed",on);
  });
  function syncControls() {
    setOn("#k-track", v => v === S.t);
    setOn("#k-mkt", v => v === S.mkt);
    $("#k-mkt",view).parentElement.hidden=S.t!=="g";
    $("#k-mkt-n",view).hidden=true;
    $$("#k-track button",view).forEach(b=>b.setAttribute("aria-selected",b.dataset.v===S.t));
    setOn("#k-age", v => S.amin == null && (v === "" ? S.amax == null : +v === S.amax));
    $("#k-amax-r", view).value = S.amax ?? ageMax; $("#k-amax-v", view).textContent = S.amax == null ? "제한 없음" : `${S.amax}세`;
    $("#k-amin", view).value = S.amin ?? ""; $("#k-amax", view).value = S.amax ?? "";
    setOn("#k-pg", v => { const g = KPOS_GROUP.find(x => x[0] === v)[2]; return v === "all" ? !S.pos.length : g.length === S.pos.length && g.every(x => S.pos.includes(x)); });
    setOn("#k-pos", v => S.pos.includes(v));
    setOn("#k-lg", v => S.lg.includes(v));
    $("#k-clubs", view).innerHTML = S.club.map(id => `<button class="chip on" data-v="${id}" style="--cc:${tc(id)}"><span class="cdot"></span>${esc(T[id].short)} ×</button>`).join("");
    $$("#k-clubs .chip", view).forEach(c => c.onclick = () => { S.club = S.club.filter(x => x !== c.dataset.v); update(); });
    setOn("#k-mil", v => v === "" ? !S.mil.length : S.mil.includes(v));
    setOn("#k-val", v => S.vmax == null && (v === "" ? S.vmin == null : +v === S.vmin));
    $("#k-vmin", view).value = S.vmin ?? ""; $("#k-vmax", view).value = S.vmax ?? "";
    if ($("#k-q", view).value !== S.q) $("#k-q", view).value = S.q;
    $("#k-sort", view).value = S.sort;
  }
  function activeChips() {
    const c = [];
    const add = (l, clear) => c.push([l, clear]);
    if (S.amin != null || S.amax != null) add(S.amin != null && S.amax != null ? `${S.amin}~${S.amax}세` : S.amax != null ? `${S.amax}세 이하` : `${S.amin}세 이상`, () => { S.amin = S.amax = null; });
    S.pos.forEach(v => add(posLabel(v), () => { S.pos = S.pos.filter(x => x !== v); }));
    S.lg.forEach(v => add(v === "k1" ? "K리그1" : "K리그2", () => { S.lg = S.lg.filter(x => x !== v); }));
    S.club.forEach(v => add(T[v].short, () => { S.club = S.club.filter(x => x !== v); }));
    S.mil.forEach(v => add(KMIL_KO[v], () => { S.mil = S.mil.filter(x => x !== v); }));
    if (S.vmin != null || S.vmax != null) add(S.vmin != null && S.vmax != null ? `${S.vmin}~${S.vmax}억` : S.vmin != null ? `${S.vmin}억 이상` : `${S.vmax}억 이하`, () => { S.vmin = S.vmax = null; });


    if (S.q) add(`“${S.q}”`, () => { S.q = ""; });
    return c;
  }
  function draw() {
    const rows=kInputs().filter(i=>!i.p.identityReview && (!S.q.trim() || matching(i.p,S.q.trim())) && (!S.mil.length||(!i.isMilitaryEstimated&&i.p.nat!=="?")) && ((S.amin==null&&S.amax==null)||i.p.ageYears!=null)).map(i=>({...i,age:i.p.ageYears,kpv:kCalc(i,S)}));
    const res = KE.filterAndSortPlayers(rows, kFilterState(S));
    if(S.sort==="age_asc")res.sort((a,b)=>(a.age??999)-(b.age??999));
    const chips = activeChips();
    $("#k-count", view).innerHTML = `총 <b>${fmt.n(res.length)}</b>개 기록`;
    $("#k-chips", view).innerHTML = chips.map(([l], i) => `<button class="chip on" data-i="${i}" aria-label="${esc(l)} 필터 해제">${esc(l)} ×</button>`).join("");
    $$("#k-chips .chip", view).forEach(b => b.onclick = () => { chips[+b.dataset.i][1](); update(); });
    $("#k-reset", view).disabled = !chips.length;
    const top = Math.max(1, ...res.map(r => r.kpv.valueKrw));
    listEl.innerHTML = !res.length ? `<p class="empty">조건에 맞는 선수가 없습니다.</p>` : `
      <div class="tbl-wrap"><table class="tbl k-tbl"><thead><tr><th>#</th><th>선수</th><th>팀</th><th class="r">나이</th><th>병역</th><th class="r">활약도</th><th class="r">출전</th><th style="width:30%">${S.t === "g" ? "KPV-G" : "KPV-D"} · ${esc(kMarketLabel(S))}</th></tr></thead><tbody>
      ${res.slice(0, shown).map((r, i) => `<tr class="link" data-id="${esc(r.id)}" tabindex="0">
        <td class="rank-n">${i + 1}</td>
        <td>${pname(r.p, `${T[r.team].short} · ${posLabel(r.position)} · ${r.league === "k2" ? "K리그2" : "K리그1"}${r.p.postseason?" · PO 포함":""}${r.intlLevel !== "none" ? ` · ${KINTL_KO[r.intlLevel]}` : ""}${r.awardTier !== "none" ? ` · ${KAWARD_KO[r.awardTier]}` : ""}`)}</td>
        <td>${teamTag(r.team)}</td><td class="r num">${ageText(r.p)}</td>
        <td>${milLabel(r)}${dot(r.isMilitaryEstimated)}</td>
        <td class="r num">${r.perfScore}</td><td class="r num t2">${fmt.n(r.minutes)}${!r.p.regular?" 추정":""}</td>
        <td><div class="k-val"><span class="k-fig" data-qa="kpv-amount">${kWon(r.kpv.valueKrw)}</span><span class="t3 num">(${kEur(r.kpv.valueEurM)})</span></div>
          ${bar(r.kpv.valueKrw, top, i < 3 && S.sort === "value_desc" ? ACC : "rgba(255,255,255,.42)")}
          <div class="k-rng t3">기준액 ±20% ${fmt.n(r.kpv.rangeMinKrw, 1)}~${fmt.n(r.kpv.rangeMaxKrw, 1)}억 ${kBadges(r)}</div></td></tr>`).join("")}
      </tbody></table></div>
      ${res.length > shown ? `<div style="text-align:center;margin-top:16px"><button class="btn" id="k-more">더 보기 (${fmt.n(res.length - shown)}명 남음)</button></div>` : ""}`;
    $$("tr[data-id]", listEl).forEach(tr => {
      tr.onclick = () => openModal(tr.dataset.id);
      tr.onkeydown = e => { if (e.key === "Enter"||e.key===" "){e.preventDefault();openModal(tr.dataset.id);} };
    });
    const more = $("#k-more", listEl); if (more) more.onclick = () => { shown += 30; history.replaceState({...history.state,kShown:shown},""); draw(); };
  }
  function update(keepPage) {
    if (!keepPage){shown=20;history.replaceState({...history.state,kShown:20},"");}
    kWrite(S, openId);
    syncControls(); draw();
    if (openId && modal.open) openModal(openId);
  }

  // 요인 분해
  const KF = [["vBase", "기준가", "억"], ["mPerf", "활약도"], ["mAge", "연령"], ["mPos", "포지션"], ["mContract", "계약"], ["mMil", "병역"], ["mIntl", "국제무대"], ["mTier", "매수 티어"], ["mBuyer", "매수 시장"], ["mDistress", "매각 압박"]];
  function factorWhy(k, r) {
    const t = S.t === "g";
    return {
      vBase: `${r.league === "k2" ? "K리그2" : "K리그1"} ${t ? "해외 진출" : "국내 이적"} 기준가`,
      mPerf: `활약도 ${r.perfScore}점 · 출전 ${fmt.n(r.minutes)}분${r.minutes < 900 ? " (900분 미만 할인)" : ""}`,
      mAge: `계산 입력 ${r.age}세`,
      mPos: `${T[r.team].short} · ${r.position} · ${KPOS_KO[r.position]}`,
      mContract: `잔여 ${r.contractYears}년${r.isContractEstimated ? " (추정치)" : ""}`,
      mMil: `${milLabel(r)}${r.isMilitaryEstimated ? " (추정치)" : ""}`,
      mIntl: KINTL_KO[r.intlLevel],
      mBuyer: KMKT.find(([k]) => k === S.mkt)[1],
      mDistress: "구단 갈등 · 강제 매각 없음",
    }[k];
  }
  function openModal(id) {
    const i = kInputs().find(x => x.id === id); if (!i || i.p.identityReview) return;
    openId = id; kWrite(S, openId);
    const r = { ...i, kpv: kCalc(i, S) };
    const dTrack = KE.calculateKpvDomestic(i, KDOM_TIER), gTrack = KE.calculateKpvOverseas(i, S.mkt);
    const b = r.kpv.breakdown;
    const L = Math.log(2.2);
    let run = 1;
    const fRows = KF.filter(([k]) => b[k] != null && k !== "mTier").map(([k, l, unit]) => {
      const v = b[k]; run *= v;
      if (unit) return `<div class="k-f base"><span class="k-fl">${l}</span><span class="k-fw t3">${esc(factorWhy(k, r))}</span><span class="k-fx num">${fmt.n(v, 2)}억</span><span></span><span class="k-fc num">${fmt.n(run, 2)}억</span></div>`;
      const w = Math.min(50, Math.abs(Math.log(v)) / L * 50);
      return `<div class="k-f"><span class="k-fl">${l}</span><span class="k-fw t3">${esc(factorWhy(k, r))}</span><span class="k-fx num ${v > 1.0005 ? "up" : v < 0.9995 ? "down" : ""}">×${fmt.n(v, 3)}</span>
        <span class="k-dv" aria-hidden="true"><i class="${v >= 1 ? "up" : "down"}" style="${v >= 1 ? "left:50%" : `right:50%`};width:${w}%"></i></span><span class="k-fc num">${fmt.n(run, 2)}억</span></div>`;
    }).join("");
    const p = r.p;
    modal.innerHTML = `<div class="k-m">
      <header class="k-m-h"><div>
        <div class="eyebrow">${S.t === "g" ? `KPV-G · 해외 진출 · ${esc(KMKT.find(([k]) => k === S.mkt)[1])}` : "KPV-D · 국내 이적"}</div>
        <h2 id="k-m-title">${esc(p.ko)}</h2>
        <p class="t2">${teamTag(p.team)} · ${posLabel(r.position)} ${KPOS_KO[r.position]} · ${ageText(p)} · ${r.league === "k2" ? "K리그2" : "K리그1"}</p></div>
        <button class="x-btn" id="k-m-x" aria-label="닫기">×</button></header>
      <div class="k-m-val"><span class="k-big">${fmt.n(r.kpv.valueKrw, 1)}<small>억 원</small></span><span class="t2 num">(${kEur(r.kpv.valueEurM)})</span></div>
      <p class="k-m-rng">기준액 ±20% <b class="num">${fmt.n(r.kpv.rangeMinKrw, 1)} ~ ${fmt.n(r.kpv.rangeMaxKrw, 1)}억</b> <span class="t3">(모델 추정${r.kpv.isBuyoutCapped ? ", 바이아웃으로 상한" : ""})</span></p>
      <div class="k-m-badges">${kBadges(r, true)}</div>
      <div class="k-m-tracks">
        <div class="${S.t === "d" ? "on" : ""}"><span class="t3">국내 KPV-D</span><b class="num">${kWon(dTrack.valueKrw)}</b></div>
        <div class="${S.t === "g" ? "on" : ""}"><span class="t3">해외 KPV-G · ${esc(KMKT.find(([k]) => k === S.mkt)[1])}</span><b class="num">${kWon(gTrack.valueKrw)}</b></div>
      </div>
      <h3 class="k-m-sec">가치 산출 요인 분해</h3>
      <p class="note">기준가에 계수를 차례로 곱합니다. 막대는 1.0 기준 위(청록)·아래(분홍) 정도, 오른쪽은 누적 금액입니다.</p>
      <div class="k-fs">${fRows}
        <div class="k-f total"><span class="k-fl">산출값</span><span class="k-fw t3">${r.kpv.isBuyoutCapped ? `바이아웃 ${fmt.n(r.buyoutKrw, 1)}억으로 상한` : "소수 첫째 자리 반올림"}</span><span></span><span></span><span class="k-fc num">${fmt.n(r.kpv.valueKrw, 1)}억</span></div></div>
      <h3 class="k-m-sec">입력값과 출처</h3>
      <dl class="kv k-kv">
        <dt>기존 모델 입력 ${dot(true)}</dt><dd><b class="num">${r.perfScore}</b>점 · ${p.postseason?"PO 포함 · ":!p.regular?"대회 범위 확인 중 · 출전시간 추정 · ":""}모델 평점 ${fmt.n(p.q, 2)} · ${!p.regular?"득점 대조 보류":r.position === "GK" ? `클린시트 ${r.cleanSheets}` : `${p.g}골 ${p.a}도움`} · ${fmt.n(r.minutes)}분${r.awardTier !== "none" ? ` · ${KAWARD_KO[r.awardTier]} 보너스 ${kSrcLink(r.awardSrc)}` : ""}</dd>
        <dt>잔여 계약 ${dot(r.isContractEstimated)}</dt><dd>${r.contractYears}년 ${r.isContractEstimated ? `<span class="t3">· 비공개라 기본값 적용</span>` : kSrcLink(r.conSrc)}</dd>
        <dt>병역 ${dot(r.isMilitaryEstimated)}</dt><dd>${milLabel(r)} ${r.isMilitaryEstimated?"· 모형의 28세 기준 적용":r.p.nat!=="?" && r.milNote ? `<span class="t3">· ${esc(r.milNote)}</span>` : ""} ${kSrcLink(r.milSrc)}</dd>
        <dt>국제무대 ${dot(false)}</dt><dd>${KINTL_KO[r.intlLevel]} ${kSrcLink(r.intlSrc)}</dd>
        <dt>바이아웃 ${dot(false)}</dt><dd>${r.buyoutKrw != null ? `${fmt.n(r.buyoutKrw, 1)}억 ${kSrcLink(r.boSrc)}` : `<span class="t3">보도된 확정 금액 없음</span>`}</dd>
      </dl>
      <div class="k-m-foot"><a class="btn" href="${pHref(p)}">선수 프로필</a><span class="t3">사이트 PV ${fmt.won(p.pv)}와는 다른 모델입니다.</span></div>
    </div>`;
    $("#k-m-x", modal).onclick = () => modal.close();
    if (!modal.open) modal.showModal();
  }
  modal.addEventListener("close", () => { openId = null; kWrite(S, null); });
  modal.addEventListener("click", e => { if (e.target === modal) modal.close(); });

  // 이벤트
  $$("#k-mkt .chip", view).forEach(c => c.onclick = () => { S.mkt = c.dataset.v; S.t = "g"; update(); });
  $$("#k-track button", view).forEach(c => c.onclick = () => { S.t = c.dataset.v; update(); });
  $$("#k-age .chip", view).forEach(c => c.onclick = () => { S.amin = null; S.amax = c.dataset.v === "" ? null : +c.dataset.v; update(); });
  $("#k-amax-r", view).oninput = e => { S.amax = +e.target.value >= ageMax ? null : +e.target.value; update(); };
  const numIn = (id, k) => $(id, view).oninput = e => { const v = e.target.value; S[k] = v === "" || isNaN(+v) ? null : +v; kWrite(S, openId); draw(); syncChipsOnly(); };
  numIn("#k-amin", "amin"); numIn("#k-amax", "amax"); numIn("#k-vmin", "vmin"); numIn("#k-vmax", "vmax");
  function syncChipsOnly() {
    setOn("#k-age", v => S.amin == null && (v === "" ? S.amax == null : +v === S.amax));
    $("#k-amax-r", view).value = S.amax ?? ageMax; $("#k-amax-v", view).textContent = S.amax == null ? "제한 없음" : `${S.amax}세`;
    setOn("#k-val", v => S.vmax == null && (v === "" ? S.vmin == null : +v === S.vmin));
  }
  $$("#k-pg .chip", view).forEach(c => c.onclick = () => {
    const g = KPOS_GROUP.find(x => x[0] === c.dataset.v)[2];
    const same = g.length === S.pos.length && g.every(x => S.pos.includes(x));
    S.pos = same ? [] : [...g]; update();
  });
  const toggle = (arr, v) => arr.includes(v) ? arr.filter(x => x !== v) : [...arr, v];
  $$("#k-pos .chip", view).forEach(c => c.onclick = () => { S.pos = toggle(S.pos, c.dataset.v); update(); });
  $$("#k-lg .chip", view).forEach(c => c.onclick = () => { S.lg = toggle(S.lg, c.dataset.v); update(); });
  $("#k-club", view).onchange = e => { const v = e.target.value; if (v && !S.club.includes(v)) S.club = [...S.club, v]; e.target.value = ""; update(); };
  $$("#k-mil .chip", view).forEach(c => c.onclick = () => { S.mil = c.dataset.v === "" ? [] : toggle(S.mil, c.dataset.v); update(); });
  $$("#k-val .chip", view).forEach(c => c.onclick = () => { S.vmax = null; S.vmin = c.dataset.v === "" ? null : +c.dataset.v; update(); });
  $("#k-q", view).oninput = e => { S.q = e.target.value; kWrite(S, openId); draw(); };
  $("#k-sort", view).onchange = e => { S.sort = e.target.value; update(); };
  $("#k-reset", view).onclick = () => { Object.assign(S, JSON.parse(JSON.stringify(KDEF)), { t: S.t, mkt: S.mkt }); update(); };
  $("#f-toggle", view).onclick = e => { const pn = $("#f-panel", view); const o = pn.classList.toggle("open"); e.currentTarget.setAttribute("aria-expanded", o); };

  syncControls(); draw();
  if (openId) openModal(openId);
  if (openId && !modal.open) {
    openId=null;
    listEl.insertAdjacentHTML("beforebegin",'<p class="meta" role="status">해당 선수의 이적료 추정은 확인할 수 없습니다.</p>');
  }
}

routes.sources=view=>{
  const ext=(url,name)=>`<a href="${url}" target="_blank" rel="noopener">${name} ↗</a>`;
  const site="https://www.kleague.com/";
  view.innerHTML=pageHead(view,"","","데이터 출처와 표기 규칙","2026 시즌 · 성적 및 나이 12월 11일 기준 · 연맹 대조 12월 12일 · 표시 기준 12월 13일 개정")+
    `<section class="card prose"><h2>정규리그와 플레이오프</h2>
    <p>${ext(site+"record/team.do","연맹 팀 기록")} · ${ext(site+"record/player.do","선수 기록")} · ${ext("https://portal.kleague.com","K리그 데이터 포털")}</p>
    <p>정규리그에는 K리그1 파이널이 포함됩니다. 구단별 출전·득점·도움 846건과 리그별 득점·도움·공격 포인트 상위 30위 순서를 대조했습니다. 이후 순서는 사이트에 수록한 값 기준입니다. 서울 아세베도는 구단별 대조가 되지 않아 정규 순위에서 제외했습니다.</p>
    <p>서울E·부산·화성·대구는 세부 지표와 출전시간에 PO가 포함됩니다. 팀별 범위는 33~34경기입니다. 출전 93건 중 65명의 추가 기록을 프로필과 연결했습니다. 서울E 김민규는 275번 경기 67분을 확인했으나 일치하는 프로필이 없어 별도로 남겼습니다. 골키퍼의 실점과 무실점은 정규 기준입니다.</p>
    <p>매치센터 ${[273,274,275].map(id=>ext(site+"match.do?year=2026&leagueId=2&gameId="+id+"&meetSeq=2&startTabNum=1",id+"번 경기")).join(" · ")}</p>
    <p>같은 리그 이적자는 시즌 합계와 구단 구간을 구분합니다. 리그 간 이동은 리그별로 기록하고 추천에서는 현 소속을 우선합니다. 수원삼성·용인 김민우는 연맹 표의 소속별 기록을 각각 표시하고 가치와 비교를 보류했습니다.</p></section>
    <section class="card prose"><h2>공개 기록과 환산 지표</h2>
    <p>np-xG는 페널티킥을 뺀 기대득점입니다. 90분당 값은 포털 제공값을 쓰며 개인은 기대득점 표의 시간으로 확인합니다. 일반 출전 분과 다를 수 있습니다. 팀 누계를 단순히 경기 수로 나누지 않습니다.</p>
    <p>포털 부가 기록은 90분 이상 출전한 선수 중심입니다. 패스·경합 성공률 등은 적은 시도에서 생기는 편차를 줄이기 위해 보정합니다. 패스, 슈팅, 수비 행동, 포지션별 비중 등 전술 지표 18개는 구단에 속한 기간의 합계로 환산합니다. 팀 유사도에서는 다섯 국면의 가중치가 같습니다.</p>
    <p>미집계 값은 대시로 표시합니다. 추적 원자료가 없는 이동거리·속력·압박과 골키퍼 선방 추정은 순위와 비교에서 제외합니다. 선수 백분위는 같은 리그·포지션 그룹의 600분 이상 유효 기록을 기준으로 합니다.</p>
    <p>선수 신상은 포털 선수목록을 우선합니다. 나이는 기준일의 만 나이이며 생년월일을 확인할 수 없는 선수는 연령 필터에서 빠집니다. 전술 설명과 포메이션은 자체 해석입니다. 경기장·감독·시즌 개요는 구단 및 나무위키 자료를 참고했습니다. K3·K4 순위는 ${ext("https://www.joinkfa.com","JoinKFA")}와 구단 자료를 참고합니다.</p></section>
    <section class="card prose"><h2>추천 점수</h2>
    <p>2026.12.13 개정 · 두 리그 현 소속 400분 이상을 필드와 GK로 구분합니다. 추정 출전시간은 제외합니다. 두 선수가 공유하는 지표의 차이를 모집단 표준편차로 나눈 후 제곱해 영역별 평균을 냅니다. 영역 가중 평균을 D로 둡니다.</p>
    <p>각 영역의 절반 이상, 전체의 70% 이상이면서 최소 2개가 공통일 때만 계산합니다. 스타일은 100 × exp(−0.4 × D)입니다. 필드는 공격·패스·수비, GK는 골키핑·패스의 비중이 같으며 세트피스는 선택할 수 있습니다.</p>
    <p>이적 대체에서는 같은 역할의 다른 팀 선수만 추천합니다. 기존 모델 평점과 PV의 차이로 수준 항 L = [2 × (평점 차이 / 0.25)² + (ln(1 + PV)의 차이 / 0.6)²] / 3을 구해 D에 섞습니다. L의 비중은 필드 3/52, GK 3/16입니다. 순서는 반올림 전 점수를 따릅니다.</p></section>
    <section class="card prose"><h2>관중과 재정</h2>
    <p>${ext(site+"record/audience.do","연맹 관중 기록")} · ${ext(site+"news_view.do?seq=93936&category=notice&orderBy=seq&viewOption=list&page=1","2025 구단별 연봉 공개표")}</p>
    <p>2026 참가팀 중 25팀의 2025 지급 총액을 씁니다. 김천은 공시 제외, 파주·용인·김해는 공개표에 행이 없습니다. 개인 연봉과 운영비는 모델 가정입니다. 좌석 점유율은 평균 관중과 경기장 좌석 수로 계산합니다.</p>
    <p>PV는 기존 2026 시즌 계약 추정과 승점 가격을 사용하고 KPV는 별도의 잔여 계약 1.5년 가정을 씁니다. 모델 계산용 원본은 보존해 정규 기록과 범위가 다를 수 있습니다. 실제 이적료와 계약 조건은 확인할 수 없습니다.</p>
    <p><a href="#/value/pv?method=1">PV 계산 근거</a> · <a href="#/value/kpv?method=1">KPV 계산 근거와 출처</a></p></section>`;
};
routes.insight=view=>{
  const share=ts=>fmt.n(100*ts.reduce((a,t)=>a+t.u23Share,0)/ts.length,1);
  const scored=season.filter(p=>p.league==="K1"&&p.regular);
  const goals=rows=>rows.reduce((a,p)=>a+p.regular.g,0);
  const foreign=goals(scored.filter(p=>!["?","KOR"].includes(p.nat)));
  const ageBands=[[0,23,"23세 이하"],[24,29,"24~29세"],[30,100,"30세 이상"]].map(([lo,hi,l])=>{
    const ps=pvList.filter(p=>p.ageYears!=null&&p.ageYears>=lo&&p.ageYears<=hi&&p.min>=900);
    return [l,fmt.won(ps.reduce((a,p)=>a+p.pv,0)/ps.length)+" · "+ps.length+"개 기록"];
  });
  const stories=[
    ["팀 공격","대전 62골, PK 제외 기대득점 51.65","득점에는 페널티킥이 포함됩니다. 두 숫자의 차이로 결정력을 평가하기는 어렵습니다. 팀 비교에는 포털의 90분당 np-xG를 사용합니다.","k1/teams/rank?metric=xg90","팀별 np-xG/90"],
    ["골 결정력","이동경의 13골 중 PK를 뺀 득점은 9골","같은 조건의 기대득점은 9.18입니다. 슈팅 기회를 득점으로 얼마나 연결했는지 비교할 때는 양쪽에서 PK를 제외합니다. 비율 표는 누계 np-xG가 1 이상인 선수만 다룹니다.","k1/players/rank?metric=fin","선수별 PK 제외 득점 ÷ np-xG"],
    ["젊은 선수의 시간",`23세 이하 출전 비중은 K1 ${share(TEAMS)}%, K2 ${share(K2T)}%`,"구단별로 생년월일과 출전시간이 확인된 기록 중 만 23세 이하가 뛴 시간의 비중을 구해 단순 평균했습니다. 이적 전후 구간을 구분하며 K2 네 팀은 PO를 포함합니다.","k2/teams/rank?metric=u23Share","K2 구단별 비중"],
    ["외국인 득점",`K1 선수 득점 ${goals(scored)}골 중 외국 국적 선수 ${foreign}골`,"정규 기록이 확인된 선수 득점의 합계를 분모로 삼았습니다. 구단 득점 총계와 차이가 날 수 있습니다. 국적 미확인은 외국인 득점에 넣지 않았습니다.","scout/filter?lg=K1&nat=abroad&metric=g&min=0","현 소속 외국인 득점 기록"],
    ["나이와 가치","연령대별 평균 PV","900분 이상 출전하고 생년월일이 확인된 현역 리그 기록을 비교했습니다. 모델 자체가 나이에 따라 성장과 이적 가능성을 다르게 평가합니다. 실제 시장 거래의 평균과는 구분해 보세요.","value/pv","PV와 계산 근거",facts(ageBands)]
  ];
  view.innerHTML=pageHead(view,"","","숫자로 읽는 2026 K리그","다섯 가지 주제로 시즌을 돌아봅니다.")+
    `<nav class="links">${stories.map(([name],i)=>jumpButton("article-"+i,name)).join("")}</nav>`+
    stories.map(([label,title,body,link,text,rows=""],i)=>`<article id="article-${i}" class="card story"><span class="meta">0${i+1}　${label}</span><h2>${title}</h2><p>${body}</p>${rows}<a class="more" href="#/${link}">${text} →</a></article>`).join("");
};


function searchInit() {
  const q = $("#q"), pop = $("#search-pop");
  let sel = 0, items = [];
  const render = () => {
    const s = q.value.trim().toLowerCase();
    if (!s) { items=[];pop.hidden = true; return; }
    items = [
      ...[...TEAMS, ...K2T].filter(t => t.ko.includes(s) || t.short.toLowerCase().includes(s) || t.en.toLowerCase().includes(s)).map(t => ({ h: tHref(t), l: t.ko, sub: `${t.league === "K2" ? "K리그2" : "K리그1"} · ${t.rank}위` })),
      ...searchPool.filter(p=>matching(p,s)).slice(0, 12).map(p => ({ h: pHref(p), l: p.ko, sub: `${T[p.team].short} · ${p.roleKo}` })),
    ];
    sel = 0;
    pop.innerHTML = items.length ? items.map((it, i) => `<a href="${it.h}" class="${i === sel ? "sel" : ""}">${esc(it.l)}<span class="sp-sub">${esc(it.sub)}</span></a>`).join("") : `<p class="meta" style="padding:10px">결과 없음</p>`;
    pop.hidden = false;
  };
  q.addEventListener("input", render);
  q.closest(".search").addEventListener("focusout",e=>{if(!e.currentTarget.contains(e.relatedTarget))pop.hidden=true;});
  q.addEventListener("input",()=>{$("#q-status").textContent=q.value.trim()?`검색 결과 ${items.length}개`:"";});
  q.addEventListener("focus", render);
  q.addEventListener("keydown", e => {
    if(e.isComposing||pop.hidden)return;
    if (items.length && (e.key === "ArrowDown" || e.key === "ArrowUp")) { e.preventDefault(); sel = (sel + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length; $$("a", pop).forEach((a, i) => a.classList.toggle("sel", i === sel)); $$(".sel",pop)[0]?.scrollIntoView({block:"nearest"}); }
    if (e.key === "Enter" && items[sel]) { go(items[sel].h); q.value = ""; items=[];pop.hidden = true; q.blur(); }
    if (e.key === "Escape") { q.value = ""; items=[];pop.hidden = true; q.blur(); }
  });
  pop.addEventListener("click", () => { q.value = ""; items=[];pop.hidden = true; });
  document.addEventListener("click", e => { if (!e.target.closest(".search")) {items=[];pop.hidden = true;} });
  document.addEventListener("keydown", e => { if (e.key === "/" && document.activeElement.tagName !== "INPUT") { e.preventDefault(); q.focus(); } });
}

$("#nav-stats").addEventListener("click", () => {
  if (["k1", "k2", "insight"].includes(NAV.cur)) NAV.closed=!NAV.closed;
  else NAV.peek = !NAV.peek;
  drawSubnav();
});
document.addEventListener("click", e => { if (NAV.peek && !e.target.closest(".top")) { NAV.peek = false; drawSubnav(); } });
window.addEventListener("hashchange", route);
icons();
searchInit();
route();
})();
