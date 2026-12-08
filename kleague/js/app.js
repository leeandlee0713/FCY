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
const RB = ["#ff5a5f", "#ff9f2e", "#ffd83d", "#c8f031", "#2ee6a6", "#31d4f5", "#6f8cff", "#b57bff", "#ff5cc8"];
const C = { c1: "var(--c1)", c2: "var(--c2)", c3: "var(--c3)", c4: "var(--c4)", c5: "var(--c5)", c6: "var(--c6)", c7: "var(--c7)", c8: "var(--c8)", c9: "var(--c9)" };
const TEAMS = D.teams.sort((a, b) => a.rank - b.rank);
const K2T = D.k2.slice().sort((a, b) => a.rank - b.rank);
K2T.forEach((t, i) => { t.color = t.color || RB[i % RB.length]; t.ppg = t.pts / t.p; });
const T = Object.fromEntries([...TEAMS, ...K2T].map(t => [t.id, t]));
const ALL = D.players;
const K2P = D.k2Players;
const P = Object.fromEntries([...ALL, ...K2P].map(p => [p.id, p]));
const ACTIVE = ALL.filter(p => !p.left);
const MET = Object.fromEntries(D.metrics.map(([k, l, u, g]) => [k, { k, l, u, g }]));
const GKMET = Object.fromEntries(D.gkMetrics.map(([k, l, u, g]) => [k, { k, l, u, g }]));
const GROUPS = { att: ["공격", C.c7], pas: ["패스", C.c3], def: ["수비", C.c2], phy: ["피지컬 · 트래킹", C.c8], off: ["오프더볼", C.c5], gk: ["골키핑", C.c4] };
const ROLES = [["GK", "GK"], ["CB", "CB"], ["FB", "풀백"], ["DM", "DM"], ["CM", "CM"], ["AM", "AM"], ["W", "윙어"], ["ST", "ST"]];
const LG = {
  k1: { key: "k1", name: "K리그1", color: C.c3, teams: TEAMS, players: ACTIVE, full: true },
  k2: { key: "k2", name: "K리그2", color: C.c6, teams: K2T, players: K2P, full: false },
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
    if (meta.u === "m/90") return fmt.n(v, 0);
    if (k === "acp90") return fmt.n(v, 1);
    return fmt.n(v, 2);
  },
  sgn: (v, d = 0) => `${v > 0 ? "+" : ""}${fmt.n(v, d)}`,
};
const tc = id => (T[id] && T[id].color) || "#858585";
const isEst = (p, key) => (p.est || []).includes(key);
const dot = est => `<span class="dot ${est ? "est" : "pub"}" title="${est ? "모델 추정" : "공개 기록"}"></span>`;
const teamTag = id => `<span class="team-tag" style="--tc:${tc(id)}">${esc(T[id] ? T[id].short : id)}</span>`;
const pHref = p => `#/${lgOf(p).key}/player/${p.id}`;
const tHref = t => `#/${t.league === "K2" ? "k2" : "k1"}/team/${t.id}`;

// 백분위: 같은 포지션 그룹(DF/MF/FW, GK) + 600분 이상
const POOL = {};
ACTIVE.forEach(p => { if (p.min >= 600) (POOL[p.group] = POOL[p.group] || []).push(p); });
const pctCache = {};
function pct(p, k) {
  if (!p.m) return null;
  const key = p.group + k;
  if (!pctCache[key]) pctCache[key] = (POOL[p.group] || []).map(x => x.m[k]).filter(v => v != null).sort((a, b) => a - b);
  const arr = pctCache[key];
  const v = p.m[k];
  if (v == null || !arr.length) return null;
  let lo = 0; while (lo < arr.length && arr[lo] < v) lo++;
  let hi = lo; while (hi < arr.length && arr[hi] === v) hi++;
  return Math.round(((lo + hi) / 2) / arr.length * 100);
}
function groupPct(p, g) {
  const ks = (p.role === "GK" ? D.gkMetrics : D.metrics).filter(m => m[3] === g).map(m => pct(p, m[0])).filter(v => v != null);
  return ks.length ? ks.reduce((a, b) => a + b, 0) / ks.length : 0;
}

