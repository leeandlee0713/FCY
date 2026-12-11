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
const pctColor = v => v == null ? MUTE : v >= 80 ? "var(--n-lime)" : v <= 20 ? "var(--n-pink)" : "rgba(255,255,255,.42)";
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

// 백분위: 같은 리그 · 같은 포지션 그룹(DF/MF/FW, GK) · 600분 이상
const POOL = {};
LIVE.forEach(p => { if (p.min >= 600) (POOL[p.league + p.group] = POOL[p.league + p.group] || []).push(p); });
const pctCache = {};
function pct(p, k) {
  if (!p.m) return null;
  const key = p.league + p.group + k;
  if (!pctCache[key]) pctCache[key] = (POOL[p.league + p.group] || []).map(x => x.m[k]).filter(v => v != null).sort((a, b) => a - b);
  const arr = pctCache[key];
  const v = p.m[k];
  if (v == null || !arr.length) return null;
  let lo = 0; while (lo < arr.length && arr[lo] < v) lo++;
  let hi = lo; while (hi < arr.length && arr[hi] === v) hi++;
  const pc = Math.round(((lo + hi) / 2) / arr.length * 100);
  return isRev(p, k) ? 100 - pc : pc;
}
function groupPct(p, g) {
  const ks = (p.role === "GK" ? D.gkMetrics : D.metrics).filter(m => m[3] === g && g !== "sp").map(m => pct(p, m[0])).filter(v => v != null);
  return ks.length ? ks.reduce((a, b) => a + b, 0) / ks.length : 0;
}