// ------------------------------------------------------------ router
const routes = {};
function go(h) { location.hash = h; }
function route() {
  const parts = location.hash.replace(/^#\/?/, "").split("/").filter(Boolean).map(decodeURIComponent);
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
  } else (routes[sec] || routes.home)(view, parts[1]);
  $$("#nav .nav-group").forEach(g => {
    const on = g.dataset.sec === (routes[sec] || sec === "k1" || sec === "k2" || sec === "scout" ? sec : "home");
    g.classList.toggle("open", on && !!$(".sub", g));
    $(".nav-item", g).classList.toggle("on", on);
    $$(".sub a", g).forEach(a => a.classList.toggle("on", on && a.dataset.sub === sub));
  });
  $("#side").classList.remove("open");
  icons(view);
  window.scrollTo(0, 0);
}
const SEC_COLOR = { home: C.c1, k1: C.c3, k2: C.c6, scout: C.c8, value: C.c9, insight: C.c5, sources: C.c4 };
function pageHead(view, sec, eyebrow, title, desc, act = "") {
  view.style.setProperty("--pc", SEC_COLOR[sec] || C.c1);
  document.title = `${title} · K리그 컬러스`;
  return `<header class="page-h"><div><div class="eyebrow">${esc(eyebrow)}</div><h1>${esc(title)}</h1>${desc ? `<p>${desc}</p>` : ""}</div>${act ? `<div class="ph-act">${act}</div>` : ""}</header>`;
}
function tabs(items, on) {
  return `<nav class="tabs">${items.map(([k, l, h], i) => `<a href="${h}" class="${k === on ? "on" : ""}"><span class="tn">${i + 1}</span>${esc(l)}</a>`).join("")}</nav>`;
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
  return `<div class="bar" style="--c:${c || "var(--pc, var(--c1))"}"><span style="width:${w}%"></span></div>`;
}
function pname(p, sub) {
  return `<div class="pname"><b>${esc(p.ko)}</b><small>${esc(sub ?? p.en)}</small></div>`;
}
function stat({ c, icon, label, fig, unit = "", sub = "", tag = "", href = "" }) {
  const tagName = href ? "a" : "div";
  return `<${tagName} class="card stat" style="--sc:${c}" ${href ? `href="${href}"` : ""}>
    <div class="st-h"><span class="ic"><i data-i="${icon}"></i></span><span class="lbl">${label}</span>${href ? `<span class="arrow"><i data-i="out"></i></span>` : ""}</div>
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
    g += `<line x1="${X(x0)}" y1="${Y(a + b * x0)}" x2="${X(x1)}" y2="${Y(a + b * x1)}" stroke="rgba(255,255,255,.25)" stroke-dasharray="4 4"/>`;
  }
  const links = pts.filter(p => p.link).map(p => {
    const o = pts.find(q => q.id === p.link);
    return o ? `<line x1="${X(p.x)}" y1="${Y(p.y)}" x2="${X(o.x)}" y2="${Y(o.y)}" stroke="${p.c}" stroke-opacity=".55" stroke-width="1.5" stroke-dasharray="3 4"/>` : "";
  }).join("");
  const dots = pts.map(p => `<g class="pt map-pt" data-href="${p.href || ""}">
      ${p.ring ? `<circle cx="${X(p.x)}" cy="${Y(p.y)}" r="${(p.r || 6) + 6}" fill="none" stroke="${p.c}" stroke-opacity=".6"/>` : ""}
      <circle cx="${X(p.x)}" cy="${Y(p.y)}" r="${p.r || 6}" fill="${p.c}" fill-opacity="${p.dim ? .35 : .95}"/>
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
  series.forEach(s => {
    const pts = s.v.map((v, i) => pt(i, R * Math.max(4, Math.min(100, v)) / 100));
    g += `<polygon points="${pts.map(p => p.join(",")).join(" ")}" fill="${s.c}" fill-opacity="${series.length > 1 ? .16 : .24}" stroke="${s.c}" stroke-width="2" stroke-linejoin="round"/>`;
    g += pts.map(p => `<circle cx="${p[0]}" cy="${p[1]}" r="3" fill="${s.c}"/>`).join("");
  });
  return `<svg class="radar" viewBox="-40 0 ${size + 80} ${size}" width="100%" style="max-width:${size + 120}px;display:block;margin:0 auto" role="img" aria-label="원형 다이어그램">${g}</svg>`;
}
function legend(items) { return `<div class="legend">${items.map(([c, l]) => `<span><i class="sw" style="--c:${c}"></i>${esc(l)}</span>`).join("")}</div>`; }
// 2차원 좌표: 표준화 후 주성분 2개 (거듭제곱법)
function pca2(rows) {
  const n = rows.length, m = rows[0].length;
  const mu = Array(m).fill(0).map((_, j) => rows.reduce((s, r) => s + r[j], 0) / n);
  const sd = mu.map((u, j) => Math.sqrt(rows.reduce((s, r) => s + (r[j] - u) ** 2, 0) / n) || 1);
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
  ${pageHead(view, "home", "2026 시즌 결산", "K리그 한눈에 보기", "1부와 2부의 팀·선수 기록, 스카우팅용 비교, 원화로 매긴 선수가치를 한곳에 모았습니다.")}
  <section class="grid g-stats">
    ${stat({ c: C.c3, icon: "trophy", label: "K리그1 우승", fig: esc(champ.short), sub: `승점 ${champ.pts} · 2위와 ${champ.pts - TEAMS[1].pts}점 차`, tag: `${champ.w}승`, href: tHref(champ) })}
    ${stat({ c: C.c6, icon: "trophy", label: "K리그2 우승", fig: esc(k2c.short), sub: `승점 ${k2c.pts} · 자동 승격`, tag: `${k2c.w}승`, href: tHref(k2c) })}
    ${stat({ c: C.c8, icon: "ball", label: `K리그1 득점왕 ${dot(false)}`, fig: scorer.g, unit: "골", sub: `${esc(scorer.ko)} · ${esc(T[scorer.team].short)}`, tag: `도움왕 ${esc(assister.ko)} ${assister.a}`, href: pHref(scorer) })}
    ${stat({ c: C.c9, icon: "won", label: `K리그1 선수가치 합계 ${dot(true)}`, fig: fmt.n(totalPv, 0), unit: "억원", sub: `${ACTIVE.length}명 · 승점 1점 ${fmt.n(D.params.price, 2)}억원`, tag: "PV", href: "#/value" })}
  </section>

  <section>
    <div class="sec-h" style="margin-bottom:12px"><h2>시즌 하이라이트</h2><a class="more" href="#/k2/teams">K리그2 전체 순위</a></div>
    <div class="mcards">
      ${mcard(TEAMS[0], TEAMS[1], "우승 경쟁", C.c3, `${TEAMS[0].pts} : ${TEAMS[1].pts}`, "승점", "K리그1 1·2위")}
      ${gwj && eland ? mcard(gwj, eland, "승강 PO", C.c7, `${gwj.rank}위 · ${eland.rank}위`, "1부 11위 대 2부 PO 패자", "광주 vs 서울이랜드") : ""}
      ${mcard(K2T[0], K2T[1], "자동 승격", C.c6, `${K2T[0].pts} : ${K2T[1].pts}`, "승점", "K리그2 1·2위")}
    </div>
  </section>

  <section class="grid g-main">
    <div class="card">
      <div class="card-h"><h2>선수가치 상위</h2><a class="more" href="#/value">전체 보기</a></div>
      ${top.slice(0, 6).map((p, i) => `
        <a class="qrow" href="${pHref(p)}">
          <span class="thumb" style="--tc:${RB[i % RB.length]}">${i + 1}</span>
          ${pname(p, `${T[p.team].short} · ${p.roleKo} · ${fmt.n(p.age, 0)}세`)}
          <span class="fig">${fmt.won(p.pv)}</span>
          <span class="btn sm tint" style="--bc:${RB[i % RB.length]}" data-cmp="${p.id}">대체 선수</span>
        </a>`).join("")}
    </div>
    <div class="card">
      <div class="card-h"><h2>리그 리더</h2><span class="meta">K리그1 · K리그2</span></div>
      <div class="act-list">
        ${[
          [C.c7, `K리그1 득점 · ${scorer.ko}`, `${scorer.g}골`, pHref(scorer)],
          [C.c8, `K리그1 도움 · ${assister.ko}`, `${assister.a}도움`, pHref(assister)],
          [C.c9, `K리그2 득점 · ${k2s.ko}`, `${k2s.g}골`, pHref(k2s)],
          [C.c2, `최소 실점 · ${TEAMS.slice().sort((a, b) => a.ga - b.ga)[0].short}`, `${TEAMS.slice().sort((a, b) => a.ga - b.ga)[0].ga}실점`, tHref(TEAMS.slice().sort((a, b) => a.ga - b.ga)[0])],
          [C.c3, `점유율 1위 · ${TEAMS.slice().sort((a, b) => b.poss - a.poss)[0].short}`, `${TEAMS.slice().sort((a, b) => b.poss - a.poss)[0].poss}%`, tHref(TEAMS.slice().sort((a, b) => b.poss - a.poss)[0])],
          [C.c5, `23세 이하 PV 1위 · ${u23[0].ko}`, fmt.won(u23[0].pv), pHref(u23[0])],
          [C.c6, `인건비 대비 승점 1위 · ${TEAMS.filter(t => t.ptsPer10).sort((a, b) => b.ptsPer10 - a.ptsPer10)[0].short}`, `10억당 ${TEAMS.filter(t => t.ptsPer10).sort((a, b) => b.ptsPer10 - a.ptsPer10)[0].ptsPer10}점`, tHref(TEAMS.filter(t => t.ptsPer10).sort((a, b) => b.ptsPer10 - a.ptsPer10)[0])],
        ].map(([c, l, v, h]) => `<a class="act" href="${h}"><span class="sw" style="--c:${c}"></span><span>${esc(l)}</span><span class="v">${esc(v)}</span></a>`).join("")}
      </div>
    </div>
  </section>

  <section class="card">
    <div class="card-h"><h2>연봉과 승점</h2><span class="meta">원 크기 = 등록 선수 PV 합계 · 김천 제외(군 소속)</span></div>
    ${scatter({ pts: TEAMS.filter(t => t.pay).map(t => ({ x: t.pay, y: t.pts, c: t.color, label: t.short, r: 4 + Math.sqrt(t.squadPv) / 3, href: tHref(t) })),
      xl: "연봉 총액(억원, 2025 공개·추정)", yl: "2026 승점", fitLine: true, xf: v => fmt.n(v, 0), yf: v => fmt.n(v, 0), w: 1000, hgt: 340 })}
  </section>`;
  hookChart(view);
  $$("[data-cmp]", view).forEach(b => b.addEventListener("click", e => { e.preventDefault(); go(`#/scout/compare/${b.dataset.cmp}`); }));
};
function mcard(a, b, pill, c, score, d, foot) {
  return `<a class="card mcard" href="${tHref(a)}" style="--sc:${c}">
    <div class="mc-top"><span class="meta">${esc(foot)}</span><span class="pill" style="background:${c};color:#0b0b0b">${esc(pill)}</span></div>
    <div class="mc-mid">
      <div class="pname" style="align-items:center;gap:8px"><span class="crest" style="--tc:${a.color}">${esc(a.short.slice(0, 1))}</span><b>${esc(a.short)}</b></div>
      <div class="mc-score"><div class="s">${esc(score)}</div><div class="d">${esc(d)}</div></div>
      <div class="pname" style="align-items:center;gap:8px"><span class="crest" style="--tc:${b.color}">${esc(b.short.slice(0, 1))}</span><b>${esc(b.short)}</b></div>
    </div>
    <div class="mc-bot"><span>${a.w}승 ${a.d}무 ${a.l}패</span><span>${b.w}승 ${b.d}무 ${b.l}패</span></div></a>`;
}

function leagueTable(list, lg) {
  const full = lg.full;
  return `<table class="tbl"><thead><tr><th>#</th><th>팀</th><th class="r">경기</th><th class="r">승</th><th class="r">무</th><th class="r">패</th><th class="r">득</th><th class="r">실</th><th class="r">득실</th><th class="r">승점</th>${full ? `<th class="r">xG</th><th class="r">점유율</th>` : `<th>감독</th>`}<th class="r">인건비</th><th>비고</th></tr></thead><tbody>
  ${list.map(t => `<tr class="link" data-href="${tHref(t)}">
    <td class="rank-n">${t.rank}</td><td>${teamTag(t.id)}</td>
    <td class="r num">${t.p}</td><td class="r num">${t.w}</td><td class="r num">${t.d}</td><td class="r num">${t.l}</td>
    <td class="r num">${t.gf}</td><td class="r num">${t.ga}</td><td class="r num">${fmt.sgn(t.gf - t.ga)}</td>
    <td class="r num" style="color:var(--t1);font-weight:600">${t.pts}</td>
    ${full ? `<td class="r num">${t.xg ?? "–"}</td><td class="r num">${t.poss ?? "–"}%</td>` : `<td class="t2">${esc(t.manager || "")}</td>`}
    <td class="r num">${t.pay ? fmt.won(t.pay) : "–"}</td>
    <td>${t.note ? (/승격|우승/.test(t.note) ? `<span class="pill up">${esc(t.note)}</span>` : /강등|최하위|승강/.test(t.note) ? `<span class="pill down">${esc(t.note)}</span>` : `<span class="meta">${esc(t.note)}</span>`) : ""}</td></tr>`).join("")}
  </tbody></table>`;
}
function lowerTable(list) {
  return `<table class="tbl"><thead><tr><th>#</th><th>팀</th><th class="r">경기</th><th class="r">승</th><th class="r">무</th><th class="r">패</th><th class="r">득</th><th class="r">실</th><th class="r">승점</th><th>비고</th></tr></thead><tbody>
  ${list.map(t => `<tr><td class="rank-n">${t.rank}</td><td><b style="font-weight:500">${esc(t.ko)}</b></td>
    <td class="r num">${t.p}</td><td class="r num">${t.w}</td><td class="r num">${t.d}</td><td class="r num">${t.l}</td><td class="r num">${t.gf}</td><td class="r num">${t.ga}</td>
    <td class="r num" style="color:var(--t1);font-weight:600">${t.pts}</td><td class="meta">${esc(t.note || "")}</td></tr>`).join("")}</tbody></table>`;
}

// ------------------------------------------------------------ TEAM FEATURES · 유사 게임모델
const TF = {
  k1: [
    ["ppg", "경기당 승점", t => t.ppg, "res"], ["gf", "경기당 득점", t => t.gf / t.p, "res"], ["ga", "경기당 실점", t => -t.ga / t.p, "res"],
    ["xg", "경기당 xG", t => t.xg / t.p, "res"], ["poss", "점유율", t => t.poss, "sty"], ["ppda", "압박 강도", t => -t.style.ppda, "sty"],
    ["tilt", "필드 틸트", t => t.style.tilt, "sty"], ["direct", "직선성", t => t.style.direct, "sty"], ["high", "라인 높이", t => t.style.high, "sty"],
    ["cross", "크로스 비중", t => t.style.cross, "sty"], ["setp", "세트피스 비중", t => t.style.setp, "sty"],
    ["age", "젊은 스쿼드", t => -t.avgAge, "sq"], ["u23", "U23 비중", t => t.u23Share * 100, "sq"], ["for", "외국인 수", t => t.foreign, "sq"],
    ["pv", "스쿼드 PV", t => Math.log(t.squadPv), "sq"],
  ],
  k2: [
    ["ppg", "경기당 승점", t => t.ppg, "res"], ["gf", "경기당 득점", t => t.gf / t.p, "res"], ["ga", "경기당 실점", t => -t.ga / t.p, "res"],
    ["win", "승률", t => t.w / t.p * 100, "res"], ["draw", "무승부 비중", t => t.d / t.p * 100, "sty"], ["gd", "경기당 득실", t => (t.gf - t.ga) / t.p, "res"],
  ],
};
const RADAR = {
  k1: [["gf", "득점력"], ["xg", "xG"], ["poss", "점유율"], ["ppda", "압박"], ["tilt", "필드 틸트"], ["direct", "직선성"], ["setp", "세트피스"], ["ga", "수비"]],
  k2: [["gf", "득점력"], ["win", "승률"], ["ppg", "승점"], ["gd", "득실"], ["draw", "무승부"], ["ga", "수비"]],
};
const MAPF = { k1: ["poss", "ppda", "tilt", "direct", "high", "cross", "setp", "gf", "ga"], k2: ["gf", "ga", "win", "draw"] };
function teamPctl(lg, t, key) {
  const f = TF[lg.key].find(x => x[0] === key)[2];
  const vals = lg.teams.map(f).sort((a, b) => a - b), v = f(t);
  return Math.round(vals.indexOf(v) / Math.max(vals.length - 1, 1) * 100);
}
function similarTeams(lg, t0, w = { res: 1, sty: 1.5, sq: .5 }) {
  const fs = TF[lg.key];
  const st = fs.map(([, , f]) => { const v = lg.teams.map(f); const mu = v.reduce((a, b) => a + b) / v.length; return Math.sqrt(v.reduce((a, b) => a + (b - mu) ** 2, 0) / v.length) || 1; });
  return lg.teams.filter(t => t.id !== t0.id).map(t => {
    let d = 0, ws = 0;
    fs.forEach(([, , f, g], i) => { const wk = w[g] ?? 1; d += wk * ((f(t) - f(t0)) / st[i]) ** 2; ws += wk; });
    return { t, s: 100 * Math.exp(-0.5 * d / Math.max(ws, 1)) };
  }).sort((a, b) => b.s - a.s);
}
const T_RANK = {
  k1: [
    ["pts", "승점", t => t.pts, 0], ["gd", "득실차", t => t.gf - t.ga, 0], ["gf", "득점", t => t.gf, 0], ["ga", "실점(적은 순)", t => -t.ga, 0],
    ["xg", "xG", t => t.xg, 1], ["xgd", "득점 − xG", t => t.gf - t.xg, 1], ["poss", "점유율", t => t.poss, 1], ["squadPv", "스쿼드 PV", t => t.squadPv, 0],
    ["pay", "인건비", t => t.pay, 1], ["ptsPer10", "인건비 10억원당 승점", t => t.ptsPer10, 2], ["avgAge", "평균 나이(낮은 순)", t => -t.avgAge, 1],
    ["u23Share", "U23 출전 비중", t => t.u23Share * 100, 0], ["ppda", "압박 강도(PPDA 낮은 순)", t => -t.style.ppda, 1], ["tilt", "필드 틸트", t => t.style.tilt, 1],
  ],
  k2: [
    ["pts", "승점", t => t.pts, 0], ["gd", "득실차", t => t.gf - t.ga, 0], ["gf", "득점", t => t.gf, 0], ["ga", "실점(적은 순)", t => -t.ga, 0],
    ["win", "승률", t => t.w / t.p * 100, 1], ["pay", "인건비(2025)", t => t.pay, 1], ["ptsPer10", "인건비 10억원당 승점", t => t.pay ? t.pts / t.pay * 10 : null, 2],
  ],
};
const TSTATE = { k1: { rank: "pts", sel: null }, k2: { rank: "pts", sel: null } };

function viewTeams(view, lg, tab, id) {
  const base = `#/${lg.key}/teams`;
  view.innerHTML = pageHead(view, lg.key, `${lg.name} · 팀 분석`, tab === "rank" ? "데이터별 팀 순위" : tab === "map" ? "유사 게임모델 지도" : `${lg.name} ${lg.teams.length}개 구단`,
    tab === "map" ? "전술 지표를 두 축으로 압축한 좌표입니다. 가까이 있을수록 비슷한 방식으로 경기합니다." : "") +
    tabs([["list", "팀 목록", base], ["rank", "데이터별 팀 순위", `${base}/rank`], ["map", "원형 다이어그램 · 유사 게임모델", `${base}/map`]], tab) +
    `<div id="tv"></div>`;
  const box = $("#tv", view);
  if (tab === "rank") return teamRank(box, lg);
  if (tab === "map") return teamMap(box, lg, id);
  box.innerHTML = `
    <section class="tcards" style="margin-top:24px">${lg.teams.map(t => `
      <a class="card tcard" href="${tHref(t)}" style="--tc:${t.color}">
        <div class="tc-top"><span class="crest">${esc(t.short.slice(0, 1))}</span><h3>${esc(t.ko)}</h3><span class="tc-rank">${t.rank}위</span></div>
        <p class="meta" style="margin-top:10px">${esc(t.model || t.note || `${t.manager || ""} 감독`)}</p>
        <div class="tc-nums">
          <div><span>승점</span><b>${t.pts}</b></div>
          <div><span>득실</span><b>${fmt.sgn(t.gf - t.ga)}</b></div>
          <div><span>${lg.full ? "스쿼드 PV" : "인건비"}</span><b>${lg.full ? fmt.n(t.squadPv, 0) : t.pay ? fmt.n(t.pay, 0) : "–"}</b></div>
        </div></a>`).join("")}</section>
    <section class="card" style="margin-top:24px"><div class="card-h"><h2>최종 순위</h2><span class="meta">${lg.full ? "xG는 FotMob 기준" : "인건비는 2025 연맹 공개분"}</span></div>
      <div class="tbl-wrap">${leagueTable(lg.teams, lg)}</div></section>
    ${lg.key === "k2" ? `<section class="card" style="margin-top:24px"><div class="card-h"><h2>참고 · K3 · K4리그</h2><span class="meta">세미프로 3·4부</span></div>
      <div class="tabs" id="lw"><button class="on" data-v="k3">K3리그</button><button data-v="k4">K4리그</button></div>
      <div class="tbl-wrap" id="lwt" style="margin-top:12px">${lowerTable(D.k3)}</div></section>` : ""}`;
  $$("#lw button", box).forEach(b => b.onclick = () => { $$("#lw button", box).forEach(x => x.classList.toggle("on", x === b)); $("#lwt", box).innerHTML = lowerTable(D[b.dataset.v]); });
  linkRows(box);
}

function teamRank(box, lg) {
  const S = TSTATE[lg.key];
  const opts = T_RANK[lg.key];
  box.innerHTML = `<section class="card" style="margin-top:24px">
    <div class="chips" id="tr-m">${opts.map(([k, l], i) => `<button class="chip" data-v="${k}" style="--cc:${RB[i % RB.length]}">${esc(l)}</button>`).join("")}</div>
    <div class="tbl-wrap" id="tr-t" style="margin-top:16px"></div></section>`;
  const draw = () => {
    $$("#tr-m .chip", box).forEach(c => c.classList.toggle("on", c.dataset.v === S.rank));
    const [k, l, f, d] = opts.find(o => o[0] === S.rank);
    const list = lg.teams.filter(t => f(t) != null && !isNaN(f(t))).sort((a, b) => f(b) - f(a));
    const max = Math.max(...list.map(t => Math.abs(f(t))), .001);
    $("#tr-t", box).innerHTML = `<table class="tbl"><thead><tr><th>#</th><th>팀</th><th>${lg.full ? "게임 모델" : "감독"}</th><th style="width:38%">${esc(l)}</th><th class="r">값</th></tr></thead><tbody>
      ${list.map((t, i) => `<tr class="link" data-href="${tHref(t)}"><td class="rank-n">${i + 1}</td><td>${teamTag(t.id)}</td><td class="t2">${esc(t.model || t.manager || "")}</td>
        <td>${bar(Math.abs(f(t)), max, t.color)}</td><td class="r num">${fmt.n(Math.abs(f(t)), d)}</td></tr>`).join("")}</tbody></table>`;
    linkRows(box);
  };
  $$("#tr-m .chip", box).forEach(c => c.onclick = () => { S.rank = c.dataset.v; draw(); });
  draw();
}