// ------------------------------------------------------------ router
const routes = {};
let QS = new URLSearchParams();
function go(h) { location.hash = h; }
function route() {
  const [hpath, hqs = ""] = location.hash.replace(/^#\/?/, "").split("?");
  QS = new URLSearchParams(hqs);
  const parts = hpath.split("/").filter(Boolean).map(decodeURIComponent);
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
  NAV.cur = cur; NAV.sub = sub; NAV.peek = false;
  drawSubnav();
  tidy(view);
  icons(view);
  window.scrollTo(0, 0);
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
  const key = NAV.peek ? "stats" : inStats ? "stats" : SUBS[NAV.cur] ? NAV.cur : "";
  const sn = $("#subnav"), wrap = $("#subwrap"), btn = $("#nav-stats");
  if (key) {
    const on = k => key === "stats" ? inStats && k === NAV.cur : k === NAV.sub;
    let html = SUBS[key].map(([k, l, h]) => `<a href="${h}" class="${on(k) ? "on" : ""}">${l}</a>`).join("");
    if (key === "stats" && (NAV.cur === "k1" || NAV.cur === "k2"))
      html += `<span class="sn-seg">${[["teams", "팀"], ["players", "선수"]].map(([k, l]) => `<a href="#/${NAV.cur}/${k}" class="${NAV.sub === k ? "on" : ""}">${l}</a>`).join("")}</span>`;
    sn.innerHTML = html;
  }
  wrap.classList.toggle("open", !!key);
  btn.setAttribute("aria-expanded", key === "stats");
  btn.classList.toggle("peek", NAV.peek);
}
// 긴 설명은 접어 두고, 방법론 구역은 눌러서 펼치게 한다
const FOLD = ["산정 기준", "KPV 읽는 법", "한계와 해석"];
function tidy(root) {
  $$(".note", root).forEach(n => {
    if (n.closest("details") || n.textContent.trim().length < 90) return;
    const d = document.createElement("details"); d.className = "fold-note";
    d.innerHTML = `<summary>설명 보기</summary>`;
    n.replaceWith(d); d.appendChild(n);
  });
  $$("h3.group-h", root).forEach(h => {
    if (h.textContent.trim() !== "국면별 세부 지표" || h.closest("details")) return;
    const d = document.createElement("details"); d.className = "fold-note fold-in";
    d.innerHTML = `<summary>국면별 세부 지표 18개 보기</summary>`;
    const sibs = []; let x = h.nextElementSibling; while (x && !x.matches("h3.group-h")) { sibs.push(x); x = x.nextElementSibling; }
    h.replaceWith(d); sibs.forEach(z => d.appendChild(z));
  });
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
  desc = desc && desc.length > 60 ? desc.split(/(?<=다\.)\s/)[0] : desc;
  document.title = `${title} · K리그 컬러스`;
  return `<header class="page-h"><div><h1>${esc(title)}</h1>${desc ? `<p>${desc}</p>` : ""}</div>${act ? `<div class="ph-act">${act}</div>` : ""}</header>`;
}
function tabs(items, on) {
  return `<nav class="tabs">${items.map(([k, l, h], i) => `<a href="${h}" class="${k === on ? "on" : ""}">${esc(l)}</a>`).join("")}</nav>`;
}
function linkRows(root) {
  $$("tr[data-href]", root).forEach(tr => tr.addEventListener("click", () => go(tr.dataset.href)));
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
routes.home = view => {
  const champ = TEAMS[0], k2c = K2T[0];
  const top = ACTIVE.slice().sort((a, b) => b.pv - a.pv);
  const scorer = ACTIVE.slice().sort((a, b) => b.g - a.g)[0];
  const assister = ACTIVE.slice().sort((a, b) => b.a - a.a)[0];
  const totalPv = ACTIVE.reduce((s, p) => s + p.pv, 0);
  const u23 = ACTIVE.filter(p => p.age < 23.5).sort((a, b) => b.pv - a.pv);
  const k2s = K2P.slice().sort((a, b) => b.g - a.g)[0];
  const eland = K2T.find(t => /승강/.test(t.note || "")) || K2T[2];
  const gwj = TEAMS.find(t => t.id === "GWJ");
  view.innerHTML = `
  ${pageHead(view, "home", "2026 시즌 결산", "2026 K리그 결산", "")}
  <section class="grid g-stats">
    ${stat({ label: "K리그1 우승", fig: esc(champ.short), sub: `승점 ${champ.pts} · 2위와 ${champ.pts - TEAMS[1].pts}점 차`, tag: `${champ.w}승`, href: tHref(champ) })}
    ${stat({ label: "K리그2 우승", fig: esc(k2c.short), sub: `승점 ${k2c.pts} · 자동 승격`, tag: `${k2c.w}승`, href: tHref(k2c) })}
    ${stat({ label: `K리그1 득점왕 ${dot(false)}`, fig: scorer.g, unit: "골", sub: `${esc(scorer.ko)} · ${esc(T[scorer.team].short)}`, tag: `도움왕 ${esc(assister.ko)} ${assister.a}`, href: pHref(scorer) })}
    ${stat({ label: `K리그1 선수가치 합계 ${dot(true)}`, fig: fmt.n(totalPv, 0), unit: "억원", sub: `${ACTIVE.length}명 · 승점 1점 ${fmt.n(D.params.price, 2)}억원`, tag: "PV", href: "#/value/pv" })}
  </section>

  <div class="sec-h"><h2>최종 순위</h2></div>
  <section class="grid g-2">
    <div class="card"><div class="card-h"><h2>K리그1</h2><a class="more" href="#/k1/teams">팀 분석</a></div><div class="tbl-wrap">${miniTable(TEAMS, [6, 11])}</div></div>
    <div class="card"><div class="card-h"><h2>K리그2</h2><a class="more" href="#/k2/teams">팀 분석</a></div><div class="tbl-wrap">${miniTable(K2T, [2, 6])}</div></div>
  </section>

  <section class="grid g-main">
    <div class="card">
      <div class="card-h"><h2>선수가치 TOP 5</h2><a class="more" href="#/value/pv">전체</a></div>
      ${top.slice(0, 5).map((p, i) => `
        <a class="qrow" href="${pHref(p)}">
          <span class="rank-n">${i + 1}</span>
          ${pname(p, `${T[p.team].short} · ${p.roleKo} · ${fmt.n(p.age, 0)}세`)}
          <span class="fig">${fmt.won(p.pv)}</span>
        </a>`).join("")}
    </div>
    <div class="card">
      <div class="card-h"><h2>부문별 1위</h2></div>
      <div class="act-list">
        ${[
          [C.c7, `K리그1 득점 · ${scorer.ko}`, `${scorer.g}골`, pHref(scorer)],
          [C.c8, `K리그1 도움 · ${assister.ko}`, `${assister.a}도움`, pHref(assister)],
          [C.c9, `K리그2 득점 · ${k2s.ko}`, `${k2s.g}골`, pHref(k2s)],
          [C.c2, `최소 실점 · ${TEAMS.slice().sort((a, b) => a.ga - b.ga)[0].short}`, `${TEAMS.slice().sort((a, b) => a.ga - b.ga)[0].ga}실점`, tHref(TEAMS.slice().sort((a, b) => a.ga - b.ga)[0])],
          [C.c5, `23세 이하 PV 1위 · ${u23[0].ko}`, fmt.won(u23[0].pv), pHref(u23[0])],
        ].map(([c, l, v, h]) => { const [k, who] = l.split(" · "); return `<a class="act" href="${h}"><span class="al">${esc(who)}<small>${esc(k)}</small></span><span class="v">${esc(v)}</span></a>`; }).join("")}
      </div>
    </div>
  </section>`;
  hookChart(view);
  linkRows(view);
  $$("[data-cmp]", view).forEach(b => b.addEventListener("click", e => { e.preventDefault(); go(`#/scout/compare/${b.dataset.cmp}`); }));
};
function miniTable(list, cuts = []) {
  return `<table class="tbl"><thead><tr><th>#</th><th>팀</th><th class="r">승</th><th class="r">무</th><th class="r">패</th><th class="r">득실</th><th class="r">승점</th></tr></thead><tbody>
  ${list.map(t => `<tr class="link ${cuts.includes(t.rank) ? "cut" : ""}" data-href="${tHref(t)}"><td class="rank-n">${t.rank}</td><td>${teamTag(t.id)}</td>
    <td class="r num">${t.w}</td><td class="r num">${t.d}</td><td class="r num">${t.l}</td><td class="r num">${fmt.sgn(t.gf - t.ga)}</td><td class="r num strong">${t.pts}</td></tr>`).join("")}</tbody></table>`;
}
function mcard(a, b, pill, c, score, d, foot) {
  return `<a class="card mcard" href="${tHref(a)}" style="--sc:${c}">
    <div class="mc-top"><span class="meta">${esc(foot)}</span><span class="pill ${c}">${esc(pill)}</span></div>
    <div class="mc-mid">
      <div class="pname"><span class="crest" style="--tc:${a.color}">${esc(a.short.slice(0, 1))}</span><b>${esc(a.short)}</b></div>
      <div class="mc-score"><div class="s">${esc(score)}</div><div class="d">${esc(d)}</div></div>
      <div class="pname"><span class="crest" style="--tc:${b.color}">${esc(b.short.slice(0, 1))}</span><b>${esc(b.short)}</b></div>
    </div>
    <div class="mc-bot"><span>${a.w}승 ${a.d}무 ${a.l}패</span><span>${b.w}승 ${b.d}무 ${b.l}패</span></div></a>`;
}

function leagueTable(list, lg) {
  const full = lg.full;
  return `<table class="tbl"><thead><tr><th>#</th><th>팀</th><th class="r">경기</th><th class="r">승</th><th class="r">무</th><th class="r">패</th><th class="r">득</th><th class="r">실</th><th class="r">득실</th><th class="r">승점</th>${full ? `<th class="r" title="K리그 데이터 포털 np-xG, 90분당">xG/90</th><th class="r">점유율</th>` : `<th>감독</th>`}<th class="r">인건비</th><th>비고</th></tr></thead><tbody>
  ${list.map(t => `<tr class="link" data-href="${tHref(t)}">
    <td class="rank-n">${t.rank}</td><td>${teamTag(t.id)}</td>
    <td class="r num">${t.p}</td><td class="r num">${t.w}</td><td class="r num">${t.d}</td><td class="r num">${t.l}</td>
    <td class="r num">${t.gf}</td><td class="r num">${t.ga}</td><td class="r num">${fmt.sgn(t.gf - t.ga)}</td>
    <td class="r num" style="color:var(--t1);font-weight:600">${t.pts}</td>
    ${full ? `<td class="r num" title="np-xG ${t.xg} · ${t.xgP}경기">${fmt.n(t.xg90, 2)}</td><td class="r num">${fmt.n(t.poss, 1)}%</td>` : `<td class="t2">${esc(t.manager || "")}</td>`}
    <td class="r num">${t.pay ? fmt.won(t.pay) : "–"}</td>
    <td>${t.note ? (/승격|우승/.test(t.note) ? `<span class="pill up">${esc(t.note)}</span>` : /강등|최하위|승강/.test(t.note) ? `<span class="pill down">${esc(t.note)}</span>` : `<span class="meta">${esc(t.note)}</span>`) : ""}</td></tr>`).join("")}
  </tbody></table>`;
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
const TR_GROUPS = [["res", "성적·득실"], ["att", "공격·점유"], ["def", "수비·압박"], ["fin", "재정·스쿼드"]];
const gmOpt = (k, g) => { const f = GM_F.find(x => x[0] === k); return [`gm-${k}`, f[1], t => t.gm[k], f[4] || 1, g, false, false, f[3]]; };
const T_RANK_ALL = [
  ["pts", "승점", t => t.pts, 0, "res"], ["gd", "득실차", t => t.gf - t.ga, 0, "res", false, true], ["gf", "득점", t => t.gf, 0, "res"],
  ["ga", "실점(적은 순)", t => t.ga, 0, "res", true], ["xgd", "90분당 득점 − np-xG", t => t.gf / t.p - t.xg90, 2, "res", false, true],
  ["xg90", "np-xG (90분당)", t => t.xg90, 2, "att"], ["poss", "점유율", t => t.poss, 1, "att", false, false, "%"],
  ["shots", "경기당 슈팅", t => t.style.shots, 1, "att"], ["cross", "경기당 크로스", t => t.style.cross, 1, "att"],
  ["direct", "롱패스 비중", t => t.style.direct * 100, 1, "att", false, false, "%"], ["tilt", "공격지역 패스 비중", t => t.style.tilt, 1, "att", false, false, "%"],
  gmOpt("gklong", "att"), gmOpt("fwd", "att"), gmOpt("crossdep", "att"), gmOpt("wide", "att"),
  ["press", "경기당 볼 탈취", t => t.style.press, 1, "def"], gmOpt("intens", "def"), gmOpt("height", "def"), gmOpt("deep", "def"),
  ["att", "평균 관중", t => t.att, 0, "fin"], ["occ", "좌석 점유율", t => t.occ, 1, "fin", false, false, "%"], ["squadPv", "스쿼드 PV", t => t.squadPv, 0, "fin"],
  ["pay", "인건비", t => t.pay, 1, "fin"], ["ptsPer10", "인건비 10억원당 승점", t => t.ptsPer10, 2, "fin"],
  ["avgAge", "평균 나이(낮은 순)", t => t.avgAge, 1, "fin", true], ["u23Share", "U23 출전 비중", t => t.u23Share * 100, 0, "fin", false, false, "%"],
];
const T_RANK = { k1: T_RANK_ALL, k2: T_RANK_ALL };
const newTS = () => ({ rank: "pts", sel: null, cmp: null, mode: "pca", gx: "own", gy: "act", view: "card", type: "all", diff: "gap", lower: "k3", ovl: false, pos: "all", sort: "min", dir: -1 });
const TSTATE = { k1: newTS(), k2: newTS() };

// 팀 목록 전술 유형: 게임모델 이름(t.model)의 키워드로 묶는다. 한 팀이 여러 유형에 들 수 있다.
const TYPES = [
  ["poss", "점유·빌드업", /점유|빌드업|순환|레지스타/], ["wide", "측면·크로스", /측면|크로스/],
  ["direct", "직선·역습", /역습|직선|롱볼|전환|타깃/], ["block", "블록 수비", /블록|수비/],
  ["win", "볼 탈취·압박", /볼 탈취|압박/], ["centre", "중앙·박스", /중앙|박스|플레이메이킹|원맨|드리블/],
];
const typesOf = t => TYPES.filter(([, , re]) => re.test(t.model || "")).map(x => x[0]);

function viewTeams(view, lg, tab, id) {
  const base = `#/${lg.key}/teams`;
  const ttl = { rank: `${lg.name} 팀 순위`, map: `${lg.name} 스타일 지도`, lower: "K3 · K4리그 순위" }[tab] || `${lg.name} ${lg.teams.length}개 구단`;
  view.innerHTML = pageHead(view, lg.key, `${lg.name} · 팀 분석`, ttl,
    tab === "map" ? "가까이 있는 팀일수록 비슷한 방식으로 경기합니다." : tab === "lower" ? "세미프로 3·4부 리그 순위입니다." : "") +
    tabs([["list", "팀 목록", base], ["rank", "순위", `${base}/rank`], ["map", "스타일 지도", `${base}/map`],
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

function teamList(box, lg) {
  const S = TSTATE[lg.key];
  const types = TYPES.filter(([k]) => lg.teams.some(t => typesOf(t).includes(k)));
  const etc = lg.teams.filter(t => !typesOf(t).length);
  box.innerHTML = `
    <div class="tl-bar">
      <div class="chips" id="tl-type"><button class="chip" data-v="all">전체 <span class="t3">${lg.teams.length}</span></button>
        ${types.map(([k, l]) => `<button class="chip" data-v="${k}">${l} <span class="t3">${lg.teams.filter(t => typesOf(t).includes(k)).length}</span></button>`).join("")}
        ${etc.length ? `<button class="chip" data-v="etc">기타 <span class="t3">${etc.length}</span></button>` : ""}</div>
      <div class="seg" id="tl-view"><button data-v="card">카드 보기</button><button data-v="table">순위표 보기</button><button data-v="both">전체 보기</button></div>
    </div>
    <div id="tl-body"></div>`;
  const draw = () => {
    $$("#tl-type .chip", box).forEach(c => c.classList.toggle("on", c.dataset.v === S.type));
    $$("#tl-view button", box).forEach(c => c.classList.toggle("on", c.dataset.v === S.view));
    const list = lg.teams.filter(t => S.type === "all" || (S.type === "etc" ? !typesOf(t).length : typesOf(t).includes(S.type)));
    const cards = `<section class="tcards" style="margin-top:20px">${list.map(t => `
      <a class="card tcard" href="${tHref(t)}" style="--tc:${t.color}">
        <div class="tc-top"><span class="crest">${esc(t.short.slice(0, 1))}</span><h3>${esc(t.ko)}</h3><span class="tc-rank">${t.rank}위</span></div>
        <div class="tc-tags"><span class="form-badge">${esc(t.form)}</span>${typesOf(t).slice(0, 2).map(k => `<span class="type-tag">${TYPES.find(x => x[0] === k)[1]}</span>`).join("")}</div>
        <p class="meta tc-model">${esc(t.model || t.note || `${t.manager || ""} 감독`)}</p>
        <div class="tc-nums">
          <div><span>승점</span><b>${t.pts}</b></div>
          <div><span>점유율</span><b>${fmt.n(t.poss, 1)}<small>%</small></b></div>
          <div><span>xG/90</span><b>${fmt.n(t.xg90, 2)}</b></div>
        </div></a>`).join("")}</section>`;
    const table = `<section class="card" style="margin-top:20px"><div class="card-h"><h2>최종 순위</h2><span class="meta">np-xG·점유율은 K리그 데이터 포털 공식 기록 · ${lg.key === "k1" ? "xG는 90분당" : "xG는 90분당(서울E·대구 34경기, 부산·화성 33경기로 PO 포함)"}</span></div>
      <div class="tbl-wrap">${leagueTable(list, lg)}</div></section>`;
    $("#tl-body", box).innerHTML = list.length ? (S.view === "card" ? cards : S.view === "table" ? table : cards + table) : `<p class="empty">해당 유형의 팀이 없습니다.</p>`;
    linkRows(box);
  };
  $$("#tl-type .chip", box).forEach(c => c.onclick = () => { S.type = c.dataset.v; draw(); });
  $$("#tl-view button", box).forEach(c => c.onclick = () => { S.view = c.dataset.v; draw(); });
  draw();
}

function teamRank(box, lg) {
  const S = TSTATE[lg.key];
  const opts = T_RANK[lg.key];
  box.innerHTML = `<section class="card" style="margin-top:24px">
    <div class="tr-groups">${TR_GROUPS.map(([g, gl]) => `<div class="tr-g"><span class="tr-gl">${gl}</span><div class="chips">${opts.filter(o => o[4] === g).map(([k, l]) => `<button class="chip" data-v="${k}">${esc(l)}</button>`).join("")}</div></div>`).join("")}</div>
    <div class="tbl-wrap" id="tr-t" style="margin-top:18px"></div></section>`;
  const draw = () => {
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
      return `<div class="rbar"><span style="left:0;width:${Math.max(pos(v), .6)}%;background:${chartColor(t.color)}"></span><i class="avg" style="left:${pos(avg)}%"></i></div>`;
    };
    const val = v => signed ? fmt.sgn(v, d) : fmt.n(v, d) + u;
    $("#tr-t", box).innerHTML = `<table class="tbl tr-tbl"><thead><tr><th>#</th><th>팀</th><th class="hide-sm">${lg.full ? "게임 모델" : "감독"}</th><th style="width:38%">${esc(l)} <span class="meta">· 점선 리그 평균 ${val(avg)}</span></th><th class="r">값</th></tr></thead><tbody>
      ${list.map((t, i) => `<tr class="link" data-href="${tHref(t)}"><td class="rank-n">${i + 1}</td><td>${teamTag(t.id)}</td><td class="t2 hide-sm">${esc(t.model || t.manager || "")}</td>
        <td>${cell(t)}</td><td class="r num ${signed ? (f(t) >= 0 ? "pos-t" : "neg-t") : ""}">${val(f(t))}</td></tr>`).join("")}</tbody>
      <tfoot><tr><td></td><td class="meta">리그 평균</td><td class="hide-sm"></td><td></td><td class="r num meta">${val(avg)}</td></tr></tfoot></table>
      ${asc ? `<p class="note" style="margin-top:10px">낮을수록 위에 놓이는 지표입니다.</p>` : ""}`;
    linkRows(box);
  };
  $$(".tr-groups .chip", box).forEach(c => c.onclick = () => { S.rank = c.dataset.v; draw(); });
  draw();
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
  ["xg", "경기당 xG × 실점", { x: t => t.xg90, y: t => -t.ga / t.p, xl: ["xG 낮음", "xG 높음"], yl: ["실점 많음", "실점 적음"],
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
      <div class="seg seg-wrap" id="tm-mode">${MAP_MODES.map(([k, l]) => `<button data-v="${k}">${esc(l)}</button>`).join("")}</div>
      <div class="gi-ctl" id="tm-gi" hidden>
        <label class="field inline"><span>가로축</span><select id="tm-gx">${Object.entries(GI).map(([k, g]) => `<option value="${k}">${g.lo} ↔ ${g.hi}</option>`).join("")}</select></label>
        <label class="field inline"><span>세로축</span><select id="tm-gy">${Object.entries(GI).map(([k, g]) => `<option value="${k}">${g.lo} ↔ ${g.hi}</option>`).join("")}</select></label>
        <button class="btn xs" id="tm-gswap" type="button">축 바꾸기 ⇄</button>
      </div>
      <div class="map-stage"><div id="tm-plot"></div><div class="map-tip" id="tm-tip" hidden></div></div>
      <p class="note" id="tm-note" style="margin-top:8px"></p>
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
  if (!t) { view.innerHTML = `<div class="empty">팀을 찾을 수 없습니다.</div>`; return; }
  const S = TSTATE[lg.key];
  const axes = RADAR[lg.key];
  const sims = similarTeams(lg, t).slice(0, 4);
  const top = sims[0].t;
  const head = pageHead(view, lg.key, `${lg.name} · 팀 분석`, t.ko, `${t.rank}위 · ${esc(t.manager || "")} 감독${t.form ? ` · ${t.form}` : ""}${t.note ? ` · ${esc(t.note)}` : ""}`,
    `<a class="btn" href="#/${lg.key}/teams/map/${t.id}"><i data-i="map"></i>유사 게임모델</a>`);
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
    ["점유율", "poss", "%", false, false, 1, 1, ""], ["np-xG (90분당)", "xg90", "", false, false, 2, 1, ""],
    ...GM_F.map(([key, l, m, u, d]) => [l, key, u, false, false, d, 1, m]),
  ].map(([l, key, u, inv, est, d, mul, m]) => {
    const vals = lg.teams.map(x => sv(x, key)), v = sv(t, key);
    const lo = Math.min(...vals), hi = Math.max(...vals);
    const rank = vals.slice().sort((a, b) => inv ? a - b : b - a).indexOf(v) + 1;
    return { l, u, est, d, m, v: v * mul, frac: hi > lo ? (inv ? hi - v : v - lo) / (hi - lo) : .5, rank };
  });
  const occ = t.occ != null ? t.occ : t.att && t.cap ? t.att / t.cap * 100 : null;
  view.innerHTML = head + `
  <section class="grid g-stats">
    ${stat({ label: `순위 · 승점 ${dot(false)}`, fig: `${t.rank}위`, sub: `${t.w}승 ${t.d}무 ${t.l}패 · 경기당 ${fmt.n(t.ppg, 2)}점`, tag: `${t.pts}점` })}
    ${stat({ label: `득점 · 실점 ${dot(false)}`, fig: `${t.gf} / ${t.ga}`, sub: `np-xG ${fmt.n(t.xg, 1)}(${t.xgP}경기) · 90분당 ${fmt.n(t.xg90, 2)}`, tag: fmt.sgn(t.gf - t.ga) })}
    ${stat({ label: `선수단 인건비 ${dot(t.paySrc !== "official-2025")}`, fig: t.pay ? fmt.n(t.pay, 1) : "–", unit: "억원", sub: esc(t.payNote), tag: t.ptsPer10 ? `10억당 ${t.ptsPer10}점` : "" })}
    ${stat({ label: `구단 운영비 ${dot(true)}`, fig: t.budget ? fmt.n(t.budget, 0) : "–", unit: t.budget ? "억원" : "", sub: t.budget ? "인건비 비중으로 역산" : t.id === "GIM" ? "국군체육부대 예산" : "인건비 공개 자료 없음", tag: `PV ${fmt.n(t.squadPv, 0)}억` })}
  </section>

  <section class="grid g-main">
    <div class="card">
      <div class="card-h"><h2>게임 모델 · ${esc(t.model)}</h2><span class="meta">${t.form} · ${esc(t.manager)}</span></div>
      <p class="prose">${esc(t.modelText)}</p>
      <h3 class="group-h" style="--c:${t.color};margin-top:22px">데이터로 본 게임모델</h3>
      ${gmProfile(t)}
      <h3 class="group-h" style="--c:${t.color};margin-top:22px">국면별 세부 지표</h3>
      <div class="pct-list">${styleRows.map((r, i) => `${r.m && (i === 0 || styleRows[i - 1].m !== r.m) ? `<div class="meta" style="margin:10px 0 2px">${GM_MOM[r.m]}</div>` : ""}<div class="pct-row"><span class="lab">${dot(r.est)}${esc(r.l)}</span>${bar(0.08 + r.frac * 0.92, 1, r.rank <= 3 ? ACC : r.rank > lg.teams.length - 3 ? "var(--n-pink)" : "rgba(255,255,255,.42)")}
          <span class="v">${fmt.n(r.v, r.d)}${r.u}</span><span class="p">${r.rank}위</span></div>`).join("")}</div>
      <p class="note" style="margin-top:12px">점유율과 기대득점(np-xG)은 K리그 데이터 포털 공식 기록입니다. 경기 수가 다른 팀(플레이오프 포함)이 있어 xG는 90분당 값으로 비교합니다. 게임모델 지표 18개는 K리그1·2 모든 구단에 같은 공식(K리그 데이터 포털 선수 기록 합계, 90분 이상 출전)으로 계산했습니다. 순위는 값이 큰 순서이며 좋고 나쁨이 아니라 성향을 뜻합니다. 막대는 ${lg.name} 안 최저~최고 구간입니다.</p>
    </div>
    ${radarCard}
  </section>

  <section class="grid g-main">
    <div class="card"><div class="card-h"><h2>베스트 일레븐</h2><span class="meta">출전시간 기준 · ${t.form} · 선수에 마우스를 올리면 시즌 요약</span></div>${pitchXI(t)}</div>
    <div style="display:flex;flex-direction:column;gap:16px">
      <div class="card"><div class="card-h"><h2>핵심 선수</h2><span class="meta">평점 × 출전시간</span></div>
        ${t.key.map(pid => { const p = P[pid]; return `<a class="sim-item" href="${pHref(p)}" style="grid-template-columns:minmax(0,1fr) 80px">${pname(p, `${p.roleKo} · ${p.g}골 ${p.a}도움 · 평점 ${fmt.n(p.q, 2)}`)}<span class="num" style="text-align:right">${fmt.won(p.pv)}</span></a>`; }).join("")}</div>
      <div class="card"><div class="card-h"><h2>유망주</h2><span class="meta">24세 이하 · 300분 이상</span></div>
        ${t.prospects.length ? t.prospects.map(pid => { const p = P[pid]; return `<a class="sim-item" href="${pHref(p)}" style="grid-template-columns:minmax(0,1fr) 80px">${pname(p, `${fmt.n(p.age, 1)}세 · ${p.roleKo} · ${fmt.n(p.min)}분`)}<span class="num" style="text-align:right">${fmt.won(p.pv)}</span></a>`; }).join("") : `<p class="empty">명단에 24세 이하 출전 선수가 없습니다.</p>`}</div>
    </div>
  </section>

  <section class="grid g-2">
    ${simCard}
    <div class="card"><div class="card-h"><h2>구단 정보</h2></div>
      <dl class="kv">
        <dt>연고</dt><dd>${esc(t.city)}</dd><dt>경기장</dt><dd>${esc(t.stadium)} · 실좌석 ${fmt.n(t.cap)}석</dd>
        <dt>창단</dt><dd>${t.founded}</dd><dt>운영 형태</dt><dd>${esc(t.owner)}</dd>
        <dt>평균 관중</dt><dd>${t.att ? `${fmt.n(t.att)}명${occ != null ? `<div class="occ"><div class="occ-bar"><span style="width:${Math.min(100, occ)}%;background:${chartColor(t.color)}"></span></div><span class="num">좌석 점유율 ${fmt.n(occ, 1)}%</span></div>` : ""}` : "공개 자료 미확보"}</dd>
        <dt>평균 나이</dt><dd>${t.avgAge}세 (출전시간 가중)</dd><dt>외국인</dt><dd>${t.foreign}명</dd>
        <dt>U23 출전 비중</dt><dd>${Math.round(t.u23Share * 100)}%</dd><dt>스쿼드 PV</dt><dd>${fmt.won(t.squadPv)}</dd>
      </dl></div>
  </section>

  <section class="card"><div class="card-h"><h2>선수단</h2><span class="meta" id="tt-cnt"></span></div>
    <div class="chips" id="tt-pos" style="margin-bottom:12px">${[["all", "전체"], ["GK", "GK"], ["DF", "DF"], ["MF", "MF"], ["FW", "FW"]].map(([k, l]) => `<button class="chip" data-v="${k}">${l} <span class="t3">${k === "all" ? roster.length : roster.filter(p => p.group === k).length}</span></button>`).join("")}</div>
    <div class="tbl-wrap"><table class="tbl roster"><thead><tr><th>선수</th><th>포지션</th>${[["age", "나이"], ["apps", "출전", 0], ["min", "출전시간"], ["g", "득점"], ["a", "도움"], ["q", "평점"], ["contract", "계약", 0], ["pv", "PV"]].map(([k, l, s]) => s === 0 ? `<th class="r">${l}</th>` : `<th class="r sortable" data-k="${k}" tabindex="0">${l}<i class="sort-i"></i></th>`).join("")}</tr></thead><tbody id="tt-body"></tbody></table></div></section>`;

  const drawRadar = () => {
    const ser = [{ c: "rgba(255,255,255,.55)", v: axes.map(() => 50), dash: true }, { c: t.color, v: axes.map(a => teamPctl(lg, t, a[0])) }];
    const [ca, cb] = pairColors(t.color, top.color);
    ser[1].c = ca;
    if (S.ovl) ser.push({ c: cb, v: axes.map(a => teamPctl(lg, top, a[0])) });
    $("#tt-radar", view).innerHTML = radar(axes.map(a => a[1]), ser) +
      legend([[ca, t.short], ["rgba(255,255,255,.55)", "리그 평균(50%)"], ...(S.ovl ? [[cb, `${top.short} (닮은 팀 1위 · ${fmt.n(sims[0].s, 0)})`]] : [])]) +
      `<p class="note" style="margin-top:8px">${lg.name} ${lg.teams.length}팀 중 백분위입니다.</p>`;
  };
  $("#tt-ovl", view).onchange = e => { S.ovl = e.target.checked; drawRadar(); };
  drawRadar();
  const drawRoster = () => {
    $$("#tt-pos .chip", view).forEach(c => c.classList.toggle("on", c.dataset.v === S.pos));
    $$(".roster th.sortable", view).forEach(th => { th.classList.toggle("on", th.dataset.k === S.sort); th.dataset.dir = th.dataset.k === S.sort ? (S.dir > 0 ? "asc" : "desc") : ""; th.setAttribute("aria-sort", th.dataset.k === S.sort ? (S.dir > 0 ? "ascending" : "descending") : "none"); });
    const list = roster.filter(p => S.pos === "all" || p.group === S.pos).sort((a, b) => ((a[S.sort] ?? -1e9) - (b[S.sort] ?? -1e9)) * S.dir || b.min - a.min);
    $("#tt-cnt", view).textContent = `${list.length}명 · ${{ age: "나이", min: "출전시간", g: "득점", a: "도움", q: "평점", pv: "PV" }[S.sort]} ${S.dir > 0 ? "오름차순" : "내림차순"}`;
    $("#tt-body", view).innerHTML = list.map(p => `<tr class="link" data-href="${pHref(p)}"><td>${pname(p, p.left ? `시즌 중 이적 · ${p.left}` : psub(p))}</td><td>${esc(p.roleKo)}</td>
      <td class="r num">${fmt.n(p.age, 1)}</td><td class="r num">${p.apps ?? `${p.st}+${p.sb}`} ${dot(isEst(p, "apps"))}</td><td class="r num">${fmt.n(p.min)} ${dot(isEst(p, "min"))}</td>
      <td class="r num">${p.g}</td><td class="r num">${p.a}</td><td class="r num">${fmt.n(p.q, 2)}</td><td class="r num">${p.contract}</td><td class="r num">${fmt.won(p.pv)}</td></tr>`).join("") || `<tr><td colspan="10" class="empty">해당 포지션 선수가 없습니다.</td></tr>`;
    linkRows($("#tt-body", view));
  };
  $$("#tt-pos .chip", view).forEach(c => c.onclick = () => { S.pos = c.dataset.v; drawRoster(); });
  $$(".roster th.sortable", view).forEach(th => {
    const act = () => { if (S.sort === th.dataset.k) S.dir = -S.dir; else { S.sort = th.dataset.k; S.dir = th.dataset.k === "age" ? 1 : -1; } drawRoster(); };
    th.onclick = act; th.onkeydown = e => { if (e.key === "Enter") act(); };
  });
  drawRoster();
}
// 포메이션별 좌표(GK부터 build_data SLOTS 순서). 없는 포메이션은 4-4-2로, 남는 자리는 중앙으로 떨어뜨린다.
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
  const xg = p => p.real && p.real.xg != null ? p.real.xg : p.m && p.m.xg90 != null ? p.m.xg90 * p.min / 90 : null;
  return `<div class="pitch-wrap">
    <svg viewBox="0 0 68 80" preserveAspectRatio="none" aria-hidden="true">
      <rect x=".5" y=".5" width="67" height="79" rx="2" fill="#07130c" stroke="rgba(26,255,156,.55)"/>
      <line x1=".5" y1="40" x2="67.5" y2="40" stroke="rgba(26,255,156,.35)"/>
      <circle cx="34" cy="40" r="7" fill="none" stroke="rgba(26,255,156,.35)"/>
      <rect x="16" y=".5" width="36" height="12" fill="none" stroke="rgba(26,255,156,.35)"/>
      <rect x="16" y="67.5" width="36" height="12" fill="none" stroke="rgba(26,255,156,.35)"/>
    </svg>
    ${t.xi.map((x, i) => { const p = P[x.pid]; if (!p) return ""; const [lx, ly] = lay[i] || [50, 50]; return `
      <a class="pl" href="${pHref(p)}" style="left:${lx}%;top:${ly}%;--tc:${chartColor(t.color)}">
        <span class="dotp">${esc(p.no || "")}</span><b>${esc(p.ko)}</b><small>${fmt.n(p.min)}분</small>
        <span class="pop ${ly < 40 ? "below" : ""} ${lx < 25 ? "al" : lx > 75 ? "ar" : ""}" role="tooltip"><b>${esc(p.ko)} · ${esc(p.roleKo)}</b>
          <span><i>출전시간</i>${fmt.n(p.min)}분</span><span><i>골 · 도움</i>${p.g} · ${p.a}</span>
          <span><i>xG</i>${xg(p) != null ? fmt.n(xg(p), 1) : "–"}</span><span><i>평점</i>${fmt.n(p.q, 2)}</span>
          <span><i>ADIDAS POINT</i>${p.ap != null ? fmt.n(p.ap) : "–"}</span></span></a>`; }).join("")}
  </div>`;
}

function leagueRank(key, t, asc) {
  const arr = TEAMS.filter(x => x[key] != null).map(x => x[key]).sort((a, b) => asc ? a - b : b - a);
  return arr.indexOf(t[key]) + 1;
}


// ------------------------------------------------------------ PLAYERS: 필터 검색 · 데이터별 순위
const METRIC_OPTS = D.metrics.map(([k, l, u]) => `<option value="${k}">${l} (${u})</option>`).join("");
const newF = () => ({ teams: new Set(), roles: new Set(), age: [16, 40], min: 0, pv: [0, 999], nat: "all", mf: [], sort: "pv", dir: -1, q: "" });
const FST = { k1: newF(), k2: newF(), scout: Object.assign(newF(), { min: 600, mf: [{ k: "xg90", p: 70 }] }) };

function playerFilter(box, lg, F, advanced) {
  const full = lg.full;
  const pool = lg.players;
  const teamsIn = lg.teams.filter(t => pool.some(p => p.team === t.id));
  box.innerHTML = `
  <div class="filters">
    <button class="btn fbar" id="f-toggle" aria-expanded="false" aria-controls="f-panel"><i data-i="filter"></i>검색 조건<span class="t3" id="f-sum"></span></button>
    <aside class="card fpanel" id="f-panel">
      <div class="fsec"><h3>팀</h3><div class="chips" id="f-team">${teamsIn.map(t => `<button class="chip" data-v="${t.id}" style="--cc:${t.color}"><span class="cdot"></span>${esc(t.short)}</button>`).join("")}</div></div>
      <div class="fsec"><h3>포지션</h3><div class="chips" id="f-role">${ROLES.map(([k, l], i) => `<button class="chip" data-v="${k}">${l}</button>`).join("")}</div></div>
      <div class="fsec"><h3>국적</h3><div class="chips" id="f-nat">
        <button class="chip" data-v="all">전체</button><button class="chip" data-v="KOR">국내</button><button class="chip" data-v="FOR">외국인</button></div></div>
      <div class="fsec"><h3>나이</h3><div class="rng">
        <input class="inp num" type="number" id="f-a0" value="${F.age[0]}" min="15" max="45" aria-label="최소 나이">
        <input class="inp num" type="number" id="f-a1" value="${F.age[1]}" min="15" max="45" aria-label="최대 나이"></div></div>
      ${full ? `
      <div class="fsec"><h3>최소 출전시간 <span class="count" id="f-minv">${F.min}분</span></h3>
        <input type="range" id="f-min" min="0" max="3000" step="100" value="${F.min}"></div>
      <div class="fsec"><h3>PV 범위(억원)</h3><div class="rng">
        <input class="inp num" type="number" id="f-p0" value="${F.pv[0]}" min="0" aria-label="최소 PV">
        <input class="inp num" type="number" id="f-p1" value="${F.pv[1]}" min="0" aria-label="최대 PV"></div></div>
      ${advanced ? `<div class="fsec"><h3>세부 지표 조건</h3>
        <p class="note">같은 포지션 그룹 안 백분위 하한. 피지컬·오프더볼 지표는 모델 추정값입니다.</p>
        <div id="f-mf" class="fsec"></div>
        <button class="btn" id="f-add"><i data-i="plus"></i>조건 추가</button></div>` : ""}` : ""}
      <button class="btn" id="f-reset">초기화</button>
    </aside>
    <section class="card" style="min-width:0">
      <div class="card-h"><h2>선수 목록</h2><span class="count" id="f-count"></span>
        <input class="inp" id="f-q" placeholder="이름 검색" style="margin-left:auto;width:180px" value="${esc(F.q)}"></div>
      <div class="tbl-wrap" id="p-tbl"></div>
    </section>
  </div>`;
  const chipSet = (sel, set) => $$(sel + " .chip", box).forEach(c => {
    c.classList.toggle("on", set.has(c.dataset.v));
    c.onclick = () => { set.has(c.dataset.v) ? set.delete(c.dataset.v) : set.add(c.dataset.v); chipSet(sel, set); draw(); };
  });
  chipSet("#f-team", F.teams); chipSet("#f-role", F.roles);
  $$("#f-nat .chip", box).forEach(c => {
    c.classList.toggle("on", c.dataset.v === F.nat);
    c.onclick = () => { F.nat = c.dataset.v; $$("#f-nat .chip", box).forEach(x => x.classList.toggle("on", x === c)); draw(); };
  });
  const num = (id, fn) => { const el = $(id, box); if (el) el.addEventListener("input", e => { fn(+e.target.value); draw(); }); };
  num("#f-a0", v => F.age[0] = v); num("#f-a1", v => F.age[1] = v);
  num("#f-p0", v => F.pv[0] = v); num("#f-p1", v => F.pv[1] = v || 999);
  if ($("#f-min", box)) $("#f-min", box).addEventListener("input", e => { F.min = +e.target.value; $("#f-minv", box).textContent = `${F.min}분`; draw(); });
  $("#f-q", box).addEventListener("input", e => { F.q = e.target.value.trim(); draw(); });
  if ($("#f-add", box)) $("#f-add", box).onclick = () => { F.mf.push({ k: "xg90", p: 70 }); mfDraw(); draw(); };
  $("#f-toggle", box).onclick = e => { const pn = $("#f-panel", box); const o = pn.classList.toggle("open"); e.currentTarget.setAttribute("aria-expanded", o); };
  $("#f-reset", box).onclick = () => { Object.assign(F, newF(), { sort: full ? "pv" : "g" }); playerFilter(box, lg, F, advanced); icons(box); };

  function mfDraw() {
    const el = $("#f-mf", box); if (!el) return;
    el.innerHTML = F.mf.map((m, i) => `<div class="mf-row">
      <select data-i="${i}" class="mf-k">${METRIC_OPTS}</select>
      <input class="inp num mf-p" data-i="${i}" type="number" min="0" max="99" value="${m.p}" aria-label="백분위 하한">
      <button class="x-btn" data-i="${i}" aria-label="조건 삭제">×</button></div>`).join("");
    $$(".mf-k", el).forEach(s => { s.value = F.mf[s.dataset.i].k; s.onchange = () => { F.mf[s.dataset.i].k = s.value; draw(); }; });
    $$(".mf-p", el).forEach(s => s.oninput = () => { F.mf[s.dataset.i].p = +s.value; draw(); });
    $$(".x-btn", el).forEach(b => b.onclick = () => { F.mf.splice(+b.dataset.i, 1); mfDraw(); draw(); });
  }
  mfDraw();

  function filtered() {
    return pool.filter(p =>
      (!F.teams.size || F.teams.has(p.team)) && (!F.roles.size || F.roles.has(p.role)) &&
      (F.nat === "all" || (F.nat === "KOR" ? p.nat === "KOR" : p.nat !== "KOR")) &&
      p.age >= F.age[0] && p.age <= F.age[1] + .99 &&
      (!full || (p.min >= F.min && p.pv >= F.pv[0] && p.pv <= F.pv[1])) &&
      (!F.q || p.ko.includes(F.q) || p.en.toLowerCase().includes(F.q.toLowerCase())) &&
      (!full || !advanced || F.mf.every(m => p.role !== "GK" && (pct(p, m.k) ?? -1) >= m.p)));
  }
  function draw() {
    const list = filtered();
    const extra = advanced ? F.mf.map(m => m.k).filter((k, i, a) => a.indexOf(k) === i) : [];
    const cols = full ? [
      ["ko", "선수", p => pname(p, psub(p)), false],
      ["team", "팀", p => teamTag(p.team), false],
      ["role", "포지션", p => esc(p.roleKo), false],
      ["age", "나이", p => `${fmt.n(p.age, 1)} ${isEst(p, "age") ? dot(true) : ""}`, true],
      ["min", "출전(분)", p => `${fmt.n(p.min)} ${dot(isEst(p, "min"))}`, true],
      ["g", "득점", p => p.g, true], ["a", "도움", p => p.a, true],
      ["q", "평점", p => `${fmt.n(p.q, 2)} ${dot(isEst(p, "rt"))}`, true],
      ...extra.map(k => [k, MET[k].l, p => `${fmt.m(k, p.m[k])} <span class="meta">${pct(p, k) ?? ""}</span>`, true]),
      ["pv", "PV", p => `<b style="font-weight:600;color:var(--t1)">${fmt.won(p.pv)}</b>`, true],
    ] : [
      ["ko", "선수", p => pname(p, psub(p)), false],
      ["team", "팀", p => teamTag(p.team), false],
      ["role", "포지션", p => esc(p.roleKo), false],
      ["age", "나이", p => `${fmt.n(p.age, 0)} ${dot(true)}`, true],
      ["g", "득점", p => p.g, true], ["a", "도움", p => p.a, true], ["ga", "공격 포인트", p => p.g + p.a, true],
      ["memo", "메모", p => `<span class="meta">${esc(p.memo || "")}</span>`, false],
    ];
    const val = (p, k) => k === "ga" ? p.g + p.a : k in p ? p[k] : (p.m ? p.m[k] ?? -1 : -1);
    if (!cols.find(c => c[0] === F.sort)) F.sort = full ? "pv" : "g";
    list.sort((a, b) => { const x = val(a, F.sort), y = val(b, F.sort); return (typeof x === "string" ? x.localeCompare(y) : x - y) * F.dir; });
    $("#f-count", box).textContent = `${list.length}명`;
    const key = [...F.teams, ...F.roles, F.nat, F.q, F.min, F.age, F.pv, F.sort, F.dir].join("|");
    if (F._key !== key) { F._key = key; F._n = 30; }
    const shown = list.slice(0, F._n);
    $("#p-tbl", box).innerHTML = list.length ? `<table class="tbl"><thead><tr>${cols.map(([k, l, , r]) =>
      `<th class="sort ${r ? "r" : ""} ${F.sort === k ? "on" : ""}" data-k="${k}">${l}${F.sort === k ? (F.dir < 0 ? " ↓" : " ↑") : ""}</th>`).join("")}</tr></thead>
      <tbody>${shown.map(p => `<tr class="link" data-href="${pHref(p)}">${cols.map(([k, , f, r]) => `<td class="${r ? "r num" : ""}">${f(p)}</td>`).join("")}</tr>`).join("")}</tbody></table>${list.length > shown.length ? `<div class="more-row"><button class="btn" id="p-more">더 보기 (${list.length - shown.length}명 남음)</button></div>` : ""}`
      : `<div class="empty">조건에 맞는 선수가 없습니다. 조건을 하나씩 풀어 보세요.</div>`;
    $$("#p-tbl th.sort", box).forEach(th => th.onclick = () => {
      if (F.sort === th.dataset.k) F.dir *= -1; else { F.sort = th.dataset.k; F.dir = -1; }
      draw();
    });
    linkRows($("#p-tbl", box));
    if ($("#p-more", box)) $("#p-more", box).onclick = () => { F._n += 30; draw(); };
  }
  draw();
}

const P_RANK = [
  ["pv", "PV(억원)", p => p.pv, "won"], ["q", "평점", p => p.q, 2], ["ga", "공격 포인트", p => p.g + p.a, 0], ["g", "득점", p => p.g, 0], ["a", "도움", p => p.a, 0],
  ["ap", "ADIDAS POINT (시즌 누적)", p => p.ap, 0], ["ap90", "ADIDAS POINT (90분당)", p => p.ap != null && p.min ? p.ap / p.min * 90 : null, 0],
  ...D.metrics.map(([k, l, u, , rev]) => [k, `${l} (${u})${rev ? " · 낮은 순" : ""}`, p => p.m[k], "m"]),
  ["value", "가성비(PV ÷ 추정 연봉)", p => p.wage ? p.pv / p.wage : null, 2],
];
const K2_RANK = [["ga", "공격 포인트", p => p.g + p.a, 0], ["g", "득점", p => p.g, 0], ["a", "도움", p => p.a, 0]];
const RST = { k1: { m: "pv", role: "all", minMin: 900 }, k2: { m: "pv", role: "all", minMin: 900 }, scout: { m: "xg90", role: "all", minMin: 900, lg: "k1" } };

function playerRank(box, lg, S) {
  const opts = lg.full ? P_RANK : K2_RANK;
  if (!opts.find(o => o[0] === S.m)) S.m = opts[0][0];
  box.innerHTML = `<section class="card">
    <div class="row">
      <label class="field"><span>지표</span><select id="rk-m">${opts.map(([k, l]) => `<option value="${k}" ${k === S.m ? "selected" : ""}>${esc(l)}</option>`).join("")}</select></label>
      <label class="field"><span>포지션</span><select id="rk-r"><option value="all">전체</option>${ROLES.map(([k, l]) => `<option value="${k}" ${k === S.role ? "selected" : ""}>${l}</option>`).join("")}</select></label>
      ${lg.full ? `<label class="field"><span>최소 출전시간</span><select id="rk-min">${[0, 450, 900, 1500, 2000].map(v => `<option value="${v}" ${v === S.minMin ? "selected" : ""}>${v}분</option>`).join("")}</select></label>` : ""}
    </div>
    <div class="tbl-wrap" id="rk-tbl" style="margin-top:16px"></div></section>`;
  const draw = () => {
    const [k, l, f, d] = opts.find(o => o[0] === S.m);
    const list = lg.players.filter(p => (S.role === "all" || p.role === S.role) && (!lg.full || p.min >= S.minMin) && f(p) != null)
      .sort((a, b) => (MET[k] && MET[k].rev ? f(a) - f(b) : f(b) - f(a))).slice(0, 30);
    const max = Math.max(...list.map(f), .001);
    const estK = MET[k] ? (p => !p.mReal.includes(k)) : k === "q" ? (p => isEst(p, "rt")) : k === "pv" || k === "value" ? () => true : () => false;
    const show = v => d === "won" ? fmt.won(v) : d === "m" ? fmt.m(k, v) : fmt.n(v, d);
    $("#rk-tbl", box).innerHTML = list.length ? `<table class="tbl"><thead><tr><th>#</th><th>선수</th><th>팀</th><th>포지션</th><th class="r">나이</th>${lg.full ? `<th class="r">출전시간</th>` : ""}<th style="width:30%">${esc(l)}</th><th class="r">값</th></tr></thead><tbody>
      ${list.map((p, i) => `<tr class="link" data-href="${pHref(p)}"><td class="rank-n">${i + 1}</td><td>${pname(p)}</td><td>${teamTag(p.team)}</td><td>${esc(p.roleKo)}</td>
        <td class="r num">${fmt.n(p.age, lg.full ? 1 : 0)}</td>${lg.full ? `<td class="r num">${fmt.n(p.min)}</td>` : ""}<td>${bar(f(p), max, i < 3 ? ACC : MUTE)}</td>
        <td class="r num">${lg.full ? dot(estK(p)) : ""} ${show(f(p))}</td></tr>`).join("")}</tbody></table>` : `<div class="empty">조건에 맞는 선수가 없습니다.</div>`;
    linkRows($("#rk-tbl", box));
  };
  $("#rk-m", box).onchange = e => { S.m = e.target.value; draw(); };
  $("#rk-r", box).onchange = e => { S.role = e.target.value; draw(); };
  if ($("#rk-min", box)) $("#rk-min", box).onchange = e => { S.minMin = +e.target.value; draw(); };
  draw();
}

function viewPlayers(view, lg, tab) {
  const base = `#/${lg.key}/players`;
  view.innerHTML = pageHead(view, lg.key, `${lg.name} · 선수 분석`, tab === "rank" ? `${lg.name} 선수 순위` : `${lg.name} 선수`,
    "") +
    tabs([["list", "선수 목록", base], ["rank", "순위", `${base}/rank`]], tab) + `<div id="pv-box" style="margin-top:24px"></div>`;
  const box = $("#pv-box", view);
  if (tab === "rank") playerRank(box, lg, RST[lg.key]);
  else playerFilter(box, lg, FST[lg.key], lg.full);
}
// ------------------------------------------------------------ SIMILARITY ENGINE
const FEATS = D.metrics.map(m => m[0]);
const GKF = D.gkMetrics.map(m => m[0]);
const stats = {};
function zstats(keys, pool, tag) {
  if (stats[tag]) return stats[tag];
  const s = {};
  keys.forEach(k => {
    const v = pool.map(p => p.m[k]).filter(x => x != null);
    const mu = v.reduce((a, b) => a + b, 0) / v.length;
    const sd = Math.sqrt(v.reduce((a, b) => a + (b - mu) ** 2, 0) / v.length) || 1;
    s[k] = [mu, sd];
  });
  return (stats[tag] = s);
}
function similarPlayers(target, opt) {
  const gk = target.role === "GK";
  const keys = gk ? GKF : FEATS;
  const pool = LIVE.filter(p => (p.role === "GK") === gk && p.id !== target.id && p.min >= (opt.minMin ?? 400) && (!opt.lg || opt.lg === "all" || p.league === opt.lg));
  const s = zstats(keys, LIVE.filter(p => (p.role === "GK") === gk), gk ? "gk" : "of");
  const grp = gk ? Object.fromEntries(D.gkMetrics.map(m => [m[0], m[3]])) : Object.fromEntries(D.metrics.map(m => [m[0], m[3]]));
  const w = opt.w;
  const z = (p, k) => ((p.m[k] ?? s[k][0]) - s[k][0]) / s[k][1];
  const out = [];
  pool.forEach(p => {
    if (opt.sameRole && p.role !== target.role) return;
    if (opt.maxPv && p.pv > opt.maxPv) return;
    if (opt.maxAge && p.age > opt.maxAge) return;
    if (opt.otherTeam && p.team === target.team) return;
    let d = 0, wsum = 0;
    keys.forEach(k => {
      const wk = gk ? 1 : (w[grp[k]] ?? 1);
      if (!wk) return;
      d += wk * (z(p, k) - z(target, k)) ** 2; wsum += wk;
    });
    if (opt.level) {
      const lq = 2 * (((p.q - target.q) / 0.25) ** 2) + 1 * ((Math.log(p.pv + 1) - Math.log(target.pv + 1)) / 0.6) ** 2;
      d += lq; wsum += 3;
    }
    const rd = Math.sqrt(d / Math.max(wsum, 1));
    let sc = 100 * Math.exp(-0.4 * rd * rd);
    if (p.role !== target.role) sc *= 0.9;
    out.push({ p, s: sc });
  });
  return out.sort((a, b) => b.s - a.s);
}


// ------------------------------------------------------------ PLAYER DETAIL
const GKEYS = ["att", "pas", "def", "phy", "off"];
function viewPlayer(view, lg, id) {
  const p = P[id];
  if (!p) { view.innerHTML = `<div class="empty">선수를 찾을 수 없습니다.</div>`; return; }
  const t = T[p.team];
  const b = p.pvb;
  const gk = p.role === "GK";
  const metrics = gk ? D.gkMetrics : D.metrics;
  const groups = {};
  metrics.forEach(([k, l, u, g]) => (groups[g] = groups[g] || []).push([k, l, u]));
  const sims = similarPlayers(p, { w: { att: 1, pas: 1, def: 1, phy: 1, off: 1 }, level: true }).slice(0, 5);
  const wfMax = Math.max(b.uv, b.ev, b.op, 1);
  const radAxes = gk ? D.gkMetrics.slice(0, 8).map(m => m[1]) : GKEYS.map(g => GROUPS[g][0].split(" ")[0]);
  const radVals = gk ? D.gkMetrics.slice(0, 8).map(m => pct(p, m[0]) ?? 0) : GKEYS.map(g => groupPct(p, g));
  view.innerHTML = pageHead(view, lg.key, `${lg.name} · 선수 분석`, p.ko, `${esc(t.ko)} · ${esc(p.roleKo)} · 등번호 ${esc(p.no || "–")}`,
    `<a class="btn primary" href="#/scout/compare/${p.id}"><i data-i="git"></i>비교 · 대체 선수 찾기</a>`) + `
  <section class="hero">
    <div class="card">
      <div class="ph">
        ${minipitch(p.role, t.color)}
        <div>
          <p style="font-size:17px;font-weight:700">${esc(p.en || p.ko)}</p>
          <p class="meta" style="margin-top:4px">${teamTag(p.team)} · ${esc(p.roleKo)}</p>
          <p class="en">${esc(psub(p))}${p.height ? ` · ${p.height}cm` : ""}${p.loan ? ` · ${esc(p.loan)}` : ""}${p.own ? ` · 원소속 ${esc(p.own)}` : ""}${p.left ? ` · ${esc(p.left)}` : ""}</p>
        </div>
      </div>
      <div class="facts">
        <div><div class="k">나이 ${dot(isEst(p, "age"))}</div><div class="v">${fmt.n(p.age, 1)}</div></div>
        <div><div class="k">출전 ${dot(isEst(p, "apps"))}</div><div class="v">${p.apps ?? `${p.st}<span class="t3">+${p.sb}</span>`}</div></div>
        <div><div class="k">출전시간 ${dot(isEst(p, "min"))}</div><div class="v">${fmt.n(p.min)}분</div></div>
        <div><div class="k">평점 ${dot(isEst(p, "rt"))}</div><div class="v">${fmt.n(p.q, 2)}</div></div>
        <div><div class="k">${gk ? "클린시트" : "득점"} ${dot(false)}</div><div class="v">${gk ? (p.real.cs ?? "–") : p.g}</div></div>
        <div><div class="k">${gk ? "실점" : "도움"} ${dot(gk ? p.real.ga == null : false)}</div><div class="v">${gk ? (p.real.ga ?? "–") : p.a}</div></div>
        <div><div class="k">계약 만료 ${dot(true)}</div><div class="v">${p.contract}</div></div>
        <div><div class="k">추정 연봉 ${dot(true)}</div><div class="v">${p.wage != null ? fmt.won(p.wage) : "–"}</div></div>
      </div>
      ${p.real.xg != null || p.ap != null ? `<p class="note" style="margin-top:12px">시즌 누적 공식 기록(K리그 데이터 포털): ${[
        p.real.xg != null ? `np-xG ${fmt.n(p.real.xg, 2)} · PK 제외 득점 ${p.real.npg}` : "",
        p.ap != null ? `ADIDAS POINT ${fmt.n(p.ap)}점(공격 ${fmt.n(p.apAtt)} · 패스 ${fmt.n(p.apPas)} · 수비 ${fmt.n(p.apDef)}${gk ? ` · 골키퍼 ${fmt.n(p.apGk)}` : ""})` : "",
        p.yc != null ? `경고 ${p.yc} · 퇴장 ${p.rc}` : ""].filter(Boolean).join(" · ")}</p>` : ""}
      ${p.split ? `<p class="note" style="margin-top:8px">시즌 중 이적: ${p.split.map(x => `${esc(T[x.team].short)} ${fmt.n(x.min)}분 ${x.g}골 ${x.a}도움`).join(" → ")}. 위 기록과 지표는 두 구단 합계입니다.</p>` : ""}
      ${p.other ? `<p class="note" style="margin-top:8px">다른 리그 기록: ${p.other.map(x => `<a href="#/${x.league === "K2" ? "k2" : "k1"}/player/${x.id}">${x.league === "K2" ? "K리그2" : "K리그1"} ${esc(T[x.team].short)}</a> ${fmt.n(x.min)}분 ${x.g}골 ${x.a}도움`).join(" · ")} (리그별로 따로 셉니다)</p>` : ""}
    </div>
    <div class="card">
      <div class="card-h" style="margin-bottom:0"><h2>PV · 선수가치</h2><a class="more" href="#/value/pv">산정 기준</a><a class="more" href="#/value/kpv?open=${encodeURIComponent(p.id)}">KPV 보기</a></div>
      <div class="pv-fig">${fmt.pv(p.pv)}</div><span class="pv-unit">억원</span>
      <p class="meta">추정 범위 ${fmt.pv(p.pvLo)} ~ ${fmt.pv(p.pvHi)}억원 · 불확실성 ±${Math.round(b.unc * 100)}%</p>
      <div class="wf">
        <div class="wf-row"><span class="t2">사용가치 (DCF)</span>${bar(b.uv, wfMax, INK)}<span class="v">${fmt.n(b.uv, 1)}</span></div>
        <div class="wf-row"><span class="t2">교환가치 (거래 배수)</span>${bar(b.ev, wfMax, INK)}<span class="v">${fmt.n(b.ev, 1)}</span></div>
        <div class="wf-row"><span class="t2">성장 옵션</span>${bar(b.op, wfMax, ACC)}<span class="v">${fmt.n(b.op, 1)}</span></div>
      </div>
      <p class="note" style="margin-top:14px">기여 승점 ${fmt.n(b.par, 2)}점 × 승점 시장가 ${p.league === "K2" ? D.params.priceK2 : D.params.price}억원 = 연간 기여 ${fmt.n(b.annual, 1)}억원,
        잔여 계약 ${b.years}년, 계약 계수 ${b.cf}, 시장 배수 ${fmt.n(b.mult, 2)}${b.export > 1 ? ", 해외 이적 프리미엄 1.15" : ""}${b.gaPrem > 1 ? `, 공격 포인트 프리미엄 ${fmt.n(b.gaPrem, 2)}` : ""}.</p>
    </div>
  </section>

  <section class="grid g-main">
    <div class="card">
      <div class="card-h"><h2>세부 지표 백분위</h2><span class="meta">${gk ? "골키퍼" : { DF: "수비수", MF: "미드필더", FW: "공격수" }[p.group]} ${lg.name} 600분 이상 ${(POOL[p.league + p.group] || []).length}명 대비</span></div>
      ${Object.entries(groups).map(([g, rows]) => `
        <h3 class="group-h" style="--c:${GROUPS[g][1]}">${GROUPS[g][0]}</h3>
        <div class="pct-list">${rows.map(([k, l]) => {
          const pc = pct(p, k); const est = !p.mReal.includes(k);
          return `<div class="pct-row"><span class="lab">${dot(est)}${esc(l)}</span>${bar(pc ?? 0, 100, pctColor(pc))}
            <span class="v">${fmt.m(k, p.m[k])}</span><span class="p">${pc ?? "–"}</span></div>`; }).join("")}</div>`).join("")}
      <p class="note" style="margin-top:16px">채운 점은 공개 기록, 빈 점은 역할·평점·출전 기록으로 만든 모델 추정값입니다.</p>
    </div>
    <div style="display:flex;flex-direction:column;gap:16px">
      <div class="card"><div class="card-h"><h2>원형 다이어그램</h2><span class="meta">${gk ? "골키핑 지표" : "영역별 평균"} 백분위</span></div>
        ${radar(radAxes, [{ c: t.color, v: radVals }], 300)}</div>
      <div class="card">
        <div class="card-h"><h2>유사 선수</h2><a class="more" href="#/scout/compare/${p.id}">대체 선수 찾기</a></div>
        ${sims.map(s => `<a class="sim-item compact" href="${pHref(s.p)}">
          ${minipitch(s.p.role, tc(s.p.team)).replace('class="minipitch"', 'class="minipitch" style="width:28px;height:40px"')}
          ${pname(s.p, `${T[s.p.team].short} · ${s.p.roleKo} · ${fmt.n(s.p.age, 0)}세 · ${fmt.won(s.p.pv)}`)}
          <span class="sim-score">${fmt.n(s.s, 0)}</span></a>`).join("")}
      </div>
    </div>
  </section>`;
}

// ------------------------------------------------------------ SCOUTING
const SCOUT = {};
const scoutTabs = () => ""; // 하위 메뉴(상단 둘째 줄)가 같은 역할을 한다
const SQ = { q: "", lg: "all", role: "all" };

SCOUT.search = view => {
  view.innerHTML = pageHead(view, "scout", "스카우팅", "선수·구단 검색", "") + scoutTabs("search") + `
  <section class="card" style="margin-top:24px">
    <div class="row">
      <label class="search" style="width:auto;flex:1;background:#202020"><i data-i="search"></i><input id="ss-q" type="search" placeholder="선수·팀 이름 (한글 또는 영문)" value="${esc(SQ.q)}" autocomplete="off"></label>
      <div class="chips" id="ss-lg"><button class="chip" data-v="all">전체</button><button class="chip" data-v="k1">K리그1</button><button class="chip" data-v="k2">K리그2</button></div>
      <select id="ss-r"><option value="all">전체 포지션</option>${ROLES.map(([k, l]) => `<option value="${k}" ${SQ.role === k ? "selected" : ""}>${l}</option>`).join("")}</select>
    </div>
  </section>
  <section class="grid g-main">
    <div class="card"><div class="card-h"><h2>선수</h2><span class="count" id="ss-pc"></span></div><div id="ss-p"></div></div>
    <div class="card"><div class="card-h"><h2>구단</h2><span class="count" id="ss-tc"></span></div><div id="ss-t"></div></div>
  </section>`;
  const draw = () => {
    $$("#ss-lg .chip", view).forEach(c => c.classList.toggle("on", c.dataset.v === SQ.lg));
    const s = SQ.q.toLowerCase();
    const inLg = x => SQ.lg === "all" || (x.league === "K2" ? "k2" : "k1") === SQ.lg;
    const ps = LIVE.filter(p => inLg(p) && (SQ.role === "all" || p.role === SQ.role) && (!s || p.ko.includes(SQ.q) || p.en.toLowerCase().includes(s)))
      .sort((a, b) => (b.pv ?? (b.g + b.a) / 3) - (a.pv ?? (a.g + a.a) / 3));
    const ts = [...TEAMS, ...K2T].filter(t => inLg(t) && (!s || t.ko.includes(SQ.q) || t.en.toLowerCase().includes(s) || (t.short || "").includes(SQ.q)));
    $("#ss-pc", view).textContent = `${ps.length}명`;
    $("#ss-tc", view).textContent = `${ts.length}팀`;
    $("#ss-p", view).innerHTML = ps.slice(0, 30).map(p => `<a class="qrow" href="${pHref(p)}">
        <span class="thumb" style="--tc:${tc(p.team)}">${esc(p.role)}</span>
        ${pname(p, `${T[p.team].short} · ${lgOf(p).name} · ${p.roleKo} · ${fmt.n(p.age, 0)}세`)}
        <span class="fig">${p.pv != null ? fmt.won(p.pv) : `${p.g}골 ${p.a}도움`}</span>
        ${p.m ? `<span class="btn sm tint" data-cmp="${p.id}">비교</span>` : `<span class="pill">기본 기록</span>`}</a>`).join("") || `<div class="empty">검색 결과가 없습니다.</div>`;
    $("#ss-t", view).innerHTML = ts.slice(0, 30).map(t => `<a class="qrow" href="${tHref(t)}">
        <span class="thumb" style="--tc:${t.color}">${esc(t.short.slice(0, 1))}</span>
        <div class="pname"><b>${esc(t.ko)}</b><small>${t.league === "K2" ? "K리그2" : "K리그1"} · ${t.rank}위 · 승점 ${t.pts}</small></div>
        <span class="fig">${fmt.sgn(t.gf - t.ga)}</span><span></span></a>`).join("") || `<div class="empty">검색 결과가 없습니다.</div>`;
    $$("[data-cmp]", view).forEach(b => b.addEventListener("click", e => { e.preventDefault(); go(`#/scout/compare/${b.dataset.cmp}`); }));
    icons(view);
  };
  $("#ss-q", view).addEventListener("input", e => { SQ.q = e.target.value.trim(); draw(); });
  $$("#ss-lg .chip", view).forEach(c => c.onclick = () => { SQ.lg = c.dataset.v; draw(); });
  $("#ss-r", view).onchange = e => { SQ.role = e.target.value; draw(); };
  draw();
  setTimeout(() => $("#ss-q", view) && $("#ss-q", view).focus(), 50);
};

SCOUT.rank = view => {
  const S = RST.scout;
  view.innerHTML = pageHead(view, "scout", "스카우팅", "지표별 선수 순위", "") + scoutTabs("rank") + `
  <div class="chips" id="sr-lg" style="margin-top:16px"><button class="chip" data-v="k1">K리그1</button><button class="chip" data-v="k2">K리그2</button></div>
  <div id="sr" style="margin-top:16px"></div>`;
  const draw = () => {
    $$("#sr-lg .chip", view).forEach(c => c.classList.toggle("on", c.dataset.v === S.lg));
    playerRank($("#sr", view), LG[S.lg], S);
  };
  $$("#sr-lg .chip", view).forEach(c => c.onclick = () => { S.lg = c.dataset.v; draw(); });
  draw();
};

SCOUT.filter = view => {
  view.innerHTML = pageHead(view, "scout", "스카우팅", "조건으로 선수 찾기", "K리그1 선수 기준입니다.") + scoutTabs("filter") + `<div id="sf" style="margin-top:24px"></div>`;
  playerFilter($("#sf", view), LG.k1, FST.scout, true);
};

const SIM = { id: null, sel: null, mode: "transfer", lg: "all", w: { att: 1, pas: 1, def: 1, phy: 1, off: 1 }, maxPv: 0, maxAge: 0 };
SCOUT.compare = (view, id) => {
  if (id && P[id] && P[id].m) { if (SIM.id !== id) SIM.sel = null; SIM.id = id; }
  if (!SIM.id) SIM.id = LIVE.slice().sort((a, b) => b.pv - a.pv)[0].id;
  const A = P[SIM.id];
  const opts = sel => LIVE.slice().sort((a, b) => a.league.localeCompare(b.league) || a.team.localeCompare(b.team) || b.pv - a.pv)
    .map(p => `<option value="${p.id}" ${p.id === sel ? "selected" : ""}>${esc(T[p.team].short)} · ${esc(p.ko)} (${p.role})</option>`).join("");
  view.innerHTML = pageHead(view, "scout", "스카우팅", "선수 비교", "두 선수를 나란히 비교하고 닮은 선수를 찾습니다.") + scoutTabs("compare") + `
  <section class="card" style="margin-top:24px">
    <div class="sel-row">
      <label class="field"><span>기준 선수</span><select id="c-a">${opts(A.id)}</select></label>
      <label class="field"><span>비교 선수 (아래 후보를 눌러도 바뀝니다)</span><select id="c-b"></select></label>
    </div>
  </section>
  <section class="grid g-2">
    <div class="card" id="c-rad"></div>
    <div class="card" id="c-rows"></div>
  </section>
  <section class="card">
    <div class="card-h"><h2>대체 선수 찾기</h2><span class="meta" id="s-cnt"></span></div>
    <div class="row" style="align-items:flex-end;gap:16px">
      <div class="chips" id="s-mode">
        <button class="chip" data-v="transfer">이적 대체 · 같은 포지션 · 다른 팀</button>
        <button class="chip" data-v="style">스타일만 · 수준 제외</button>
        <button class="chip" data-v="level">스타일과 수준 · 포지션 무관</button>
      </div>
      <div class="chips" id="s-lg"><button class="chip" data-v="all">두 리그</button><button class="chip" data-v="K1">K리그1</button><button class="chip" data-v="K2">K리그2</button></div>
      <label class="field"><span>최대 PV(억원, 0 = 제한 없음)</span><input class="inp num" type="number" id="s-pv" value="${SIM.maxPv}" min="0" style="width:150px"></label>
      <label class="field"><span>최대 나이(0 = 제한 없음)</span><input class="inp num" type="number" id="s-age" value="${SIM.maxAge}" min="0" style="width:130px"></label>
    </div>
    ${A.role === "GK" ? `<p class="note" style="margin-top:14px">골키퍼는 골키핑 지표 전체를 같은 가중치로 비교합니다.</p>` : `
    <div class="wts" id="s-w" style="margin-top:18px">
      ${GKEYS.map(k => `<label>${GROUPS[k][0].split(" ")[0]} 가중치 <span class="v" id="wv-${k}">${SIM.w[k]}</span><input type="range" min="0" max="3" step="0.5" value="${SIM.w[k]}" data-k="${k}" style="accent-color:${GROUPS[k][1]}"></label>`).join("")}
    </div>`}
    <div id="s-list" style="margin-top:16px"></div>
  </section>`;
  $("#c-a", view).onchange = e => go(`#/scout/compare/${e.target.value}`);
  $("#c-b", view).onchange = e => { SIM.sel = e.target.value; compare(); };
  $$("#s-mode .chip", view).forEach(c => c.onclick = () => { SIM.mode = c.dataset.v; draw(); });
  $$("#s-lg .chip", view).forEach(c => c.onclick = () => { SIM.lg = c.dataset.v; draw(); });
  $("#s-pv", view).oninput = e => { SIM.maxPv = +e.target.value; draw(); };
  $("#s-age", view).oninput = e => { SIM.maxAge = +e.target.value; draw(); };
  $$("#s-w input", view).forEach(r => r.oninput = () => { SIM.w[r.dataset.k] = +r.value; $(`#wv-${r.dataset.k}`, view).textContent = r.value; draw(); });

  function draw() {
    $$("#s-mode .chip", view).forEach(c => c.classList.toggle("on", c.dataset.v === SIM.mode));
    $$("#s-lg .chip", view).forEach(c => c.classList.toggle("on", c.dataset.v === SIM.lg));
    const res = similarPlayers(A, { w: SIM.w, level: SIM.mode !== "style", sameRole: SIM.mode === "transfer",
      otherTeam: SIM.mode === "transfer", lg: SIM.lg, maxPv: SIM.maxPv || 0, maxAge: SIM.maxAge || 0 }).slice(0, 15);
    $("#s-cnt", view).textContent = `상위 ${res.length}명 · 유사도 0~100`;
    if (!SIM.sel || SIM.sel === A.id) SIM.sel = res[0] && res[0].p.id;
    $("#s-list", view).innerHTML = res.length ? res.map((r, i) => `<div class="qrow sim-pick" data-id="${r.p.id}" style="cursor:pointer;grid-template-columns:auto minmax(0,1fr) minmax(80px,200px) auto auto;${r.p.id === SIM.sel ? "background:var(--accent-soft)" : ""}">
        <span class="rank-n">${i + 1}</span>
        ${pname(r.p, `${T[r.p.team].short} · ${r.p.roleKo} · ${fmt.n(r.p.age, 0)}세 · PV ${fmt.won(r.p.pv)} · 연봉 ${fmt.won(r.p.wage)}`)}
        ${bar(r.s, 100, i < 3 ? ACC : MUTE)}<span class="sim-score">${fmt.n(r.s, 0)}</span>
        <a class="btn sm" href="${pHref(r.p)}">프로필</a></div>`).join("")
      : `<div class="empty">조건을 만족하는 후보가 없습니다.</div>`;
    $$("#s-list .sim-pick", view).forEach(el => el.addEventListener("click", e => { if (e.target.closest("a")) return; SIM.sel = el.dataset.id; draw(); }));
    compare();
  }
  function compare() {
    const B = P[SIM.sel];
    $("#c-b", view).innerHTML = opts(SIM.sel);
    if (!B) return;
    const ca = "var(--ser-a)", cb = "var(--ser-b)";
    const gk = A.role === "GK" || B.role === "GK";
    const axes = gk ? D.gkMetrics.slice(0, 8).map(m => m[1]) : GKEYS.map(g => GROUPS[g][0].split(" ")[0]);
    const val = p => gk ? D.gkMetrics.slice(0, 8).map(m => pct(p, m[0]) ?? 0) : GKEYS.map(g => groupPct(p, g));
    const one = similarPlayers(A, { w: SIM.w, level: true, minMin: 0 }).find(r => r.p.id === B.id);
    $("#c-rad", view).innerHTML = `<div class="card-h"><h2>원형 다이어그램</h2><span class="meta">${one ? `유사도 ${fmt.n(one.s, 0)}` : ""}</span></div>
      ${radar(axes, [{ c: ca, v: val(A) }, { c: cb, v: val(B) }], 320)}${legend([[ca, A.ko], [cb, B.ko]])}`;
    const keys = gk ? D.gkMetrics : D.metrics;
    $("#c-rows", view).innerHTML = `<div class="card-h"><h2>1:1 비교</h2><span class="meta">포지션 그룹 백분위</span></div>
      <div class="cmp-head">
        <a href="${pHref(A)}">${pname(A, `${T[A.team].short} · ${A.roleKo} · ${fmt.won(A.pv)}`)}</a><span class="vs">VS</span>
        <a href="${pHref(B)}" class="side-b">${pname(B, `${T[B.team].short} · ${B.roleKo} · ${fmt.won(B.pv)}`)}</a></div>
      ${[["나이", A.age, B.age, 1], ["출전시간", A.min, B.min, 0], ["평점", A.q, B.q, 2], ["득점 · 도움", `${A.g} · ${A.a}`, `${B.g} · ${B.a}`], ["추정 연봉(억원)", A.wage, B.wage, 1], ["PV(억원)", A.pv, B.pv, 1]]
        .map(([l, x, y, d]) => `<div class="cmp-row"><span class="num" style="text-align:right">${d == null ? x : fmt.n(x, d)}</span><span class="lab">${l}</span><span class="num">${d == null ? y : fmt.n(y, d)}</span></div>`).join("")}
      <div style="height:8px"></div>
      ${keys.map(([k, l]) => { const a = pct(A, k) ?? 0, b2 = pct(B, k) ?? 0;
        return `<div class="cmp-row" style="--ca:${ca};--cb:${cb}"><div class="cmp-bar l"><span style="width:${a}%"></span></div><span class="lab">${esc(l)}</span><div class="cmp-bar r"><span style="width:${b2}%"></span></div></div>`; }).join("")}`;
  }
  draw();
};
routes.value = () => {};
function valuePv(view) {
  const pr = D.params;
  const ober = ALL.find(p => p.en === "Oberdan");
  const top = LIVE.slice().sort((a, b) => b.pv - a.pv);
  const byTeam = D.teams.slice().sort((a, b) => b.squadPv - a.squadPv);
  const u23 = LIVE.filter(p => p.age < 23.5).sort((a, b) => b.pv - a.pv);
  const eff = LIVE.filter(p => p.wage && p.min >= 900).sort((a, b) => b.pv / b.wage - a.pv / a.wage);
  view.innerHTML = pageHead(view, "value", "선수가치", "PV · 원화로 매긴 선수가치", "남은 계약 동안 벌어 줄 승점의 현재가치와 시장에서 팔 수 있는 값을 섞어 계산합니다. K리그1·2 선수를 같은 방식으로, 리그별 승점 시장가로 계산합니다.") + `
  <section class="grid g-stats">
    ${stat({ label: `최고 PV ${dot(true)}`, fig: fmt.pv(top[0].pv), unit: "억원", sub: `${esc(top[0].ko)} · ${esc(T[top[0].team].short)}`, href: pHref(top[0]) })}
    ${stat({ label: `스쿼드 PV 1위 ${dot(true)}`, fig: fmt.n(byTeam[0].squadPv, 0), unit: "억원", sub: esc(byTeam[0].ko), href: tHref(byTeam[0]) })}
    ${stat({ label: `23세 이하 1위 ${dot(true)}`, fig: fmt.pv(u23[0].pv), unit: "억원", sub: `${esc(u23[0].ko)} · ${fmt.n(u23[0].age, 1)}세`, href: pHref(u23[0]) })}
    ${stat({ label: `연봉 대비 가치 1위 ${dot(true)}`, fig: fmt.n(eff[0].pv / eff[0].wage, 1), unit: "배", sub: `${esc(eff[0].ko)} · PV ${fmt.won(eff[0].pv)}`, href: pHref(eff[0]) })}
  </section>
  <section class="grid g-main">
    <div class="card"><div class="card-h"><h2>PV 순위</h2><a class="more" href="#/scout/rank">다른 지표로 보기</a></div>
      <div class="tbl-wrap"><table class="tbl"><thead><tr><th>#</th><th>선수</th><th>팀</th><th class="r">나이</th><th class="r">계약</th><th style="width:28%">PV</th><th class="r">억원</th><th class="r">범위</th></tr></thead><tbody>
      ${top.slice(0, 25).map((p, i) => `<tr class="link" data-href="${pHref(p)}"><td class="rank-n">${i + 1}</td><td>${pname(p, `${p.roleKo} · ${p.league === "K2" ? "K리그2" : "K리그1"}`)}</td><td>${teamTag(p.team)}</td>
        <td class="r num">${fmt.n(p.age, 1)}</td><td class="r num">${p.contract}</td><td>${bar(p.pv, top[0].pv, i < 3 ? ACC : MUTE)}</td>
        <td class="r num" style="color:var(--t1)">${fmt.pv(p.pv)}</td><td class="r num t3">${fmt.pv(p.pvLo)}~${fmt.pv(p.pvHi)}</td></tr>`).join("")}</tbody></table></div></div>
    <div class="card"><div class="card-h"><h2>구단별 스쿼드 PV</h2><span class="meta">K리그1·2 29개 구단</span></div>
      ${byTeam.map(t => `<a class="act" href="${tHref(t)}" style="grid-template-columns:10px 72px minmax(0,1fr) 64px"><span class="sw" style="--c:${t.color}"></span><span>${esc(t.short)}</span>${bar(t.squadPv, byTeam[0].squadPv, t.color)}<span class="v" style="text-align:right">${fmt.n(t.squadPv, 0)}</span></a>`).join("")}
    </div>
  </section>
  <section class="card"><div class="card-h"><h2>나이와 PV</h2><span class="meta">900분 이상 · 하늘색 K리그1 · 분홍 K리그2</span></div>
    ${scatter({ pts: LIVE.filter(p => p.min >= 900).map(p => ({ x: p.age, y: p.pv, c: p.league === "K2" ? "#ff2bd6" : "#00e5ff", r: 3.5, label: p.pv > top[12].pv ? p.ko : "", href: pHref(p) })), xl: "나이", yl: "PV(억원)", w: 1000, hgt: 360, xf: v => fmt.n(v, 0), yf: v => fmt.n(v, 0) })}
  </section>
  <div class="sec-h"><h2>산정 기준</h2></div>
  <section class="grid g-main">
    <div class="card">
      <div class="card-h"><h2>한 줄 요약</h2></div>
      <div class="prose">
        <p>PV는 <b>선수가 남은 계약 동안 구단에 벌어 줄 승점의 현재가치(사용가치)</b>와 <b>지금 시장에서 팔 수 있는 값(교환가치)</b>을 반씩 섞고, 23세 이하에게는 <b>성장 옵션</b>을 더한 값입니다. 기업가치 평가의 DCF와 유사 거래 배수법을 함께 쓰는 방식과 같습니다.</p>
        <p>축구계의 일반 기준인 나이, 직전 시즌 활약, 계약 기간, 리그 내 최근 유사 이적료는 각각 성장률·기여 승점·계약 계수·시장 배수로 들어갑니다.</p>
      </div>
      <div class="formula" style="margin-top:16px">PV = 0.5 × 사용가치 + 0.5 × 교환가치 + 성장 옵션

사용가치 = Σ(t=1..T) 기여승점ₜ × 승점 시장가 ÷ (1 + ${pr.disc})ᵗ
기여승점 = (평점 − ${pr.qRepl}) × (출전시간 ÷ 시즌 분) × 포지션 가중 × 리그 계수
          (시즌 분: K리그1 3,420분 · K리그2 2,880분 / 리그 계수: K리그1 ${pr.k} · K리그2 ${pr.kK2})
교환가치 = 연간 기여액 × 시장 배수(나이) × 계약 계수 × 해외 이적 프리미엄 × 공격 포인트 프리미엄
성장 옵션 = 교환가치 × 0.07 × (24 − 나이) × min(1, 출전 비중 + 0.3)   (23세 이하)</div>
    </div>
    <div class="card">
      <div class="card-h"><h2>핵심 파라미터</h2></div>
      <dl class="kv">
        <dt>승점 1점의 시장가</dt><dd class="num">K리그1 ${pr.price}억원 · K리그2 ${pr.priceK2}억원</dd>
        <dt>근거</dt><dd>2025 K리그1 연봉 총액 ${fmt.n(pr.leaguePay, 1)}억원 ÷ (2026 승점 합계 − 대체 수준 ${pr.replPts}점 × 11팀). K리그2는 연봉 총액을 ${fmt.n(pr.leaguePayK2, 0)}억원(구단 평균 55억원 추정)으로 놓고 같은 식으로 계산</dd>
        <dt>할인율</dt><dd class="num">${pr.disc * 100}% (무위험 3% + 스포츠 자산 위험 6%)</dd>
        <dt>대체 수준 평점</dt><dd class="num">${pr.qRepl}</dd>
        <dt>시장 배수 보정</dt><dd class="num">× ${pr.calib}</dd>
        <dt>보정 근거</dt><dd>오베르단 전북→파지아노 오카야마 2026년 8월 이적료 21억원(보도)에 맞춤</dd>
      </dl>
      ${ober ? `<p class="note" style="margin-top:14px">검증: 오베르단의 이적 시점 시즌 환산 PV는 21억원에 맞춰지고, 이적 후 남은 출전시간만 반영한 현재 화면의 값은 ${fmt.won(ober.pv)}입니다.</p>` : ""}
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
      <p>김천상무 선수는 원소속 구단의 권리를 기준으로 계산합니다. 임대 선수의 PV도 원소속 구단 자산 기준입니다.</p>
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
  S.fa = qs.get("fa") === "1"; S.bo = qs.get("bo") === "1";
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
  history.replaceState(null, "", `#/value/kpv${s ? "?" + s : ""}`);
}
const kFilterState = S => ({
  search: S.q, minAge: S.amin, maxAge: S.amax, positions: S.pos, leagues: S.lg,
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
  if (r.isMilitaryEstimated) b.push(`<span class="pill k-est" title="${esc(r.milNote)}">${long ? "병역 추정치" : "병역 추정"}</span>`);
  return b.join("");
}

function viewKpv(view) {
  const S = kRead(QS);
  let shown = 20, openId = QS.get("open");
  const teamsIn = [...TEAMS, ...K2T];
  const ageMax = Math.max(...kInputs().map(i => i.age)), ageMin = Math.min(...kInputs().map(i => i.age));
  document.title = "KPV 선수가치 · K리그 컬러스";
  view.innerHTML = pageHead(view, "value", "선수가치", "KPV · K리그 선수가치 2-Track",
    "2017~2026년 K리그 실제 이적료 공개 사례 117건(국내 55건 · 해외 62건)으로 맞춘 몸값 모델입니다. 국내 이적(KPV-D)과 해외 진출(KPV-G)을 따로 계산하고, 한 값이 아니라 협상 구간(±20%)으로 보여 줍니다.") + `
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
        <label class="k-slider"><span class="t3">N살 이하 <b class="num" id="k-amax-v"></b></span>
          <input type="range" id="k-amax-r" min="${ageMin}" max="${ageMax}" step="1"></label>
        <div class="rng"><input class="inp num" type="number" id="k-amin" min="${ageMin}" max="${ageMax}" placeholder="최소" aria-label="최소 나이">
          <input class="inp num" type="number" id="k-amax" min="${ageMin}" max="${ageMax}" placeholder="최대" aria-label="최대 나이"></div></div>
      <div class="fsec"><h3>포지션</h3>
        <div class="chips" id="k-pg">${KPOS_GROUP.map(([k, l]) => `<button class="chip" data-v="${k}">${l}</button>`).join("")}</div>
        <div class="chips" id="k-pos">${Object.keys(KPOS_KO).map(k => `<button class="chip" data-v="${k}" title="${KPOS_KO[k]}">${k}</button>`).join("")}</div></div>
      <div class="fsec"><h3>리그 · 구단</h3>
        <div class="chips" id="k-lg"><button class="chip" data-v="k1">K리그1</button><button class="chip" data-v="k2">K리그2</button></div>
        <select id="k-club" aria-label="구단 추가"><option value="">구단 선택 (여러 개 가능)</option>
          <optgroup label="K리그1">${TEAMS.map(t => `<option value="${t.id}">${esc(t.ko)}</option>`).join("")}</optgroup>
          <optgroup label="K리그2">${K2T.map(t => `<option value="${t.id}">${esc(t.ko)}</option>`).join("")}</optgroup></select>
        <div class="chips" id="k-clubs"></div></div>
      <div class="fsec"><h3>병역</h3>
        <div class="chips" id="k-mil"><button class="chip" data-v="">전체</button>${Object.entries(KMIL_KO).map(([k, l]) => `<button class="chip" data-v="${k}">${l}</button>`).join("")}</div></div>
      <div class="fsec"><h3>예상 몸값 · 계약</h3>
        <div class="chips" id="k-val">${KVAL.map(([v, l]) => `<button class="chip" data-v="${v}">${l}</button>`).join("")}</div>
        <div class="rng"><input class="inp num" type="number" id="k-vmin" min="0" step="1" placeholder="최소 억" aria-label="최소 몸값(억원)">
          <input class="inp num" type="number" id="k-vmax" min="0" step="1" placeholder="최대 억" aria-label="최대 몸값(억원)"></div>
        <label class="k-tog"><input type="checkbox" id="k-bo"> 바이아웃 보유</label>
        <label class="k-tog"><input type="checkbox" id="k-fa"> 잔여 계약 1년 이하 (FA 임박)</label></div>
    </aside>
    <section class="card" style="min-width:0">
      <div class="k-head">
        <input class="inp" id="k-q" type="search" placeholder="선수명 · 구단명 검색" aria-label="선수명 · 구단명 검색">
        <select id="k-sort" aria-label="정렬">${KSORT.map(([k, l]) => `<option value="${k}">${l}</option>`).join("")}</select>
      </div>
      <div class="k-active"><span class="count" id="k-count"></span><div class="chips" id="k-chips"></div><button class="btn sm tint" id="k-reset">필터 초기화</button></div>
      <div id="k-list"></div>
    </section>
  </div>
  <section class="card"><div class="card-h"><h2>KPV 읽는 법</h2><span class="meta">자료 기준 ${esc(KSUP.asOf || D.built)}</span></div>
    <div class="prose">
      <p><b>KPV = 기준가 × 활약도 × 연령 × 포지션 × 계약 × 병역 × 국제무대 × 시장계수</b> (국내 트랙은 매각 압박 계수 포함). 기준가는 K리그1 국내 7.94억 · 해외 11.63억이고 K리그2는 각각 0.914배 · 0.716배입니다. 2017~2026년 공개 이적료 117건으로 5겹 교차검증한 오차는 국내 MAPE 21.7%, 해외 19.0%(전체 20.3%, R² 0.928)입니다.</p>
      <p><b>활약도(0~100)</b>는 사이트 DB의 평점·출전시간·득점·도움·클린시트(골키퍼)와 2026 시상식 수상으로 자동 계산합니다. 평점은 이 사이트의 모델 평점(ADIDAS POINT 포함)이고, 필드 선수의 팀 클린시트는 DB에 없어 0으로 넣습니다.</p>
      <p><b>보완 자료</b>: 병역(아시안게임 금메달·상무 복무), 국제무대(2026 월드컵·11월 A매치·U-23 아시안컵·아시안게임), 수상(2026 K리그 대상)은 공개 기사로 채웠습니다.
        잔여 계약은 공개 자료가 없어 모든 선수에 기본값 ${KCONTRACT_DEFAULT}년을 넣고 <span class="pill k-est">계약기간 추정치</span>를 붙입니다. 그래서 지금은 'FA 임박' 필터에 걸리는 선수가 없습니다.
        병역을 확인하지 못한 한국 선수는 만 ${KMIL_FALLBACK_AGE}세 이상 군필, 그 아래는 미필로 두고 <span class="pill k-est">병역 추정치</span>를 붙입니다. 바이아웃은 보도된 확정 금액이 없어 비워 두었습니다.</p>
      <p class="t3">출처: ${Object.keys(KSUP.src).map(kSrcLink).join(" · ")}</p>
    </div>
  </section>
  <dialog class="k-modal" id="k-modal" aria-labelledby="k-m-title"></dialog>`;

  const stick = $("#k-stick", view);
  const topH = () => $(".top").offsetHeight;
  stick.style.top = `${topH()}px`;
  $("#f-panel", view).style.top = `${topH() + stick.offsetHeight + 16}px`;
  $("#f-panel", view).style.maxHeight = `calc(100vh - ${topH() + stick.offsetHeight + 32}px)`;

  const listEl = $("#k-list", view), modal = $("#k-modal", view);
  const setOn = (sel, fn) => $$(sel + " .chip, " + sel + " button", view).forEach(c => c.classList.toggle("on", fn(c.dataset.v)));
  function syncControls() {
    setOn("#k-track", v => v === S.t);
    setOn("#k-mkt", v => v === S.mkt);
    $("#k-mkt-n", view).hidden = S.t === "g";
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
    $("#k-bo", view).checked = S.bo; $("#k-fa", view).checked = S.fa;
    if ($("#k-q", view).value !== S.q) $("#k-q", view).value = S.q;
    $("#k-sort", view).value = S.sort;
  }
  function activeChips() {
    const c = [];
    const add = (l, clear) => c.push([l, clear]);
    if (S.amin != null || S.amax != null) add(S.amin != null && S.amax != null ? `${S.amin}~${S.amax}세` : S.amax != null ? `${S.amax}세 이하` : `${S.amin}세 이상`, () => { S.amin = S.amax = null; });
    S.pos.forEach(v => add(v, () => { S.pos = S.pos.filter(x => x !== v); }));
    S.lg.forEach(v => add(v === "k1" ? "K리그1" : "K리그2", () => { S.lg = S.lg.filter(x => x !== v); }));
    S.club.forEach(v => add(T[v].short, () => { S.club = S.club.filter(x => x !== v); }));
    S.mil.forEach(v => add(KMIL_KO[v], () => { S.mil = S.mil.filter(x => x !== v); }));
    if (S.vmin != null || S.vmax != null) add(S.vmin != null && S.vmax != null ? `${S.vmin}~${S.vmax}억` : S.vmin != null ? `${S.vmin}억 이상` : `${S.vmax}억 이하`, () => { S.vmin = S.vmax = null; });
    if (S.bo) add("바이아웃 보유", () => { S.bo = false; });
    if (S.fa) add("FA 임박", () => { S.fa = false; });
    if (S.q) add(`“${S.q}”`, () => { S.q = ""; });
    return c;
  }
  function draw() {
    const rows = kInputs().map(i => ({ ...i, kpv: kCalc(i, S) }));
    const res = KE.filterAndSortPlayers(rows, kFilterState(S));
    const chips = activeChips();
    $("#k-count", view).innerHTML = `총 <b>${fmt.n(res.length)}</b>명`;
    $("#k-chips", view).innerHTML = chips.map(([l], i) => `<button class="chip on" data-i="${i}" aria-label="${esc(l)} 필터 해제">${esc(l)} ×</button>`).join("");
    $$("#k-chips .chip", view).forEach(b => b.onclick = () => { chips[+b.dataset.i][1](); update(); });
    $("#k-reset", view).disabled = !chips.length;
    const top = Math.max(1, ...res.map(r => r.kpv.valueKrw));
    listEl.innerHTML = !res.length ? `<p class="empty">조건에 맞는 선수가 없습니다.${S.fa ? " 잔여 계약이 공개된 선수가 아직 없어 FA 임박 필터는 비어 있습니다." : S.bo ? " 보도된 확정 바이아웃이 있는 선수가 아직 없습니다." : ""}</p>` : `
      <div class="tbl-wrap"><table class="tbl k-tbl"><thead><tr><th>#</th><th>선수</th><th>팀</th><th class="r">나이</th><th>병역</th><th class="r">활약도</th><th class="r">출전</th><th style="width:30%">${S.t === "g" ? "KPV-G" : "KPV-D"} · ${esc(kMarketLabel(S))}</th></tr></thead><tbody>
      ${res.slice(0, shown).map((r, i) => `<tr class="link" data-id="${esc(r.id)}" tabindex="0">
        <td class="rank-n">${i + 1}</td>
        <td>${pname(r.p, `${r.position} · ${r.league === "k2" ? "K리그2" : "K리그1"}${r.intlLevel !== "none" ? ` · ${KINTL_KO[r.intlLevel]}` : ""}${r.awardTier !== "none" ? ` · ${KAWARD_KO[r.awardTier]}` : ""}`)}</td>
        <td>${teamTag(r.team)}</td><td class="r num">${r.age}</td>
        <td>${KMIL_KO[r.militaryStatus]}${dot(r.isMilitaryEstimated)}</td>
        <td class="r num">${r.perfScore}</td><td class="r num t2">${fmt.n(r.minutes)}</td>
        <td><div class="k-val"><span class="k-fig">${kWon(r.kpv.valueKrw)}</span><span class="t3 num">(${kEur(r.kpv.valueEurM)})</span></div>
          ${bar(r.kpv.valueKrw, top, i < 3 && S.sort === "value_desc" ? ACC : "rgba(255,255,255,.42)")}
          <div class="k-rng t3">협상 구간 ${fmt.n(r.kpv.rangeMinKrw, 1)}~${fmt.n(r.kpv.rangeMaxKrw, 1)}억 ${kBadges(r)}</div></td></tr>`).join("")}
      </tbody></table></div>
      ${res.length > shown ? `<div style="text-align:center;margin-top:16px"><button class="btn" id="k-more">더 보기 (${fmt.n(res.length - shown)}명 남음)</button></div>` : ""}`;
    $$("tr[data-id]", listEl).forEach(tr => {
      tr.onclick = () => openModal(tr.dataset.id);
      tr.onkeydown = e => { if (e.key === "Enter") openModal(tr.dataset.id); };
    });
    const more = $("#k-more", listEl); if (more) more.onclick = () => { shown += 30; draw(); };
  }
  function update(keepPage) {
    if (!keepPage) shown = 20;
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
      mAge: `만 ${r.age}세`,
      mPos: `${r.position} · ${KPOS_KO[r.position]}`,
      mContract: `잔여 ${r.contractYears}년${r.isContractEstimated ? " (추정치)" : ""}`,
      mMil: `${KMIL_KO[r.militaryStatus]}${r.isMilitaryEstimated ? " (추정치)" : ""}`,
      mIntl: KINTL_KO[r.intlLevel],
      mBuyer: KMKT.find(([k]) => k === S.mkt)[1],
      mDistress: "구단 갈등 · 강제 매각 없음",
    }[k];
  }
  function openModal(id) {
    const i = kInputs().find(x => x.id === id); if (!i) return;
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
        <p class="t2">${teamTag(p.team)} · ${r.position} ${KPOS_KO[r.position]} · 만 ${r.age}세 · ${r.league === "k2" ? "K리그2" : "K리그1"}</p></div>
        <button class="x-btn" id="k-m-x" aria-label="닫기">×</button></header>
      <div class="k-m-val"><span class="k-big">${fmt.n(r.kpv.valueKrw, 1)}<small>억 원</small></span><span class="t2 num">(${kEur(r.kpv.valueEurM)})</span></div>
      <p class="k-m-rng">협상 구간 <b class="num">${fmt.n(r.kpv.rangeMinKrw, 1)} ~ ${fmt.n(r.kpv.rangeMaxKrw, 1)}억</b> <span class="t3">(기준가 ±20%${r.kpv.isBuyoutCapped ? ", 바이아웃으로 상한" : ""})</span></p>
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
        <dt>활약도 ${dot(true)}</dt><dd><b class="num">${r.perfScore}</b>점 · 평점 ${fmt.n(p.q, 2)} · ${r.position === "GK" ? `클린시트 ${r.cleanSheets}` : `${p.g}골 ${p.a}도움`} · ${fmt.n(r.minutes)}분${r.awardTier !== "none" ? ` · ${KAWARD_KO[r.awardTier]} 보너스 ${kSrcLink(r.awardSrc)}` : ""}</dd>
        <dt>잔여 계약 ${dot(r.isContractEstimated)}</dt><dd>${r.contractYears}년 ${r.isContractEstimated ? `<span class="t3">· 비공개라 기본값 적용</span>` : kSrcLink(r.conSrc)}</dd>
        <dt>병역 ${dot(r.isMilitaryEstimated)}</dt><dd>${KMIL_KO[r.militaryStatus]} ${r.milNote ? `<span class="t3">· ${esc(r.milNote)}</span>` : ""} ${kSrcLink(r.milSrc)}</dd>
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
  $("#k-bo", view).onchange = e => { S.bo = e.target.checked; update(); };
  $("#k-fa", view).onchange = e => { S.fa = e.target.checked; update(); };
  $("#k-q", view).oninput = e => { S.q = e.target.value; kWrite(S, openId); draw(); };
  $("#k-sort", view).onchange = e => { S.sort = e.target.value; update(); };
  $("#k-reset", view).onclick = () => { Object.assign(S, JSON.parse(JSON.stringify(KDEF)), { t: S.t, mkt: S.mkt }); update(); };
  $("#f-toggle", view).onclick = e => { const pn = $("#f-panel", view); const o = pn.classList.toggle("open"); e.currentTarget.setAttribute("aria-expanded", o); };

  syncControls(); draw();
  if (openId) openModal(openId);
}

routes.sources = view => {
  const NW = "https://namu.wiki/w/";
  const src = [
    ["K리그1·2 최종 순위·득점·도움, 팀 점유율, 팀·선수 기대득점(np-xG), 선수 부가기록(슈팅·드리블·패스·크로스·경합·태클·차단·볼미스·세트피스·파울), ADIDAS POINT, 골키퍼 실점·클린시트", "K리그 데이터 포털(부가기록·공식기록, 2026 시즌, 90분 이상 출전)", "https://portal.kleague.com"],
    ["K리그1·2 등록 선수 생년월일·국적·키·등번호", "K리그 데이터 포털 · 선수목록", "https://portal.kleague.com"],
    ["K리그1·2 공식 관중(정규 라운드 평균)", "K리그 공식 홈페이지 · 관중 기록", "https://www.kleague.com/record/audience.do"],
    ["2025 구단 연봉 총액", "K리그 공식 홈페이지 · 2025시즌 연봉 공개 공지", "https://www.kleague.com/news_view.do?seq=93936&category=notice&orderBy=seq&viewOption=list&page=1"],
    ["K리그1 시즌 개요·감독·플레이오프", "나무위키 · 하나은행 K리그1 2026", NW + encodeURIComponent("하나은행 K리그1 2026")],
    ["K리그2 시즌 개요·감독·플레이오프", "나무위키 · 하나은행 K리그2 2026", NW + encodeURIComponent("하나은행 K리그2 2026")],
    ["경기장 실좌석 수(2026 최신)", "나무위키 · 각 경기장 문서", NW + encodeURIComponent("서울월드컵경기장")],
    ["K3리그 순위·승강 규정", "JoinKFA · 부산교통공사 공식 순위표 · 나무위키 K3리그/2026년", NW + encodeURIComponent("K3리그/2026년")],
    ["K4리그 순위·승강 규정", "JoinKFA · 진천HR FC 공식 순위표 · 나무위키 K4리그/2026년", NW + encodeURIComponent("K4리그/2026년")],
    ["JoinKFA 대회 기록(K3·K4)", "대한축구협회 JoinKFA", "https://www.joinkfa.com"],
    ["오베르단 이적료 약 21억원(바이아웃 150만 달러, 전북→파지아노 오카야마, 2026-08-04)", "스포츠조선 · 골닷컴 보도", "https://www.goal.com/kr"],
  ];
  view.innerHTML = pageHead(view, "sources", "기준", "데이터 출처", "공개 기록과 모델 추정의 구분") + `
  <section class="grid g-main">
    <div class="card"><div class="card-h"><h2>출처</h2><span class="meta">${esc(D.built)} 수집</span></div>
      <table class="tbl"><thead><tr><th>항목</th><th>출처</th></tr></thead><tbody>
      ${src.map(([a, b, u]) => `<tr><td style="white-space:normal">${esc(a)}</td><td style="white-space:normal"><a href="${u}" target="_blank" rel="noopener" style="color:var(--pos);text-decoration:underline;text-underline-offset:3px">${esc(b)}</a></td></tr>`).join("")}
      </tbody></table></div>
    <div class="card"><div class="card-h"><h2>표기 규칙</h2></div>
      <div class="prose">
        <p>${dot(false)} 채운 점은 위 출처의 공개 기록을 그대로 쓴 값입니다.</p>
        <p>${dot(true)} 빈 점은 모델 추정값입니다. 공개되지 않은 출전시간, 세부 이벤트 지표, 트래킹형 피지컬·오프더볼 지표, 계약 만료, 개인 연봉, 구단 운영비가 여기에 해당합니다.</p>
        <p>공개 자료는 사실 정보(순위·득점·출전 등)만 옮겼고, 출처 사이트의 문장이나 자체 평가 수치(예: 이적시장 평가액)는 가져오지 않았습니다.</p>
        <p>선수 출전시간·득점·도움과 공격·패스·수비·세트피스 지표, 선수 np-xG(PK 제외 기대득점), ADIDAS POINT, 골키퍼 실점·클린시트는 K리그 데이터 포털 기록을 기준으로 합니다(2026-12-11 조회). xA는 공개 기록이 없어 키패스와 도움으로 추정합니다.</p>
        <p>K1·K2 모두 팀 점유율과 기대득점(np-xG)은 K리그 데이터 포털 공식 기록을 사용한다. 서울E·대구(34경기)와 부산·화성(33경기)은 플레이오프가 포함돼 팀 xG는 90분당 값으로 비교합니다.</p>
        <p>평균 관중은 정규 라운드 기준 공식 기록(K리그1 228경기 평균 8,490명, K리그2 272경기 평균 4,440명)이고, 좌석 점유율은 평균 관중 ÷ 실좌석입니다. 구단 연봉은 2025 공식 공지액이며, 공지가 없는 K리그2 구단은 비워 두고 리그 총액만 구단 평균 55억원으로 추정합니다.</p>
        <p>시즌 중 같은 리그 안에서 팀을 옮긴 선수는 (이름, 생년월일)로 같은 사람을 찾아 두 구단 기록을 합친 한 행으로 셉니다. 순위·득점왕·백분위는 합친 기록 기준이고, 이전 구단 행은 그 구단 선수단 기록으로만 남깁니다. 리그를 옮긴 선수는 리그별로 따로 셉니다.</p>
        <p>볼미스·파울·오프사이드·슈팅 차단당함·골키퍼 실점은 낮을수록 좋은 지표라 백분위를 뒤집어 표시합니다.</p>
      </div></div>
  </section>`;
};

// ------------------------------------------------------------ INSIGHT
// 가로 막대: rows = [{ l, v, href, cls }], 음수가 있으면 0을 가운데 둔 발산형
function hbars(rows, { f = v => fmt.n(v, 1), axis = true } = {}) {
  const mn = Math.min(0, ...rows.map(r => r.v)), mx = Math.max(0, ...rows.map(r => r.v));
  const span = (mx - mn) || 1, z = (0 - mn) / span * 100;
  return `<div class="hb">${rows.map(r => {
    const x0 = (Math.min(0, r.v) - mn) / span * 100, w = Math.abs(r.v) / span * 100;
    const lab = r.href ? `<a class="hl" href="${r.href}">${esc(r.l)}</a>` : `<span class="hl">${esc(r.l)}</span>`;
    return `<div class="hb-row ${r.dim ? "dim" : ""}">${lab}<div class="hb-track">${mn < 0 ? `<i class="z" style="left:${z}%"></i>` : ""}<span class="${r.cls || ""}" style="left:${x0}%;width:${Math.max(w, .6)}%"></span></div><span class="hv">${r.est ? dot(true) + " " : ""}${f(r.v)}</span></div>`;
  }).join("")}</div>${axis ? `<div class="hb-axis"><span></span><div><span>${f(mn)}</span>${mn < 0 ? "<span>0</span>" : ""}<span>${f(mx)}</span></div><span></span></div>` : ""}`;
}
// 받침에 맞춘 조사: jo("서울", "은는") → "서울은"
const jo = (w, pair) => { const c = String(w).slice(-1).charCodeAt(0); const bat = c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 > 0; return w + (bat ? pair[0] : pair[1]); };
// 이적 합산 선수는 해당 구단에서 넣은 골만 센다
const clubG = p => p.split ? (p.split.find(x => x.team === p.team) || { g: 0 }).g : p.g;
routes.insight = view => {
  const avg = a => a.reduce((x, y) => x + y, 0) / a.length;
  // 1. 인건비 효율
  const paid = D.teams.filter(t => t.ptsPer10).sort((a, b) => b.ptsPer10 - a.ptsPer10);
  const eff0 = paid[0], effN = paid[paid.length - 1];
  const k1paid = TEAMS.filter(t => t.ptsPer10).sort((a, b) => b.ptsPer10 - a.ptsPer10);
  // 2. 팀 결정력 (K리그1, 포털 np-xG, 38경기)
  const fin = TEAMS.map(t => ({ t, d: t.gf - t.xg })).sort((a, b) => b.d - a.d);
  // 3. 선수 결정력: PK 제외 득점 − np-xG (포털 xG가 없으면 슈팅 기록 기반 추정)
  const pxg = p => p.real && p.real.xg != null ? p.real.xg : p.m && p.m.xg90 != null ? p.m.xg90 * p.min / 90 : null;
  const npg = p => p.real && p.real.npg != null ? p.real.npg : p.g;
  const shooters = ACTIVE.filter(p => p.min >= 900 && pxg(p) != null && (pxg(p) >= 3 || p.g >= 5)).map(p => ({ p, x: pxg(p), g: npg(p), d: npg(p) - pxg(p), est: !(p.real && p.real.xg != null) }))
    .sort((a, b) => b.d - a.d);
  const overs = shooters.slice(0, 6), unders = shooters.slice(-6).reverse();
  // 4. U23 출전 비중
  const u1 = avg(TEAMS.map(t => t.u23Share)), u2 = avg(K2T.map(t => t.u23Share));
  const u23rows = [...TEAMS, ...K2T].sort((a, b) => b.u23Share - a.u23Share);
  // 5. 외국인 득점 비중 (K리그1)
  const forShare = TEAMS.map(t => { const ps = ALL.filter(p => p.team === t.id); const g = ps.reduce((s2, p) => s2 + clubG(p), 0); const fg = ps.filter(p => p.nat !== "KOR").reduce((s2, p) => s2 + clubG(p), 0); return { t, v: g ? fg / g * 100 : 0, g, fg }; }).sort((a, b) => b.v - a.v);
  const forAll = forShare.reduce((s2, r) => s2 + r.fg, 0) / forShare.reduce((s2, r) => s2 + r.g, 0) * 100;
  // 6. 나이대별 PV
  const bands = [[17, 21.99, "21세 이하"], [22, 24.99, "22~24세"], [25, 27.99, "25~27세"], [28, 30.99, "28~30세"], [31, 33.99, "31~33세"], [34, 45, "34세 이상"]];
  const pool = ACTIVE.filter(p => p.min >= 900);
  const band = bands.map(([lo, hi, l]) => { const ps = pool.filter(p => p.age >= lo && p.age <= hi); return { l, n: ps.length, v: ps.length ? avg(ps.map(p => p.pv)) : 0 }; });
  const peak = band.slice().sort((a, b) => b.v - a.v)[0];

  const stories = [
    { id: "pay", kick: "돈과 승점", title: `${jo(eff0.short, "은는")} 인건비 10억원으로 승점 ${fmt.n(eff0.ptsPer10, 1)}점을 벌었다`,
      lede: `같은 10억원으로 ${jo(effN.short, "은는")} ${fmt.n(effN.ptsPer10, 1)}점. 효율 차이가 ${fmt.n(eff0.ptsPer10 / effN.ptsPer10, 1)}배입니다.`,
      big: [fmt.n(eff0.ptsPer10 / effN.ptsPer10, 1), "배 차이"],
      body: `인건비가 공개되거나 추정 가능한 ${paid.length}개 구단 기준입니다. K리그1에서는 ${k1paid[0].short}(${fmt.n(k1paid[0].ptsPer10, 1)}점)의 효율이 가장 높았고, 연봉 총액 상위인 울산·전북은 10억원당 3점을 넘지 못했습니다. 우승팀 서울은 효율보다 절대 승점으로 앞섰습니다.`,
      chart: hbars(paid.map(t => ({ l: t.short, v: t.ptsPer10, href: tHref(t), cls: t === eff0 || t.id === "SEO" ? "hi" : "", est: t.paySrc !== "official-2025" })), { f: v => fmt.n(v, 1) }),
      note: "단위: 인건비 10억원당 승점. 빈 점은 인건비를 추정한 구단. 김천(군 소속)과 공개 자료가 없는 K리그2 구단은 제외했습니다.", more: ["#/k1/teams/rank", "데이터별 팀 순위"] },
    { id: "finish", kick: "팀 결정력", title: `${jo(fin[0].t.short, "은는")} 기대 득점보다 ${fmt.n(fin[0].d, 1)}골을 더 넣었다`,
      lede: `반대로 ${jo(fin[fin.length - 1].t.short, "은는")} xG보다 ${fmt.n(-fin[fin.length - 1].d, 1)}골 적게 넣었습니다.`,
      big: [fmt.sgn(fin[0].d, 1), "골"],
      body: `득점에서 np-xG(PK를 뺀 기대 득점)를 뺀 값입니다. 득점에는 PK가 들어 있어 PK를 많이 얻은 팀이 조금 유리합니다. 양수는 찬스를 기대 이상으로 살렸다는 뜻이고, 음수는 만든 찬스에 비해 득점이 적었다는 뜻입니다. 이 차이는 시즌마다 크게 흔들리는 편이라 다음 시즌에는 0 쪽으로 돌아오는 경우가 많습니다.`,
      chart: hbars(fin.map(r => ({ l: r.t.short, v: r.d, href: tHref(r.t), cls: r.d >= 0 ? "pos" : "neg" })), { f: v => fmt.sgn(v, 1) }),
      note: "K리그1 12개 구단 38경기, np-xG는 K리그 데이터 포털 공식 기록. 하늘색 막대는 xG보다 많이, 분홍 막대는 적게 넣은 팀입니다.", more: ["#/k1/teams", "K리그1 팀 분석"] },
    { id: "shooter", kick: "선수 결정력", title: `${overs[0].p.ko}, np-xG ${fmt.n(overs[0].x, 1)}로 PK 제외 ${overs[0].g}골`,
      lede: `기대보다 가장 많이 넣은 선수와 가장 덜 넣은 선수를 나란히 놓았습니다.`,
      big: [fmt.sgn(overs[0].d, 1), "골"],
      body: `900분 이상 뛰고 xG 3 이상이거나 5골 이상 넣은 K리그1 선수 ${shooters.length}명 중 위·아래 6명입니다. 아래쪽 선수들은 위치 선정은 좋지만 마무리가 따라 주지 않은 경우가 많아, 스카우팅에서는 xG 자체를 더 믿을 만한 지표로 봅니다.`,
      chart: hbars([...overs, ...unders].map(r => ({ l: r.p.ko, v: r.d, href: pHref(r.p), cls: r.d >= 0 ? "pos" : "neg", est: r.est })), { f: v => fmt.sgn(v, 1) }),
      note: "PK 제외 득점 − np-xG. K리그 데이터 포털 선수별 기대득점을 쓰고, 포털 xG가 없는 선수만 슈팅 기록으로 추정했습니다(빈 점).", more: ["#/scout/rank", "데이터별 선수 순위"] },
    { id: "u23", kick: "젊은 선수의 시간", title: `K리그2는 23세 이하 선수에게 출전시간의 ${Math.round(u2 * 100)}%를 준다`,
      lede: `K리그1 평균은 ${Math.round(u1 * 100)}%. 2부가 ${fmt.n(u2 / u1, 1)}배 더 많은 시간을 젊은 선수에게 씁니다.`,
      big: [`${Math.round(u2 * 100)}%`, `K리그1 ${Math.round(u1 * 100)}%`],
      body: `구단별 전체 출전시간 중 23세 이하 선수가 뛴 비중입니다. 상위권은 대부분 K리그2 구단이고, K리그1에서는 ${jo(TEAMS.slice().sort((a, b) => b.u23Share - a.u23Share)[0].short, "이가")} ${Math.round(TEAMS.slice().sort((a, b) => b.u23Share - a.u23Share)[0].u23Share * 100)}%로 가장 높았습니다. 유망주를 찾는다면 2부 출전 기록부터 보는 편이 효율적입니다.`,
      chart: hbars(u23rows.slice(0, 14).map(t => ({ l: t.short, v: t.u23Share * 100, href: tHref(t), cls: t.league === "K1" ? "hi" : "" })), { f: v => `${fmt.n(v, 0)}%` }),
      note: "상위 14개 구단. 주황 막대가 K리그1, 회색 막대가 K리그2 구단입니다.", more: ["#/scout/filter", "나이 조건으로 선수 찾기"] },
    { id: "foreign", kick: "외국인 의존도", title: `K리그1 득점의 ${Math.round(forAll)}%는 외국인 선수가 넣었다`,
      lede: `${jo(forShare[0].t.short, "은는")} 팀 득점의 ${Math.round(forShare[0].v)}%를 외국인에게 기댔습니다.`,
      big: [`${Math.round(forAll)}%`, "리그 전체"],
      body: `팀 득점(명단에 있는 선수 기준) 중 외국 국적 선수의 몫입니다. 비중이 절반을 넘는 팀은 해당 선수가 이적하거나 다치면 공격이 통째로 흔들릴 수 있습니다. 김천은 군 팀이라 외국인이 없습니다.`,
      chart: hbars(forShare.map(r => ({ l: r.t.short, v: r.v, href: tHref(r.t), cls: r.v >= 50 ? "hi" : "" })), { f: v => `${fmt.n(v, 0)}%` }),
      note: "보라 막대는 외국인 득점 비중이 50% 이상인 팀입니다.", more: ["#/k1/players", "K리그1 선수 분석"] },
    { id: "age", kick: "나이와 가치", title: `선수가치는 ${peak.l}에서 가장 높다`,
      lede: `평균 PV ${fmt.won(peak.v)}. 30대에 들어서면 계약 기간과 시장 배수가 줄어 가치가 빠르게 내려갑니다.`,
      big: [fmt.pv(peak.v), "억원"],
      body: `K리그1에서 900분 이상 뛴 ${pool.length}명의 나이대별 평균 PV입니다. 활약이 같아도 나이가 어리면 남은 전성기와 되팔 수 있는 값이 커서 PV가 높게 나옵니다.${band[0].v > band[2].v ? " 21세 이하는 성장 옵션이 더해져 25~27세보다도 평균이 높습니다." : ""}`,
      chart: hbars(band.map(b => ({ l: b.l, v: b.v, cls: b === peak ? "hi" : "", est: true })), { f: v => `${fmt.n(v, 1)}억` }) + `<p class="note" style="margin-top:8px">${band.map(b => `${b.l} ${b.n}명`).join(" · ")}</p>`,
      note: "PV는 모델 추정값입니다. 산정 방식은 선수가치 화면에 있습니다.", more: ["#/value/pv", "PV 산정 기준"] },
  ];
  view.innerHTML = pageHead(view, "insight", "분석", "데이터로 읽는 2026 K리그", "순위표에 보이지 않는 여섯 가지 흐름입니다.") + `
  <nav class="ins-lede" aria-label="이 페이지의 분석">${stories.map((st, i) => `<a href="#/insight" data-jump="${st.id}"><span class="n">${String(i + 1).padStart(2, "0")} · ${esc(st.kick)}</span><h3>${esc(st.title)}</h3></a>`).join("")}</nav>
  ${stories.map((st, i) => `<article class="story" id="st-${st.id}">
    <div>
      <div class="kick">${String(i + 1).padStart(2, "0")} · ${esc(st.kick)}</div>
      <h2>${esc(st.title)}</h2>
      <p class="prose">${esc(st.lede)}</p>
      <div class="big-n">${st.big[0]}<small>${esc(st.big[1])}</small></div>
      <p class="prose" style="margin-top:14px">${esc(st.body)}</p>
      <p class="read"><a class="more" href="${st.more[0]}">${esc(st.more[1])}</a></p>
    </div>
    <div>${st.chart}<p class="note" style="margin-top:12px">${esc(st.note)}</p></div>
  </article>`).join("")}`;
  $$("[data-jump]", view).forEach(a => a.addEventListener("click", e => { e.preventDefault(); $(`#st-${a.dataset.jump}`, view).scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); }));
};
// ------------------------------------------------------------ search
function searchInit() {
  const q = $("#q"), pop = $("#search-pop");
  let sel = 0, items = [];
  const render = () => {
    const s = q.value.trim().toLowerCase();
    if (!s) { pop.hidden = true; return; }
    items = [
      ...[...TEAMS, ...K2T].filter(t => t.ko.includes(s) || t.en.toLowerCase().includes(s)).map(t => ({ h: tHref(t), l: t.ko, sub: `${t.league === "K2" ? "K리그2" : "K리그1"} · ${t.rank}위` })),
      ...ALL.filter(p => p.ko.includes(s) || p.en.toLowerCase().includes(s)).slice(0, 12).map(p => ({ h: pHref(p), l: p.ko, sub: `${T[p.team].short} · ${p.roleKo}` })),
    ];
    sel = 0;
    pop.innerHTML = items.length ? items.map((it, i) => `<a href="${it.h}" class="${i === sel ? "sel" : ""}">${esc(it.l)}<span class="sp-sub">${esc(it.sub)}</span></a>`).join("") : `<p class="meta" style="padding:10px">결과 없음</p>`;
    pop.hidden = false;
  };
  q.addEventListener("input", render);
  q.addEventListener("keydown", e => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); sel = (sel + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length; $$("a", pop).forEach((a, i) => a.classList.toggle("sel", i === sel)); }
    if (e.key === "Enter" && items[sel]) { go(items[sel].h); q.value = ""; pop.hidden = true; q.blur(); }
    if (e.key === "Escape") { q.value = ""; pop.hidden = true; q.blur(); }
  });
  pop.addEventListener("click", () => { q.value = ""; pop.hidden = true; });
  document.addEventListener("click", e => { if (!e.target.closest(".search")) pop.hidden = true; });
  document.addEventListener("keydown", e => { if (e.key === "/" && document.activeElement.tagName !== "INPUT") { e.preventDefault(); q.focus(); } });
}

$("#nav-stats").addEventListener("click", () => {
  if (["k1", "k2", "insight"].includes(NAV.cur)) return;
  NAV.peek = !NAV.peek; drawSubnav();
});
document.addEventListener("click", e => { if (NAV.peek && !e.target.closest(".top")) { NAV.peek = false; drawSubnav(); } });
new MutationObserver(() => { clearTimeout(tidy.t); tidy.t = setTimeout(() => tidy($("#view")), 30); }).observe($("#view"), { childList: true, subtree: true });
window.addEventListener("hashchange", route);
icons();
searchInit();
route();
})();