function teamMap(box, lg, id) {
  const S = TSTATE[lg.key];
  if (id && T[id]) S.sel = id;
  if (!S.sel || !lg.teams.find(t => t.id === S.sel)) S.sel = lg.teams[0].id;
  const t0 = T[S.sel];
  const fs = TF[lg.key].filter(f => MAPF[lg.key].includes(f[0]));
  const pc = pca2(lg.teams.map(t => fs.map(f => f[2](t))));
  const sims = similarTeams(lg, t0);
  const near = sims.slice(0, 3).map(s => s.t.id);
  const top = sims[0].t;
  const loads = pc.comps.map(u => fs.map((f, j) => [f[1], u[j]]).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 2));
  const axisName = (ld) => ld.map(([l, v]) => `${l}${v > 0 ? "↑" : "↓"}`).join(" · ");
  const pts = lg.teams.map((t, i) => ({ id: t.id, x: pc.xy[i][0], y: pc.xy[i][1], c: t.color, label: t.short, r: t.id === t0.id ? 9 : 7,
    ring: t.id === t0.id, dim: t.id !== t0.id && !near.includes(t.id), href: `#/${lg.key}/teams/map/${t.id}` }));
  pts.forEach(p => { if (near.includes(p.id)) p.link = t0.id; });
  const axes = RADAR[lg.key];
  box.innerHTML = `
  <section class="grid g-main" style="margin-top:24px">
    <div class="card">
      <div class="card-h"><h2>게임모델 좌표</h2><label class="field" style="margin-left:auto;flex-direction:row;align-items:center;gap:8px"><span>기준 팀</span>
        <select id="tm-s">${lg.teams.map(t => `<option value="${t.id}" ${t.id === t0.id ? "selected" : ""}>${esc(t.ko)}</option>`).join("")}</select></label></div>
      ${scatter({ pts, w: 760, hgt: 460, axes: false })}
      <p class="note" style="margin-top:8px">가로축 ${esc(axisName(loads[0]))} (설명력 ${Math.round(pc.ev[0] * 100)}%), 세로축 ${esc(axisName(loads[1]))} (설명력 ${Math.round(pc.ev[1] * 100)}%). 점선은 ${esc(t0.short)}와 가장 닮은 세 팀입니다. 점을 누르면 기준 팀이 바뀝니다.</p>
    </div>
    <div class="card">
      <div class="card-h"><h2>${esc(t0.short)}와 닮은 팀</h2><span class="meta">유사도 0~100</span></div>
      ${sims.slice(0, 6).map((r, i) => `<a class="sim-item" href="#/${lg.key}/teams/map/${r.t.id}" style="grid-template-columns:28px minmax(0,1fr) 90px 48px">
        <span class="rank-n">${i + 1}</span><div class="pname"><b>${teamTag(r.t.id)}</b><small>${esc(r.t.model || `${r.t.rank}위 · 승점 ${r.t.pts}`)}</small></div>${bar(r.s, 100, r.t.color)}<span class="sim-score" style="color:${r.t.color}">${fmt.n(r.s, 0)}</span></a>`).join("")}
    </div>
  </section>
  <section class="grid g-2" style="margin-top:16px">
    <div class="card">
      <div class="card-h"><h2>원형 다이어그램</h2><span class="meta">리그 안 백분위</span></div>
      ${radar(axes.map(a => a[1]), [{ c: t0.color, v: axes.map(a => teamPctl(lg, t0, a[0])) }, { c: top.color, v: axes.map(a => teamPctl(lg, top, a[0])) }])}
      ${legend([[t0.color, t0.short], [top.color, `${top.short} (가장 닮은 팀)`]])}
    </div>
    <div class="card">
      <div class="card-h"><h2>지표 비교</h2><span class="meta">${esc(t0.short)} · ${esc(top.short)}</span></div>
      <table class="tbl"><thead><tr><th>지표</th><th class="r">${esc(t0.short)}</th><th class="r">${esc(top.short)}</th></tr></thead><tbody>
      ${TF[lg.key].map(([k, l, f]) => `<tr><td>${esc(l)}</td><td class="r num">${fmt.n(Math.abs(k === "pv" ? t0.squadPv : f(t0)), ["for", "pv"].includes(k) ? 0 : 2)}</td><td class="r num">${fmt.n(Math.abs(k === "pv" ? top.squadPv : f(top)), ["for", "pv"].includes(k) ? 0 : 2)}</td></tr>`).join("")}
      </tbody></table>
    </div>
  </section>`;
  $("#tm-s", box).onchange = e => go(`#/${lg.key}/teams/map/${e.target.value}`);
  hookChart(box);
}

function viewTeam(view, lg, id) {
  const t = T[id];
  if (!t) { view.innerHTML = `<div class="empty">팀을 찾을 수 없습니다.</div>`; return; }
  const axes = RADAR[lg.key];
  const sims = similarTeams(lg, t).slice(0, 4);
  const head = pageHead(view, lg.key, `${lg.name} · 팀 분석`, t.ko, `${t.rank}위 · ${esc(t.manager || "")} 감독${t.form ? ` · ${t.form}` : ""}${t.note ? ` · ${esc(t.note)}` : ""}`,
    `<a class="btn" href="#/${lg.key}/teams/map/${t.id}"><i data-i="map"></i>유사 게임모델</a>`);
  const radarCard = `<div class="card">
      <div class="card-h"><h2>원형 다이어그램</h2><span class="meta">${lg.name} ${lg.teams.length}팀 중 백분위</span></div>
      ${radar(axes.map(a => a[1]), [{ c: t.color, v: axes.map(a => teamPctl(lg, t, a[0])) }])}
    </div>`;
  const simCard = `<div class="card"><div class="card-h"><h2>닮은 팀</h2><a class="more" href="#/${lg.key}/teams/map/${t.id}">좌표에서 보기</a></div>
      ${sims.map((r, i) => `<a class="sim-item" href="${tHref(r.t)}" style="grid-template-columns:28px minmax(0,1fr) 48px"><span class="rank-n">${i + 1}</span><div class="pname"><b>${teamTag(r.t.id)}</b><small>${esc(r.t.model || `${r.t.rank}위 · 승점 ${r.t.pts}`)}</small></div><span class="sim-score" style="color:${r.t.color}">${fmt.n(r.s, 0)}</span></a>`).join("")}</div>`;

  if (!lg.full) {
    const roster = K2P.filter(p => p.team === t.id);
    view.innerHTML = head + `
    <section class="grid g-stats">
      ${stat({ c: C.c6, icon: "trophy", label: `순위 · 승점 ${dot(false)}`, fig: `${t.rank}위`, sub: `${t.w}승 ${t.d}무 ${t.l}패`, tag: `${t.pts}점` })}
      ${stat({ c: C.c8, icon: "ball", label: `득점 · 실점 ${dot(false)}`, fig: `${t.gf} / ${t.ga}`, sub: `경기당 ${fmt.n(t.gf / t.p, 2)}골 · ${fmt.n(t.ga / t.p, 2)}실점`, tag: fmt.sgn(t.gf - t.ga) })}
      ${stat({ c: C.c9, icon: "won", label: `선수단 인건비 ${dot(!t.pay)}`, fig: t.pay ? fmt.n(t.pay, 1) : "–", unit: t.pay ? "억원" : "", sub: t.pay ? "2025 연맹 공개" : "공개 자료 없음", tag: t.pay ? `10억당 ${fmt.n(t.pts / t.pay * 10, 1)}점` : "" })}
      ${stat({ c: C.c3, icon: "shield", label: "홈", fig: esc(t.city || "–"), sub: `${esc(t.stadium || "")}${t.cap ? ` · ${fmt.n(t.cap)}석` : ""}` })}
    </section>
    <section class="grid g-2">${radarCard}${simCard}</section>
    <section class="card"><div class="card-h"><h2>주요 선수</h2><span class="meta">득점·도움 상위 공개분</span></div>
      ${roster.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>선수</th><th>포지션</th><th class="r">나이</th><th class="r">득점</th><th class="r">도움</th><th>메모</th></tr></thead><tbody>
      ${roster.map(p => `<tr class="link" data-href="${pHref(p)}"><td>${pname(p, `${p.en} · ${p.nat}`)}</td><td>${esc(p.roleKo)}</td><td class="r num">${fmt.n(p.age, 0)}</td><td class="r num">${p.g}</td><td class="r num">${p.a}</td><td class="meta">${esc(p.memo || "")}</td></tr>`).join("")}
      </tbody></table></div>` : `<p class="empty">공개된 득점·도움 상위 선수가 없습니다.</p>`}
    </section>
    ${k2Notice()}`;
    linkRows(view);
    return;
  }

  const roster = ALL.filter(p => p.team === id).sort((a, b) => b.min - a.min);
  const st = t.style;
  const styleRows = [
    ["점유율", t.poss, "%", false, 35, 60, false, "poss"], ["xG", t.xg, "", false, 30, 65, false, "xg"], ["PPDA(압박 강도)", st.ppda, "", true, 7, 16, true, "ppda"],
    ["필드 틸트", st.tilt, "%", false, 30, 70, true, "tilt"], ["직선성(전진 속도)", st.direct, "", false, .25, .6, true, "direct"],
    ["평균 수비 라인 높이", st.high, "m", false, 30, 52, true, "high"], ["크로스 비중", st.cross, "%", false, 10, 26, true, "cross"], ["세트피스 득점 비중", st.setp, "%", false, 12, 38, true, "setp"],
  ];
  const rk = (key, v, inv) => { const vals = TEAMS.map(x => key === "poss" ? x.poss : key === "xg" ? x.xg : x.style[key]); return vals.slice().sort((a, b) => inv ? a - b : b - a).indexOf(v) + 1; };
  view.innerHTML = head + `
  <section class="grid g-stats">
    ${stat({ c: C.c3, icon: "trophy", label: `순위 · 승점 ${dot(false)}`, fig: `${t.rank}위`, sub: `${t.w}승 ${t.d}무 ${t.l}패 · 경기당 ${fmt.n(t.ppg, 2)}점`, tag: `${t.pts}점` })}
    ${stat({ c: C.c7, icon: "ball", label: `득점 · 실점 ${dot(false)}`, fig: `${t.gf} / ${t.ga}`, sub: `xG ${t.xg} · 득점−xG ${fmt.sgn(t.gf - t.xg, 1)}`, tag: fmt.sgn(t.gf - t.ga) })}
    ${stat({ c: C.c9, icon: "won", label: `선수단 인건비 ${dot(t.paySrc !== "pub")}`, fig: t.pay ? fmt.n(t.pay, 1) : "–", unit: "억원", sub: esc(t.payNote), tag: t.ptsPer10 ? `10억당 ${t.ptsPer10}점` : "" })}
    ${stat({ c: C.c2, icon: "users", label: `구단 운영비 ${dot(true)}`, fig: t.budget ? fmt.n(t.budget, 0) : "–", unit: t.budget ? "억원" : "", sub: t.budget ? "인건비 비중으로 역산" : "국군체육부대 예산", tag: `PV ${fmt.n(t.squadPv, 0)}억` })}
  </section>

  <section class="grid g-main">
    <div class="card">
      <div class="card-h"><h2>게임 모델 · ${esc(t.model)}</h2><span class="meta">${t.form} · ${esc(t.manager)}</span></div>
      <p class="prose">${esc(t.modelText)}</p>
      <h3 class="group-h" style="--c:${t.color};margin-top:22px">데이터로 본 팀 전술</h3>
      <div class="pct-list">${styleRows.map(([l, v, u, inv, lo, hi, est, key], i) => `<div class="pct-row"><span class="lab">${dot(est)}${esc(l)}</span>${bar(inv ? hi - v : v - lo, hi - lo, RB[i % RB.length])}
          <span class="v">${fmt.n(v, v < 1 ? 2 : 1)}${u}</span><span class="p">${rk(key, v, inv)}위</span></div>`).join("")}</div>
      <p class="note" style="margin-top:12px">점유율·xG는 FotMob 공개값. 나머지는 점유율·xG·실점으로 추정한 값으로, 구단 간 상대 비교용입니다.</p>
    </div>
    ${radarCard}
  </section>

  <section class="grid g-main">
    <div class="card"><div class="card-h"><h2>베스트 일레븐</h2><span class="meta">출전시간 기준 · ${t.form}</span></div>${pitchXI(t)}</div>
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
        <dt>연고</dt><dd>${esc(t.city)}</dd><dt>경기장</dt><dd>${esc(t.stadium)} · ${fmt.n(t.cap)}석</dd>
        <dt>창단</dt><dd>${t.founded}</dd><dt>운영 형태</dt><dd>${esc(t.owner)}</dd>
        <dt>평균 관중</dt><dd>${t.att ? fmt.n(t.att) + "명" : "공개 자료 미확보"}</dd>
        <dt>평균 나이</dt><dd>${t.avgAge}세 (출전시간 가중)</dd><dt>외국인</dt><dd>${t.foreign}명</dd>
        <dt>U23 출전 비중</dt><dd>${Math.round(t.u23Share * 100)}%</dd><dt>스쿼드 PV</dt><dd>${fmt.won(t.squadPv)}</dd>
      </dl></div>
  </section>

  <section class="card"><div class="card-h"><h2>선수단</h2><span class="meta">${roster.length}명 · 출전시간 순</span></div>
    <div class="tbl-wrap"><table class="tbl"><thead><tr><th>선수</th><th>포지션</th><th class="r">나이</th><th class="r">출전</th><th class="r">출전시간</th><th class="r">득점</th><th class="r">도움</th><th class="r">평점</th><th class="r">계약</th><th class="r">PV</th></tr></thead><tbody>
    ${roster.map(p => `<tr class="link" data-href="${pHref(p)}"><td>${pname(p, p.left ? `시즌 중 이적 · ${p.left}` : `${p.en} · ${p.nat}`)}</td><td>${esc(p.roleKo)}</td>
      <td class="r num">${fmt.n(p.age, 1)}</td><td class="r num">${p.st}+${p.sb} ${dot(isEst(p, "apps"))}</td><td class="r num">${fmt.n(p.min)} ${dot(isEst(p, "min"))}</td>
      <td class="r num">${p.g}</td><td class="r num">${p.a}</td><td class="r num">${fmt.n(p.q, 2)}</td><td class="r num">${p.contract}</td><td class="r num">${fmt.won(p.pv)}</td></tr>`).join("")}
    </tbody></table></div></section>`;
  linkRows(view);
}
function k2Notice() {
  return `<div class="notice"><i data-i="info"></i><div><b>K리그2 세부 기록은 수집 중입니다.</b> 지금은 최종 순위, 2025 인건비, 득점·도움 상위 선수만 공개 자료로 들어가 있습니다. K리그 데이터 포털 기록을 받는 대로 선수별 세부 지표와 PV를 K리그1과 같은 방식으로 채웁니다.</div></div>`;
}
function pitchXI(t) {
  const lay = {
    "4-4-2": [[50, 92], [12, 70], [37, 77], [63, 77], [88, 70], [12, 43], [37, 51], [63, 51], [88, 43], [34, 17], [66, 17]],
    "4-2-3-1": [[50, 92], [12, 70], [37, 77], [63, 77], [88, 70], [34, 55], [66, 55], [14, 32], [50, 35], [86, 32], [50, 12]],
    "4-3-3": [[50, 92], [12, 70], [37, 77], [63, 77], [88, 70], [50, 57], [27, 43], [73, 43], [16, 20], [50, 12], [84, 20]],
    "3-4-3": [[50, 92], [26, 76], [50, 78], [74, 76], [10, 52], [37, 54], [63, 54], [90, 52], [18, 24], [50, 14], [82, 24]],
  }[t.form];
  return `<div class="pitch-wrap">
    <svg viewBox="0 0 68 80" preserveAspectRatio="none" aria-hidden="true">
      <rect x=".5" y=".5" width="67" height="79" rx="2" fill="#0f1210" stroke="rgba(237,237,237,.16)"/>
      <line x1=".5" y1="40" x2="67.5" y2="40" stroke="rgba(237,237,237,.12)"/>
      <circle cx="34" cy="40" r="7" fill="none" stroke="rgba(237,237,237,.12)"/>
      <rect x="16" y=".5" width="36" height="12" fill="none" stroke="rgba(237,237,237,.12)"/>
      <rect x="16" y="67.5" width="36" height="12" fill="none" stroke="rgba(237,237,237,.12)"/>
    </svg>
    ${t.xi.map((x, i) => { const p = P[x.pid]; const [lx, ly] = lay[i]; return `
      <a class="pl" href="${pHref(p)}" style="left:${lx}%;top:${ly}%;--tc:${t.color}">
        <span class="dotp">${esc(p.no || "")}</span><b>${esc(p.ko)}</b><small>${fmt.n(p.min)}분</small></a>`; }).join("")}
  </div>`;
}

function leagueRank(key, t, asc) {
  const arr = TEAMS.filter(x => x[key] != null).map(x => x[key]).sort((a, b) => asc ? a - b : b - a);
  return arr.indexOf(t[key]) + 1;
}


// ------------------------------------------------------------ PLAYERS: 필터 검색 · 데이터별 순위
const METRIC_OPTS = D.metrics.map(([k, l, u]) => `<option value="${k}">${l} (${u})</option>`).join("");
const newF = () => ({ teams: new Set(), roles: new Set(), age: [16, 40], min: 0, pv: [0, 999], nat: "all", mf: [], sort: "pv", dir: -1, q: "" });
const FST = { k1: newF(), k2: Object.assign(newF(), { sort: "g" }), scout: Object.assign(newF(), { min: 600, mf: [{ k: "xg90", p: 70 }] }) };

function playerFilter(box, lg, F, advanced) {
  const full = lg.full;
  const pool = lg.players;
  const teamsIn = lg.teams.filter(t => pool.some(p => p.team === t.id));
  box.innerHTML = `
  <div class="filters">
    <aside class="card fpanel">
      <div class="fsec"><h3>팀</h3><div class="chips" id="f-team">${teamsIn.map(t => `<button class="chip" data-v="${t.id}" style="--cc:${t.color}">${esc(t.short)}</button>`).join("")}</div></div>
      <div class="fsec"><h3>포지션</h3><div class="chips" id="f-role">${ROLES.map(([k, l], i) => `<button class="chip" data-v="${k}" style="--cc:${RB[i]}">${l}</button>`).join("")}</div></div>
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
      ["ko", "선수", p => pname(p, `${p.en} · ${p.nat}`), false],
      ["team", "팀", p => teamTag(p.team), false],
      ["role", "포지션", p => esc(p.roleKo), false],
      ["age", "나이", p => `${fmt.n(p.age, 1)} ${isEst(p, "age") ? dot(true) : ""}`, true],
      ["min", "출전(분)", p => `${fmt.n(p.min)} ${dot(isEst(p, "min"))}`, true],
      ["g", "득점", p => p.g, true], ["a", "도움", p => p.a, true],
      ["q", "평점", p => `${fmt.n(p.q, 2)} ${dot(isEst(p, "rt"))}`, true],
      ...extra.map(k => [k, MET[k].l, p => `${fmt.m(k, p.m[k])} <span class="meta">${pct(p, k) ?? ""}</span>`, true]),
      ["pv", "PV", p => `<b style="font-weight:600;color:var(--t1)">${fmt.won(p.pv)}</b>`, true],
    ] : [
      ["ko", "선수", p => pname(p, `${p.en} · ${p.nat}`), false],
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
    $("#p-tbl", box).innerHTML = list.length ? `<table class="tbl"><thead><tr>${cols.map(([k, l, , r]) =>
      `<th class="sort ${r ? "r" : ""} ${F.sort === k ? "on" : ""}" data-k="${k}">${l}${F.sort === k ? (F.dir < 0 ? " ↓" : " ↑") : ""}</th>`).join("")}</tr></thead>
      <tbody>${list.map(p => `<tr class="link" data-href="${pHref(p)}">${cols.map(([k, , f, r]) => `<td class="${r ? "r num" : ""}">${f(p)}</td>`).join("")}</tr>`).join("")}</tbody></table>`
      : `<div class="empty">조건에 맞는 선수가 없습니다. 조건을 하나씩 풀어 보세요.</div>`;
    $$("#p-tbl th.sort", box).forEach(th => th.onclick = () => {
      if (F.sort === th.dataset.k) F.dir *= -1; else { F.sort = th.dataset.k; F.dir = -1; }
      draw();
    });
    linkRows($("#p-tbl", box));
  }
  draw();
}

const P_RANK = [
  ["pv", "PV(억원)", p => p.pv, "won"], ["q", "평점", p => p.q, 2], ["ga", "공격 포인트", p => p.g + p.a, 0], ["g", "득점", p => p.g, 0], ["a", "도움", p => p.a, 0],
  ...D.metrics.map(([k, l, u]) => [k, `${l} (${u})`, p => p.m[k], "m"]),
  ["value", "가성비(PV ÷ 추정 연봉)", p => p.wage ? p.pv / p.wage : null, 2],
];
const K2_RANK = [["ga", "공격 포인트", p => p.g + p.a, 0], ["g", "득점", p => p.g, 0], ["a", "도움", p => p.a, 0]];
const RST = { k1: { m: "pv", role: "all", minMin: 900 }, k2: { m: "ga", role: "all", minMin: 0 }, scout: { m: "xg90", role: "all", minMin: 900, lg: "k1" } };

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
      .sort((a, b) => f(b) - f(a)).slice(0, 50);
    const max = Math.max(...list.map(f), .001);
    const estK = MET[k] ? (p => !p.mReal.includes(k)) : k === "q" ? (p => isEst(p, "rt")) : k === "pv" || k === "value" ? () => true : () => false;
    const show = v => d === "won" ? fmt.won(v) : d === "m" ? fmt.m(k, v) : fmt.n(v, d);
    $("#rk-tbl", box).innerHTML = list.length ? `<table class="tbl"><thead><tr><th>#</th><th>선수</th><th>팀</th><th>포지션</th><th class="r">나이</th>${lg.full ? `<th class="r">출전시간</th>` : ""}<th style="width:30%">${esc(l)}</th><th class="r">값</th></tr></thead><tbody>
      ${list.map((p, i) => `<tr class="link" data-href="${pHref(p)}"><td class="rank-n">${i + 1}</td><td>${pname(p)}</td><td>${teamTag(p.team)}</td><td>${esc(p.roleKo)}</td>
        <td class="r num">${fmt.n(p.age, lg.full ? 1 : 0)}</td>${lg.full ? `<td class="r num">${fmt.n(p.min)}</td>` : ""}<td>${bar(f(p), max, i < 9 ? RB[i] : "rgba(255,255,255,.3)")}</td>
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
  view.innerHTML = pageHead(view, lg.key, `${lg.name} · 선수 분석`, tab === "rank" ? "데이터별 선수 순위" : "선수 필터 검색",
    lg.full ? `${lg.players.length}명 · 기본 정보부터 세부 지표까지` : `득점·도움 상위 ${lg.players.length}명 공개분`) +
    tabs([["list", "선수 목록 · 필터", base], ["rank", "데이터별 선수 순위", `${base}/rank`]], tab) +
    (lg.full ? "" : `<div style="margin-top:16px">${k2Notice()}</div>`) + `<div id="pv-box" style="margin-top:24px"></div>`;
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
  const pool = ACTIVE.filter(p => (p.role === "GK") === gk && p.id !== target.id && p.min >= (opt.minMin ?? 400));
  const s = zstats(keys, ACTIVE.filter(p => (p.role === "GK") === gk), gk ? "gk" : "of");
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
  if (!p.m) {
    const mates = K2P.filter(x => x.team === p.team && x.id !== p.id);
    view.innerHTML = pageHead(view, lg.key, `${lg.name} · 선수 분석`, p.ko, `${esc(t.ko)} · ${esc(p.roleKo)} · ${esc(p.en)} · ${esc(p.nat)}`) + `
    <section class="grid g-stats">
      ${stat({ c: C.c7, icon: "ball", label: `득점 ${dot(false)}`, fig: p.g, unit: "골", sub: `${lg.name} 득점 ${K2P.slice().sort((a, b) => b.g - a.g).findIndex(x => x.id === p.id) + 1}위` })}
      ${stat({ c: C.c8, icon: "git", label: `도움 ${dot(false)}`, fig: p.a, unit: "도움", sub: `공격 포인트 ${p.g + p.a}` })}
      ${stat({ c: C.c6, icon: "users", label: `나이 ${dot(true)}`, fig: fmt.n(p.age, 0), unit: "세", sub: `${p.born}년생` })}
      ${stat({ c: C.c3, icon: "shield", label: "소속", fig: esc(t.short), sub: `${t.rank}위 · 승점 ${t.pts}`, href: tHref(t) })}
    </section>
    ${p.memo ? `<section class="card"><p class="prose">${esc(p.memo)}</p></section>` : ""}
    ${mates.length ? `<section class="card"><div class="card-h"><h2>같은 팀 공개 선수</h2></div>${mates.map(m => `<a class="sim-item" href="${pHref(m)}" style="grid-template-columns:minmax(0,1fr) 80px">${pname(m, `${m.roleKo} · ${m.g}골 ${m.a}도움`)}</a>`).join("")}</section>` : ""}
    ${k2Notice()}`;
    return;
  }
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
          <p class="meta">${teamTag(p.team)} · ${esc(p.roleKo)}</p>
          <h2 style="margin-top:6px">${esc(p.ko)}</h2>
          <p class="en">${esc(p.en)} · ${esc(p.nat)}${p.loan ? ` · ${esc(p.loan)}` : ""}${p.own ? ` · 원소속 ${esc(p.own)}` : ""}${p.left ? ` · ${esc(p.left)}` : ""}</p>
        </div>
      </div>
      <div class="facts">
        <div><div class="k">나이 ${dot(isEst(p, "age"))}</div><div class="v">${fmt.n(p.age, 1)}</div></div>
        <div><div class="k">출전 ${dot(isEst(p, "apps"))}</div><div class="v">${p.st}<span class="t3">+${p.sb}</span></div></div>
        <div><div class="k">출전시간 ${dot(isEst(p, "min"))}</div><div class="v">${fmt.n(p.min)}분</div></div>
        <div><div class="k">평점 ${dot(isEst(p, "rt"))}</div><div class="v">${fmt.n(p.q, 2)}</div></div>
        <div><div class="k">${gk ? "클린시트" : "득점"} ${dot(false)}</div><div class="v">${gk ? (p.real.cs ?? "–") : p.g}</div></div>
        <div><div class="k">${gk ? "선방률" : "도움"} ${dot(gk ? !p.real.svp : false)}</div><div class="v">${gk ? fmt.n(p.m.svp, 1) + "%" : p.a}</div></div>
        <div><div class="k">계약 만료 ${dot(true)}</div><div class="v">${p.contract}</div></div>
        <div><div class="k">추정 연봉 ${dot(true)}</div><div class="v">${p.wage != null ? fmt.won(p.wage) : "–"}</div></div>
      </div>
      ${p.real.xg != null || p.real.xa != null || p.real.cc != null ? `<p class="note" style="margin-top:12px">시즌 누적 공개 기록: ${[
        p.real.xg != null ? `xG ${p.real.xg}` : "", p.real.xa != null ? `xA ${p.real.xa}` : "",
        p.real.cc != null ? `찬스 메이킹 ${p.real.cc}회` : "", p.real.bcc != null ? `빅찬스 메이킹 ${p.real.bcc}회` : "",
        p.real.rt != null ? `FotMob 평점 ${p.real.rt}` : ""].filter(Boolean).join(" · ")}</p>` : ""}
    </div>
    <div class="card">
      <div class="card-h" style="margin-bottom:0"><h2>PV · 선수가치</h2><a class="more" href="#/value">산정 기준</a></div>
      <div class="pv-fig">${fmt.pv(p.pv)}</div><span class="pv-unit">억원</span>
      <p class="meta mono">추정 범위 ${fmt.pv(p.pvLo)} ~ ${fmt.pv(p.pvHi)}억원 · 불확실성 ±${Math.round(b.unc * 100)}%</p>
      <div class="wf">
        <div class="wf-row"><span class="t2">사용가치 (DCF)</span>${bar(b.uv, wfMax, C.c3)}<span class="v">${fmt.n(b.uv, 1)}</span></div>
        <div class="wf-row"><span class="t2">교환가치 (거래 배수)</span>${bar(b.ev, wfMax, C.c6)}<span class="v">${fmt.n(b.ev, 1)}</span></div>
        <div class="wf-row"><span class="t2">성장 옵션</span>${bar(b.op, wfMax, C.c9)}<span class="v">${fmt.n(b.op, 1)}</span></div>
      </div>
      <p class="note" style="margin-top:14px">기여 승점 ${fmt.n(b.par, 2)}점 × 승점 시장가 ${D.params.price}억원 = 연간 기여 ${fmt.n(b.annual, 1)}억원,
        잔여 계약 ${b.years}년, 계약 계수 ${b.cf}, 시장 배수 ${fmt.n(b.mult, 2)}${b.export > 1 ? ", 해외 이적 프리미엄 1.15" : ""}${b.gaPrem > 1 ? `, 공격 포인트 프리미엄 ${fmt.n(b.gaPrem, 2)}` : ""}.</p>
    </div>
  </section>

  <section class="grid g-main">
    <div class="card">
      <div class="card-h"><h2>세부 지표 백분위</h2><span class="meta">${gk ? "골키퍼" : { DF: "수비수", MF: "미드필더", FW: "공격수" }[p.group]} 600분 이상 ${(POOL[p.group] || []).length}명 대비</span></div>
      ${Object.entries(groups).map(([g, rows]) => `
        <h3 class="group-h" style="--c:${GROUPS[g][1]}">${GROUPS[g][0]}</h3>
        <div class="pct-list">${rows.map(([k, l]) => {
          const pc = pct(p, k); const est = !p.mReal.includes(k);
          return `<div class="pct-row"><span class="lab">${dot(est)}${esc(l)}</span>${bar(pc ?? 0, 100, GROUPS[g][1])}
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
const scoutTabs = on => tabs([["search", "일반검색", "#/scout/search"], ["rank", "데이터별 순위", "#/scout/rank"], ["filter", "데이터 필터링", "#/scout/filter"], ["compare", "특정선수 기반 비교", "#/scout/compare"]], on);
const SQ = { q: "", lg: "all", role: "all" };

SCOUT.search = view => {
  view.innerHTML = pageHead(view, "scout", "스카우팅", "일반검색", "K리그1·K리그2 선수와 구단을 이름으로 찾습니다.") + scoutTabs("search") + `
  <section class="card" style="margin-top:24px">
    <div class="row">
      <label class="search" style="width:auto;flex:1;background:#202020"><i data-i="search"></i><input id="ss-q" type="search" placeholder="선수·팀 이름 (한글 또는 영문)" value="${esc(SQ.q)}" autocomplete="off"></label>
      <div class="chips" id="ss-lg"><button class="chip" data-v="all">전체</button><button class="chip" data-v="k1" style="--cc:var(--c3)">K리그1</button><button class="chip" data-v="k2" style="--cc:var(--c6)">K리그2</button></div>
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
    const ps = [...ACTIVE, ...K2P].filter(p => inLg(p) && (SQ.role === "all" || p.role === SQ.role) && (!s || p.ko.includes(SQ.q) || p.en.toLowerCase().includes(s)))
      .sort((a, b) => (b.pv ?? (b.g + b.a) / 3) - (a.pv ?? (a.g + a.a) / 3));
    const ts = [...TEAMS, ...K2T].filter(t => inLg(t) && (!s || t.ko.includes(SQ.q) || t.en.toLowerCase().includes(s) || (t.short || "").includes(SQ.q)));
    $("#ss-pc", view).textContent = `${ps.length}명`;
    $("#ss-tc", view).textContent = `${ts.length}팀`;
    $("#ss-p", view).innerHTML = ps.slice(0, 30).map(p => `<a class="qrow" href="${pHref(p)}">
        <span class="thumb" style="--tc:${tc(p.team)}">${esc(p.role)}</span>
        ${pname(p, `${T[p.team].short} · ${lgOf(p).name} · ${p.roleKo} · ${fmt.n(p.age, 0)}세`)}
        <span class="fig">${p.pv != null ? fmt.won(p.pv) : `${p.g}골 ${p.a}도움`}</span>
        ${p.m ? `<span class="btn sm tint" style="--bc:var(--c8)" data-cmp="${p.id}">비교</span>` : `<span class="pill">기본 기록</span>`}</a>`).join("") || `<div class="empty">검색 결과가 없습니다.</div>`;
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
  view.innerHTML = pageHead(view, "scout", "스카우팅", "데이터별 순위", "지표 하나를 골라 리그 전체 선수를 줄 세웁니다.") + scoutTabs("rank") + `
  <div class="chips" id="sr-lg" style="margin-top:16px"><button class="chip" data-v="k1" style="--cc:var(--c3)">K리그1</button><button class="chip" data-v="k2" style="--cc:var(--c6)">K리그2</button></div>
  <div id="sr" style="margin-top:16px"></div>`;
  const draw = () => {
    $$("#sr-lg .chip", view).forEach(c => c.classList.toggle("on", c.dataset.v === S.lg));
    playerRank($("#sr", view), LG[S.lg], S);
  };
  $$("#sr-lg .chip", view).forEach(c => c.onclick = () => { S.lg = c.dataset.v; draw(); });
  draw();
};

SCOUT.filter = view => {
  view.innerHTML = pageHead(view, "scout", "스카우팅", "데이터 필터링", "기본 조건에 세부 지표 백분위 조건을 겹쳐 후보군을 좁힙니다. K리그1 세부 지표 기준입니다.") + scoutTabs("filter") + `<div id="sf" style="margin-top:24px"></div>`;
  playerFilter($("#sf", view), LG.k1, FST.scout, true);
};

const SIM = { id: null, sel: null, mode: "transfer", w: { att: 1, pas: 1, def: 1, phy: 1, off: 1 }, maxPv: 0, maxAge: 0 };
SCOUT.compare = (view, id) => {
  if (id && P[id] && P[id].m) { if (SIM.id !== id) SIM.sel = null; SIM.id = id; }
  if (!SIM.id) SIM.id = ACTIVE.slice().sort((a, b) => b.pv - a.pv)[0].id;
  const A = P[SIM.id];
  const opts = sel => ACTIVE.slice().sort((a, b) => a.team.localeCompare(b.team) || b.pv - a.pv)
    .map(p => `<option value="${p.id}" ${p.id === sel ? "selected" : ""}>${esc(T[p.team].short)} · ${esc(p.ko)} (${p.role})</option>`).join("");
  view.innerHTML = pageHead(view, "scout", "스카우팅", "특정선수 기반 비교", "기준 선수와 1:1로 비교하고, 닮은 선수를 유사도 순으로 찾아 대체 자원을 고릅니다.") + scoutTabs("compare") + `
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
        <button class="chip" data-v="transfer" style="--cc:var(--c8)">이적 대체 · 같은 포지션 · 다른 팀</button>
        <button class="chip" data-v="style" style="--cc:var(--c5)">스타일만 · 수준 제외</button>
        <button class="chip" data-v="level" style="--cc:var(--c2)">스타일과 수준 · 포지션 무관</button>
      </div>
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
  $("#s-pv", view).oninput = e => { SIM.maxPv = +e.target.value; draw(); };
  $("#s-age", view).oninput = e => { SIM.maxAge = +e.target.value; draw(); };
  $$("#s-w input", view).forEach(r => r.oninput = () => { SIM.w[r.dataset.k] = +r.value; $(`#wv-${r.dataset.k}`, view).textContent = r.value; draw(); });

  function draw() {
    $$("#s-mode .chip", view).forEach(c => c.classList.toggle("on", c.dataset.v === SIM.mode));
    const res = similarPlayers(A, { w: SIM.w, level: SIM.mode !== "style", sameRole: SIM.mode === "transfer",
      otherTeam: SIM.mode === "transfer", maxPv: SIM.maxPv || 0, maxAge: SIM.maxAge || 0 }).slice(0, 15);
    $("#s-cnt", view).textContent = `상위 ${res.length}명 · 유사도 0~100`;
    if (!SIM.sel || SIM.sel === A.id) SIM.sel = res[0] && res[0].p.id;
    $("#s-list", view).innerHTML = res.length ? res.map((r, i) => `<div class="qrow sim-pick" data-id="${r.p.id}" style="cursor:pointer;grid-template-columns:auto minmax(0,1fr) minmax(80px,200px) auto auto;${r.p.id === SIM.sel ? "background:#262626" : ""}">
        <span class="thumb" style="--tc:${RB[i % RB.length]}">${i + 1}</span>
        ${pname(r.p, `${T[r.p.team].short} · ${r.p.roleKo} · ${fmt.n(r.p.age, 0)}세 · PV ${fmt.won(r.p.pv)} · 연봉 ${fmt.won(r.p.wage)}`)}
        ${bar(r.s, 100, RB[i % RB.length])}<span class="sim-score" style="color:${RB[i % RB.length]}">${fmt.n(r.s, 0)}</span>
        <a class="btn sm" href="${pHref(r.p)}">프로필</a></div>`).join("")
      : `<div class="empty">조건을 만족하는 후보가 없습니다.</div>`;
    $$("#s-list .sim-pick", view).forEach(el => el.addEventListener("click", e => { if (e.target.closest("a")) return; SIM.sel = el.dataset.id; draw(); }));
    compare();
  }
  function compare() {
    const B = P[SIM.sel];
    $("#c-b", view).innerHTML = opts(SIM.sel);
    if (!B) return;
    const ca = tc(A.team), cb = tc(B.team) === ca ? "var(--c6)" : tc(B.team);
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
routes.value = view => {
  const pr = D.params;
  const ober = ALL.find(p => p.en === "Oberdan");
  const top = ACTIVE.slice().sort((a, b) => b.pv - a.pv);
  const byTeam = TEAMS.slice().sort((a, b) => b.squadPv - a.squadPv);
  const u23 = ACTIVE.filter(p => p.age < 23.5).sort((a, b) => b.pv - a.pv);
  const eff = ACTIVE.filter(p => p.wage && p.min >= 900).sort((a, b) => b.pv / b.wage - a.pv / a.wage);
  view.innerHTML = pageHead(view, "value", "선수가치", "PV · 원화로 매긴 선수가치", "남은 계약 동안 벌어 줄 승점의 현재가치와 시장에서 팔 수 있는 값을 섞어 계산합니다. K리그1 기준입니다.") + `
  <section class="grid g-stats">
    ${stat({ c: C.c9, icon: "won", label: `최고 PV ${dot(true)}`, fig: fmt.pv(top[0].pv), unit: "억원", sub: `${esc(top[0].ko)} · ${esc(T[top[0].team].short)}`, href: pHref(top[0]) })}
    ${stat({ c: C.c8, icon: "shield", label: `스쿼드 PV 1위 ${dot(true)}`, fig: fmt.n(byTeam[0].squadPv, 0), unit: "억원", sub: esc(byTeam[0].ko), href: tHref(byTeam[0]) })}
    ${stat({ c: C.c2, icon: "spark", label: `23세 이하 1위 ${dot(true)}`, fig: fmt.pv(u23[0].pv), unit: "억원", sub: `${esc(u23[0].ko)} · ${fmt.n(u23[0].age, 1)}세`, href: pHref(u23[0]) })}
    ${stat({ c: C.c5, icon: "bars", label: `연봉 대비 가치 1위 ${dot(true)}`, fig: fmt.n(eff[0].pv / eff[0].wage, 1), unit: "배", sub: `${esc(eff[0].ko)} · PV ${fmt.won(eff[0].pv)}`, href: pHref(eff[0]) })}
  </section>
  <section class="grid g-main">
    <div class="card"><div class="card-h"><h2>PV 순위</h2><a class="more" href="#/scout/rank">다른 지표로 보기</a></div>
      <div class="tbl-wrap"><table class="tbl"><thead><tr><th>#</th><th>선수</th><th>팀</th><th class="r">나이</th><th class="r">계약</th><th style="width:28%">PV</th><th class="r">억원</th><th class="r">범위</th></tr></thead><tbody>
      ${top.slice(0, 25).map((p, i) => `<tr class="link" data-href="${pHref(p)}"><td class="rank-n">${i + 1}</td><td>${pname(p, p.roleKo)}</td><td>${teamTag(p.team)}</td>
        <td class="r num">${fmt.n(p.age, 1)}</td><td class="r num">${p.contract}</td><td>${bar(p.pv, top[0].pv, i < 9 ? RB[i] : "rgba(255,255,255,.3)")}</td>
        <td class="r num" style="color:var(--t1)">${fmt.pv(p.pv)}</td><td class="r num t3">${fmt.pv(p.pvLo)}~${fmt.pv(p.pvHi)}</td></tr>`).join("")}</tbody></table></div></div>
    <div class="card"><div class="card-h"><h2>구단별 스쿼드 PV</h2></div>
      ${byTeam.map(t => `<a class="act" href="${tHref(t)}" style="grid-template-columns:10px 72px minmax(0,1fr) 64px"><span class="sw" style="--c:${t.color}"></span><span>${esc(t.short)}</span>${bar(t.squadPv, byTeam[0].squadPv, t.color)}<span class="v" style="text-align:right">${fmt.n(t.squadPv, 0)}</span></a>`).join("")}
    </div>
  </section>
  <section class="card"><div class="card-h"><h2>나이와 PV</h2><span class="meta">600분 이상 · 점 색 = 소속 팀</span></div>
    ${scatter({ pts: ACTIVE.filter(p => p.min >= 600).map(p => ({ x: p.age, y: p.pv, c: tc(p.team), r: 4, label: p.pv > top[12].pv ? p.ko : "", href: pHref(p) })), xl: "나이", yl: "PV(억원)", w: 1000, hgt: 360, xf: v => fmt.n(v, 0), yf: v => fmt.n(v, 0) })}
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
기여승점 = (평점 − ${pr.qRepl}) × (출전시간 ÷ 3,420분) × 포지션 가중 × ${pr.k}
교환가치 = 연간 기여액 × 시장 배수(나이) × 계약 계수 × 해외 이적 프리미엄 × 공격 포인트 프리미엄
성장 옵션 = 교환가치 × 0.07 × (24 − 나이) × min(1, 출전 비중 + 0.3)   (23세 이하)</div>
    </div>
    <div class="card">
      <div class="card-h"><h2>핵심 파라미터</h2></div>
      <dl class="kv">
        <dt>승점 1점의 시장가</dt><dd class="num">${pr.price}억원</dd>
        <dt>근거</dt><dd>2025 K리그1 연봉 총액 ${fmt.n(pr.leaguePay, 1)}억원 ÷ (2026 승점 합계 − 대체 수준 ${pr.replPts}점 × 11팀)</dd>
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
      <p><b>평점은 FotMob 공개 평점이 있으면 60%, 출전·공격 생산·팀 성적으로 만든 모델 평점을 40% 섞습니다.</b> 공개 평점이 없는 선수는 모델 평점만 써서 불확실성 범위를 넓게 잡습니다.</p>
      <p>병역 미필 리스크, 국가대표 경력, 유니폼 판매 같은 상업 가치는 공개 자료가 부족해 반영하지 않았습니다. 해외 이적 가능성이 높은 24세 이하 국내 선수에게만 1.15배 프리미엄을 줍니다.</p>
      <p>김천상무 선수는 원소속 구단의 권리를 기준으로 계산합니다. 임대 선수의 PV도 원소속 구단 자산 기준입니다.</p>
    </div>
  </section>`;
  linkRows(view);
  hookChart(view);
};

routes.sources = view => {
  const src = [
    ["K리그1 최종 순위·득점/도움 순위·감독·경기장·관중", "위키백과 2026 K League 1", "https://en.wikipedia.org/wiki/2026_K_League_1"],
    ["선수 명단·생년월일·출전·득점(서울·울산·전북·강원·포항)", "위키백과 구단별 2026 시즌 문서", "https://en.wikipedia.org/wiki/2026_FC_Seoul_season"],
    ["선수 명단(대전·인천·제주·안양·김천·부천·광주)", "위키백과 구단 문서", "https://en.wikipedia.org/wiki/Daejeon_Hana_Citizen_FC"],
    ["시즌 세부 기록(평점·xG·xA·출전시간·수비·골키퍼 지표)", "FotMob 구단 통계(구단별 상위 3명 공개분)", "https://www.fotmob.com/teams/92630/stats/fc-seoul"],
    ["팀 xG·점유율", "FotMob K리그1 2026 팀 통계", "https://www.fotmob.com/leagues/9080/stats/season/30957/teams/expected_goals_team/team/245905/gwangju-teams"],
    ["2025 구단 연봉 총액·1인 평균", "한국프로축구연맹 공개, 경인일보·트위그 보도", "https://www.kyeongin.com/article/1757538"],
    ["K리그2 최종 순위", "futbol24", "https://www.futbol24.com/national/South-Korea/K-League-2/2026"],
    ["K리그2 승격·플레이오프", "톱스타뉴스·데일리안 보도", "https://www.topstarnews.net/news/articleView.html?idxno=16288930"],
    ["K3·K4 순위", "futbol24", "https://www.futbol24.com/national/South-Korea/K3-League/2026"],
    ["오베르단 이적료 21억원", "위키백과 2026 전북현대 시즌 문서", "https://en.wikipedia.org/wiki/2026_Jeonbuk_Hyundai_Motors_season"],
  ];
  view.innerHTML = pageHead(view, "sources", "기준", "데이터 출처", "공개 기록과 모델 추정의 구분") + `
  <section class="grid g-main">
    <div class="card"><div class="card-h"><h2>출처</h2><span class="meta">${esc(D.built)} 수집</span></div>
      <table class="tbl"><thead><tr><th>항목</th><th>출처</th></tr></thead><tbody>
      ${src.map(([a, b, u]) => `<tr><td style="white-space:normal">${esc(a)}</td><td style="white-space:normal"><a href="${u}" target="_blank" rel="noopener" style="color:var(--c3)">${esc(b)}</a></td></tr>`).join("")}
      </tbody></table></div>
    <div class="card"><div class="card-h"><h2>표기 규칙</h2></div>
      <div class="prose">
        <p>${dot(false)} 채운 점은 위 출처의 공개 기록을 그대로 쓴 값입니다.</p>
        <p>${dot(true)} 빈 점은 모델 추정값입니다. 공개되지 않은 출전시간, 세부 이벤트 지표, 트래킹형 피지컬·오프더볼 지표, 계약 만료, 개인 연봉, 구단 운영비가 여기에 해당합니다.</p>
        <p>공개 자료는 사실 정보(순위·득점·출전 등)만 옮겼고, 출처 사이트의 문장이나 자체 평가 수치(예: 이적시장 평가액)는 가져오지 않았습니다.</p>
        <p>FotMob 기록은 구단별 수집 시점이 9월 중순~12월 초로 달라 최종 기록과 차이가 날 수 있습니다. 득점·도움은 리그 최종 득점 순위가 있으면 그 값을 우선했습니다.</p>
      </div></div>
  </section>`;
};

routes.insight = view => {
  view.innerHTML = pageHead(view, "insight", "분석", "인사이트") + `
  <section class="card soon">
    <div><span class="pill wip">준비중</span><h2>데이터로 읽는 K리그 이야기</h2>
    <p class="t2">이적시장 분석, 구단별 전술 변화, 유망주 리포트를 이 자리에 모을 예정입니다.</p></div>
  </section>`;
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
      ...[...ALL, ...K2P].filter(p => p.ko.includes(s) || p.en.toLowerCase().includes(s)).slice(0, 12).map(p => ({ h: pHref(p), l: p.ko, sub: `${T[p.team].short} · ${p.roleKo}` })),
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

$("#menu").addEventListener("click", () => $("#side").classList.toggle("open"));
window.addEventListener("hashchange", route);
icons();
searchInit();
route();
})();
