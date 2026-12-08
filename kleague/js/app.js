/* FCY K리그 데이터랩: 해시 라우터 + 화면 렌더링 (빌드 없음) */
(() => {
"use strict";
const D = window.KL;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

// ------------------------------------------------------------ icons (lucide, 1.5 stroke)
const IC = {
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  git: '<circle cx="6" cy="6" r="3"/><circle cx="18" cy="18" r="3"/><path d="M6 9v3a6 6 0 0 0 6 6h3"/><circle cx="18" cy="6" r="3"/><path d="M18 9v6"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
  layers: '<path d="m12 2 10 5-10 5L2 7z"/><path d="m2 17 10 5 10-5"/><path d="m2 12 10 5 10-5"/>',
  bars: '<path d="M3 3v18h18"/><path d="M8 17V9"/><path d="M13 17V5"/><path d="M18 17v-6"/>',
  stack: '<rect x="3" y="4" width="18" height="4" rx="1"/><rect x="3" y="10" width="18" height="4" rx="1"/><rect x="3" y="16" width="18" height="4" rx="1"/>',
  won: '<path d="M4 6l3 12 3-9 2 0 3 9 3-12"/><path d="M3 10h18"/><path d="M3 14h18"/>',
  book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  arrow: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
};
function icons(root = document) {
  $$("i[data-i]", root).forEach(el => {
    if (el.firstChild) return;
    el.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${IC[el.dataset.i] || ""}</svg>`;
  });
}

// ------------------------------------------------------------ data prep
const TEAMS = D.teams.sort((a, b) => a.rank - b.rank);
const T = Object.fromEntries(TEAMS.map(t => [t.id, t]));
const ALL = D.players;
const P = Object.fromEntries(ALL.map(p => [p.id, p]));
const ACTIVE = ALL.filter(p => !p.left);
const MET = Object.fromEntries(D.metrics.map(([k, l, u, g]) => [k, { k, l, u, g }]));
const GKMET = Object.fromEntries(D.gkMetrics.map(([k, l, u, g]) => [k, { k, l, u, g }]));
const GROUPS = { att: ["공격", "var(--lime)"], pas: ["패스", "var(--cyan)"], def: ["수비", "var(--amber)"],
  phy: ["피지컬 · 트래킹", "var(--pink)"], off: ["오프더볼", "var(--violet)"], gk: ["골키핑", "var(--cyan)"] };
const ROLES = [["GK", "GK"], ["CB", "CB"], ["FB", "풀백"], ["DM", "DM"], ["CM", "CM"], ["AM", "AM"], ["W", "윙어"], ["ST", "ST"]];
const NEON = ["#c6ff3d", "#3de8ff", "#ff4fd8", "#ffb02e", "#a98bff", "#ff5d73"];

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
};
const tc = id => (T[id] && T[id].color) || "#85858b";
const isEst = (p, key) => p.est.includes(key);
const dot = est => `<span class="dot ${est ? "est" : "pub"}" title="${est ? "모델 추정" : "공개 기록"}"></span>`;
const teamTag = id => `<span class="team-tag" style="--tc:${tc(id)}">${esc(T[id] ? T[id].short : id)}</span>`;

// 백분위: 같은 포지션 그룹(DF/MF/FW, GK) + 600분 이상
const POOL = {};
ACTIVE.forEach(p => { if (p.min >= 600) (POOL[p.group] = POOL[p.group] || []).push(p); });
const pctCache = {};
function pct(p, k) {
  const key = p.group + k;
  if (!pctCache[key]) pctCache[key] = (POOL[p.group] || []).map(x => x.m[k]).filter(v => v != null).sort((a, b) => a - b);
  const arr = pctCache[key];
  const v = p.m[k];
  if (v == null || !arr.length) return null;
  let lo = 0; while (lo < arr.length && arr[lo] < v) lo++;
  let hi = lo; while (hi < arr.length && arr[hi] === v) hi++;
  return Math.round(((lo + hi) / 2) / arr.length * 100);
}
const per90 = (p, v) => v / Math.max(p.min, 1) * 90;

// ------------------------------------------------------------ router
const routes = {};
let current = "";
function go(h) { location.hash = h; }
function route() {
  const h = location.hash.replace(/^#\/?/, "");
  const [name, arg] = h.split("/");
  const r = routes[name || "home"] || routes.home;
  current = name || "home";
  $$("#nav a").forEach(a => a.classList.toggle("on", a.dataset.r === (name === "player" ? "players" : name === "team" ? "teams" : current)));
  $("#side").classList.remove("open");
  const view = $("#view");
  view.innerHTML = "";
  view.classList.remove("enter"); void view.offsetWidth; view.classList.add("enter");
  r(view, arg ? decodeURIComponent(arg) : null);
  icons(view);
  window.scrollTo(0, 0);
}
function setTitle(t, meta) {
  $("#page-title").textContent = t;
  $("#page-meta").textContent = meta || "2026 시즌 · 12월 7일 기준";
  document.title = `${t} · FCY K리그 데이터랩`;
}

// ------------------------------------------------------------ small components
function minipitch(role, color) {
  const pos = { GK: [50, 92], CB: [50, 76], FB: [18, 68], DM: [50, 60], CM: [50, 50], AM: [50, 36], W: [82, 30], ST: [50, 18] }[role];
  return `<svg class="minipitch" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
    <rect x="2" y="2" width="96" height="96" rx="2"/><line x1="2" y1="50" x2="98" y2="50"/><circle class="l" cx="50" cy="50" r="12"/>
    <rect x="28" y="2" width="44" height="14"/><rect x="28" y="84" width="44" height="14"/>
    <circle cx="${pos[0]}" cy="${pos[1]}" r="6" fill="${color}" stroke="none"/></svg>`;
}
function bar(v, max, c) {
  const w = Math.max(0, Math.min(100, v / max * 100));
  return `<div class="bar" style="--c:${c || "var(--lime)"}"><span style="width:${w}%"></span></div>`;
}
function pname(p, sub) {
  return `<div class="pname"><b>${esc(p.ko)}</b><small>${esc(sub ?? p.en)}</small></div>`;
}

// ------------------------------------------------------------ charts (SVG)
function scatter({ pts, w = 720, hgt = 340, xl, yl, xf = v => v, yf = v => v, fitLine = false }) {
  const pad = { l: 48, r: 20, t: 16, b: 40 };
  const xs = pts.map(p => p.x), ys = pts.map(p => p.y);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const xr = (x1 - x0) || 1, yr = (y1 - y0) || 1;
  const X = v => pad.l + (v - (x0 - xr * .08)) / (xr * 1.16) * (w - pad.l - pad.r);
  const Y = v => hgt - pad.b - (v - (y0 - yr * .1)) / (yr * 1.2) * (hgt - pad.t - pad.b);
  let g = "";
  for (let i = 0; i <= 4; i++) {
    const yv = (y0 - yr * .1) + yr * 1.2 * i / 4, xv = (x0 - xr * .08) + xr * 1.16 * i / 4;
    g += `<line class="grid-l" x1="${pad.l}" x2="${w - pad.r}" y1="${Y(yv)}" y2="${Y(yv)}"/>`;
    g += `<text x="${pad.l - 8}" y="${Y(yv) + 4}" text-anchor="end">${yf(yv)}</text>`;
    g += `<text x="${X(xv)}" y="${hgt - pad.b + 18}" text-anchor="middle">${xf(xv)}</text>`;
  }
  if (fitLine) {
    const n = pts.length, mx = xs.reduce((a, b) => a + b) / n, my = ys.reduce((a, b) => a + b) / n;
    const b = pts.reduce((s, p) => s + (p.x - mx) * (p.y - my), 0) / pts.reduce((s, p) => s + (p.x - mx) ** 2, 0);
    const a = my - b * mx;
    g += `<line x1="${X(x0)}" y1="${Y(a + b * x0)}" x2="${X(x1)}" y2="${Y(a + b * x1)}" stroke="rgba(237,237,237,.25)" stroke-dasharray="4 4"/>`;
  }
  g += `<text x="${w - pad.r}" y="${hgt - 6}" text-anchor="end">${esc(xl)}</text><text x="${pad.l}" y="${pad.t - 4 + 8}" text-anchor="start" transform="translate(-36 0)">${""}</text>`;
  const dots = pts.map(p => `<g class="pt" data-href="${p.href || ""}" style="cursor:${p.href ? "pointer" : "default"}">
      <circle cx="${X(p.x)}" cy="${Y(p.y)}" r="${p.r || 6}" fill="${p.c}" fill-opacity=".9"/>
      <text class="lbl" x="${X(p.x) + 10}" y="${Y(p.y) + 4}">${esc(p.label || "")}</text></g>`).join("");
  return `<svg class="chart" viewBox="0 0 ${w} ${hgt}" width="100%" role="img" aria-label="${esc(yl)} 대비 ${esc(xl)}">
    ${g}<text x="${pad.l}" y="12">${esc(yl)}</text>${dots}</svg>`;
}
function hookChart(root) {
  $$(".pt", root).forEach(g => g.addEventListener("click", () => g.dataset.href && go(g.dataset.href)));
}

// ------------------------------------------------------------ HOME
routes.home = view => {
  setTitle("대시보드");
  const champ = TEAMS[0];
  const top = ACTIVE.slice().sort((a, b) => b.pv - a.pv);
  const scorer = ACTIVE.slice().sort((a, b) => b.g - a.g)[0];
  const totalPv = ACTIVE.reduce((s, p) => s + p.pv, 0);
  const u23 = ACTIVE.filter(p => p.age < 23.5).sort((a, b) => b.pv - a.pv);

  view.innerHTML = `
  <section class="grid g-stats">
    <div class="card stat"><div class="lbl">우승</div><div class="fig">${esc(champ.ko)}</div><div class="sub">승점 ${champ.pts} · 2위 대전과 ${champ.pts - TEAMS[1].pts}점 차 · 10년 만의 우승</div></div>
    <div class="card stat"><div class="lbl">득점왕 ${dot(false)}</div><div class="fig">${scorer.g}<small>골</small></div><div class="sub">${esc(scorer.ko)} · ${esc(T[scorer.team].short)} · 도움왕 이동경 13도움</div></div>
    <div class="card stat"><div class="lbl">리그 등록 선수 PV 합계 ${dot(true)}</div><div class="fig">${fmt.n(totalPv, 0)}<small>억원</small></div><div class="sub">분석 대상 ${ACTIVE.length}명 · 1인 평균 ${fmt.n(totalPv / ACTIVE.length, 1)}억원</div></div>
    <div class="card stat"><div class="lbl">승점 1점의 시장가 ${dot(true)}</div><div class="fig">${fmt.n(D.params.price, 2)}<small>억원</small></div><div class="sub">2025 연봉 총액 1,368억원 ÷ 대체 수준 초과 승점</div></div>
  </section>

  <section class="g-main grid">
    <div class="frame">
      <div class="card">
        <div class="card-h"><h2 id="mc-title">연봉과 승점</h2><span class="meta" id="mc-meta">원 크기 = 등록 선수 PV 합계</span></div>
        <div id="mc"></div>
      </div>
      <div class="steps" id="mc-steps">
        <button class="on" data-s="0"><span class="sn">1</span>연봉 대비 승점</button>
        <button data-s="1"><span class="sn">2</span>xG 대비 득점</button>
        <button data-s="2"><span class="sn">3</span>점유율 대비 실점</button>
      </div>
    </div>
    <div class="card">
      <div class="card-h"><h2>PV 상위 10명</h2><a class="meta" href="#/rankings">순위 전체 보기</a></div>
      <div class="pct-list">
        ${top.slice(0, 10).map((p, i) => `
          <a class="pv-row" href="#/player/${p.id}" style="display:grid;grid-template-columns:20px minmax(0,1fr) 90px 64px;gap:10px;align-items:center;font-size:13px">
            <span class="rank-n">${i + 1}</span>
            <span style="display:flex;gap:8px;align-items:baseline;min-width:0"><b style="font-weight:500">${esc(p.ko)}</b>${teamTag(p.team)}</span>
            ${bar(p.pv, top[0].pv, i === 0 ? "var(--lime)" : "rgba(237,237,237,.35)")}
            <span class="num" style="text-align:right">${fmt.won(p.pv)}</span>
          </a>`).join("")}
      </div>
    </div>
  </section>

  <section class="grid g-main">
    <div class="card">
      <div class="card-h"><h2>최종 순위</h2><span class="meta">38라운드 · 파이널 A/B 분리 후</span></div>
      <div class="tbl-wrap">${leagueTable(TEAMS, true)}</div>
    </div>
    <div class="card">
      <div class="card-h"><h2>23세 이하 PV 상위</h2><span class="meta">유망주 옵션 가치 포함</span></div>
      <table class="tbl"><tbody>
      ${u23.slice(0, 8).map(p => `<tr class="link" data-href="#/player/${p.id}">
        <td>${pname(p, `${T[p.team].short} · ${p.roleKo} · ${fmt.n(p.age, 1)}세`)}</td>
        <td class="r num">${fmt.won(p.pv)}</td></tr>`).join("")}
      </tbody></table>
    </div>
  </section>`;

  const charts = [
    () => {
      const ts = TEAMS.filter(t => t.pay);
      return { t: "연봉과 승점", m: "원 크기 = 등록 선수 PV 합계 · 김천 제외(군 소속)", svg: scatter({
        pts: ts.map(t => ({ x: t.pay, y: t.pts, c: t.color, label: t.short, r: 4 + Math.sqrt(t.squadPv) / 3, href: `#/team/${t.id}` })),
        xl: "연봉 총액(억원, 2025 공개·추정)", yl: "2026 승점", fitLine: true, xf: v => fmt.n(v, 0), yf: v => fmt.n(v, 0) }) };
    },
    () => ({ t: "xG와 실제 득점", m: "점선 위쪽 = 기대보다 많이 넣은 팀", svg: scatter({
      pts: TEAMS.map(t => ({ x: t.xg, y: t.gf, c: t.color, label: t.short, r: 7, href: `#/team/${t.id}` })),
      xl: "xG(FotMob)", yl: "득점", fitLine: true, xf: v => fmt.n(v, 0), yf: v => fmt.n(v, 0) }) }),
    () => ({ t: "점유율과 실점", m: "아래쪽일수록 수비가 단단함", svg: scatter({
      pts: TEAMS.map(t => ({ x: t.poss, y: t.ga, c: t.color, label: t.short, r: 7, href: `#/team/${t.id}` })),
      xl: "평균 점유율(%)", yl: "실점", fitLine: true, xf: v => fmt.n(v, 0), yf: v => fmt.n(v, 0) }) }),
  ];
  const draw = i => {
    const c = charts[i]();
    $("#mc-title").textContent = c.t; $("#mc-meta").textContent = c.m;
    $("#mc").innerHTML = c.svg; hookChart($("#mc"));
    $$("#mc-steps button").forEach(b => b.classList.toggle("on", +b.dataset.s === i));
  };
  $$("#mc-steps button").forEach(b => b.addEventListener("click", () => draw(+b.dataset.s)));
  draw(0);
  linkRows(view);
};

function leagueTable(list, compact) {
  return `<table class="tbl"><thead><tr><th>#</th><th>팀</th><th class="r">경기</th><th class="r">승</th><th class="r">무</th><th class="r">패</th><th class="r">득</th><th class="r">실</th><th class="r">득실</th><th class="r">승점</th>${compact ? "" : `<th class="r">xG</th>`}</tr></thead><tbody>
  ${list.map(t => `<tr class="${t.league === "K1" ? "link" : ""}" ${t.league === "K1" ? `data-href="#/team/${t.id}"` : ""}>
    <td class="rank-n">${t.rank}</td>
    <td>${t.league === "K1" ? teamTag(t.id) : `<span class="team-tag" style="--tc:var(--t3)">${esc(t.ko)}</span>`} ${t.note ? `<span class="meta">${esc(t.note)}</span>` : ""}</td>
    <td class="r num">${t.p}</td><td class="r num">${t.w}</td><td class="r num">${t.d}</td><td class="r num">${t.l}</td>
    <td class="r num">${t.gf}</td><td class="r num">${t.ga}</td><td class="r num">${t.gf - t.ga > 0 ? "+" : ""}${t.gf - t.ga}</td>
    <td class="r num" style="color:var(--t1);font-weight:500">${t.pts}</td>${compact ? "" : `<td class="r num">${t.xg ?? "–"}</td>`}</tr>`).join("")}
  </tbody></table>`;
}
function linkRows(root) {
  $$("tr[data-href]", root).forEach(tr => tr.addEventListener("click", () => go(tr.dataset.href)));
}

// ------------------------------------------------------------ PLAYERS (필터)
const F = { teams: new Set(), roles: new Set(), age: [16, 40], min: 0, pv: [0, 999], nat: "all", mf: [], sort: "pv", dir: -1, q: "" };
const METRIC_OPTS = D.metrics.map(([k, l, u]) => `<option value="${k}">${l} (${u})</option>`).join("");

routes.players = view => {
  setTitle("선수", "K리그1 2026 · 기초 정보부터 트래킹형 지표까지 필터");
  view.innerHTML = `
  <div class="filters">
    <aside class="card fpanel" id="fp">
      <div class="fsec"><h3>팀</h3><div class="chips" id="f-team">${TEAMS.map(t => `<button class="chip" data-v="${t.id}">${esc(t.short)}</button>`).join("")}</div></div>
      <div class="fsec"><h3>포지션</h3><div class="chips" id="f-role">${ROLES.map(([k, l]) => `<button class="chip" data-v="${k}">${l}</button>`).join("")}</div></div>
      <div class="fsec"><h3>국적</h3><div class="chips" id="f-nat">
        <button class="chip on" data-v="all">전체</button><button class="chip" data-v="KOR">국내</button><button class="chip" data-v="FOR">외국인</button></div></div>
      <div class="fsec"><h3>나이</h3><div class="rng">
        <input class="inp num" type="number" id="f-a0" value="${F.age[0]}" min="15" max="45" aria-label="최소 나이">
        <input class="inp num" type="number" id="f-a1" value="${F.age[1]}" min="15" max="45" aria-label="최대 나이"></div></div>
      <div class="fsec"><h3>최소 출전시간 <span class="count" id="f-minv">${F.min}분</span></h3>
        <input type="range" id="f-min" min="0" max="3000" step="100" value="${F.min}"></div>
      <div class="fsec"><h3>PV 범위(억원)</h3><div class="rng">
        <input class="inp num" type="number" id="f-p0" value="${F.pv[0]}" min="0" aria-label="최소 PV">
        <input class="inp num" type="number" id="f-p1" value="${F.pv[1]}" min="0" aria-label="최대 PV"></div></div>
      <div class="fsec"><h3>세부 지표 조건</h3>
        <p class="note">같은 포지션 그룹 안 백분위 하한. 피지컬·오프더볼 지표는 공개 트래킹 자료가 없어 모델 추정값입니다.</p>
        <div id="f-mf" class="fsec"></div>
        <button class="btn" id="f-add"><i data-i="plus"></i>조건 추가</button></div>
      <button class="btn" id="f-reset">초기화</button>
    </aside>
    <section class="card" style="min-width:0">
      <div class="card-h"><h2>선수 목록</h2><span class="count" id="f-count"></span>
        <input class="inp" id="f-q" placeholder="이름 검색" style="margin-left:auto;width:180px" value="${esc(F.q)}"></div>
      <div class="tbl-wrap" id="p-tbl"></div>
    </section>
  </div>`;

  const chipSet = (sel, set) => $$(sel + " .chip").forEach(c => {
    c.classList.toggle("on", set.has(c.dataset.v));
    c.onclick = () => { set.has(c.dataset.v) ? set.delete(c.dataset.v) : set.add(c.dataset.v); chipSet(sel, set); draw(); };
  });
  chipSet("#f-team", F.teams); chipSet("#f-role", F.roles);
  $$("#f-nat .chip").forEach(c => {
    c.classList.toggle("on", c.dataset.v === F.nat);
    c.onclick = () => { F.nat = c.dataset.v; $$("#f-nat .chip").forEach(x => x.classList.toggle("on", x === c)); draw(); };
  });
  const num = (id, fn) => $(id).addEventListener("input", e => { fn(+e.target.value); draw(); });
  num("#f-a0", v => F.age[0] = v); num("#f-a1", v => F.age[1] = v);
  num("#f-p0", v => F.pv[0] = v); num("#f-p1", v => F.pv[1] = v || 999);
  $("#f-min").addEventListener("input", e => { F.min = +e.target.value; $("#f-minv").textContent = `${F.min}분`; draw(); });
  $("#f-q").addEventListener("input", e => { F.q = e.target.value.trim(); draw(); });
  $("#f-add").onclick = () => { F.mf.push({ k: "xg90", p: 70 }); mfDraw(); draw(); };
  $("#f-reset").onclick = () => { Object.assign(F, { teams: new Set(), roles: new Set(), age: [16, 40], min: 0, pv: [0, 999], nat: "all", mf: [], q: "" }); route(); };

  function mfDraw() {
    $("#f-mf").innerHTML = F.mf.map((m, i) => `<div class="mf-row">
      <select data-i="${i}" class="mf-k">${METRIC_OPTS}</select>
      <input class="inp num mf-p" data-i="${i}" type="number" min="0" max="99" value="${m.p}" aria-label="백분위 하한">
      <button class="x-btn" data-i="${i}" aria-label="조건 삭제">×</button></div>`).join("");
    $$(".mf-k").forEach(s => { s.value = F.mf[s.dataset.i].k; s.onchange = () => { F.mf[s.dataset.i].k = s.value; draw(); }; });
    $$(".mf-p").forEach(s => s.oninput = () => { F.mf[s.dataset.i].p = +s.value; draw(); });
    $$("#f-mf .x-btn").forEach(b => b.onclick = () => { F.mf.splice(+b.dataset.i, 1); mfDraw(); draw(); });
  }
  mfDraw();

  function filtered() {
    return ACTIVE.filter(p =>
      (!F.teams.size || F.teams.has(p.team)) && (!F.roles.size || F.roles.has(p.role)) &&
      (F.nat === "all" || (F.nat === "KOR" ? p.nat === "KOR" : p.nat !== "KOR")) &&
      p.age >= F.age[0] && p.age <= F.age[1] + .99 && p.min >= F.min && p.pv >= F.pv[0] && p.pv <= F.pv[1] &&
      (!F.q || p.ko.includes(F.q) || p.en.toLowerCase().includes(F.q.toLowerCase())) &&
      F.mf.every(m => p.role !== "GK" && (pct(p, m.k) ?? -1) >= m.p));
  }
  function draw() {
    const list = filtered();
    const extra = F.mf.map(m => m.k).filter((k, i, a) => a.indexOf(k) === i);
    const cols = [
      ["ko", "선수", p => pname(p, `${p.en} · ${p.nat}`), false],
      ["team", "팀", p => teamTag(p.team), false],
      ["role", "포지션", p => esc(p.roleKo), false],
      ["age", "나이", p => `${fmt.n(p.age, 1)} ${isEst(p, "age") ? dot(true) : ""}`, true],
      ["min", "출전(분)", p => `${fmt.n(p.min)} ${dot(isEst(p, "min"))}`, true],
      ["g", "득점", p => p.g, true], ["a", "도움", p => p.a, true],
      ["q", "평점", p => `${fmt.n(p.q, 2)} ${dot(isEst(p, "rt"))}`, true],
      ...extra.map(k => [k, MET[k].l, p => `${fmt.m(k, p.m[k])} <span class="meta">${pct(p, k) ?? ""}</span>`, true]),
      ["pv", "PV", p => `<b style="font-weight:500;color:var(--t1)">${fmt.won(p.pv)}</b>`, true],
    ];
    const val = (p, k) => k in p ? p[k] : (p.m[k] ?? -1);
    list.sort((a, b) => {
      const x = val(a, F.sort), y = val(b, F.sort);
      return (typeof x === "string" ? x.localeCompare(y) : x - y) * F.dir;
    });
    $("#f-count").textContent = `${list.length}명`;
    $("#p-tbl").innerHTML = list.length ? `<table class="tbl"><thead><tr>${cols.map(([k, l, , r]) =>
      `<th class="sort ${r ? "r" : ""} ${F.sort === k ? "on" : ""}" data-k="${k}">${l}${F.sort === k ? (F.dir < 0 ? " ↓" : " ↑") : ""}</th>`).join("")}</tr></thead>
      <tbody>${list.map(p => `<tr class="link" data-href="#/player/${p.id}">${cols.map(([k, , f, r]) => `<td class="${r ? "r num" : ""}">${f(p)}</td>`).join("")}</tr>`).join("")}</tbody></table>`
      : `<div class="empty">조건에 맞는 선수가 없습니다. 조건을 하나씩 풀어 보세요.</div>`;
    $$("#p-tbl th.sort").forEach(th => th.onclick = () => {
      if (F.sort === th.dataset.k) F.dir *= -1; else { F.sort = th.dataset.k; F.dir = -1; }
      draw();
    });
    linkRows($("#p-tbl"));
  }
  draw();
};

// ------------------------------------------------------------ PLAYER DETAIL
routes.player = (view, id) => {
  const p = P[id];
  if (!p) { view.innerHTML = `<div class="empty">선수를 찾을 수 없습니다.</div>`; return; }
  const t = T[p.team];
  setTitle(p.ko, `${t.ko} · ${p.roleKo}`);
  const b = p.pvb;
  const gk = p.role === "GK";
  const metrics = gk ? D.gkMetrics : D.metrics;
  const groups = {};
  metrics.forEach(([k, l, u, g]) => (groups[g] = groups[g] || []).push([k, l, u]));
  const sims = similarPlayers(p, { w: { att: 1, pas: 1, def: 1, phy: 1, off: 1 }, level: true }).slice(0, 5);
  const wfMax = Math.max(b.uv, b.ev, b.op, 1);

  view.innerHTML = `
  <section class="hero">
    <div class="card">
      <div class="ph">
        ${minipitch(p.role, t.color)}
        <div>
          <p class="meta">${teamTag(p.team)} · 등번호 ${esc(p.no || "–")} · ${esc(p.roleKo)}</p>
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
    <div class="card pv-card">
      <div class="card-h" style="margin-bottom:0"><h2>PV · 선수가치</h2><a class="meta" href="#/pv">산정 기준</a></div>
      <div class="pv-fig">${fmt.pv(p.pv)}<small>억원</small></div>
      <p class="meta mono">추정 범위 ${fmt.pv(p.pvLo)} ~ ${fmt.pv(p.pvHi)}억원 · 불확실성 ±${Math.round(b.unc * 100)}%</p>
      <div class="wf">
        <div class="wf-row"><span class="t2">사용가치 (DCF)</span>${bar(b.uv, wfMax, "var(--cyan)")}<span class="v">${fmt.n(b.uv, 1)}</span></div>
        <div class="wf-row"><span class="t2">교환가치 (거래 배수)</span>${bar(b.ev, wfMax, "var(--pink)")}<span class="v">${fmt.n(b.ev, 1)}</span></div>
        <div class="wf-row"><span class="t2">성장 옵션</span>${bar(b.op, wfMax, "var(--amber)")}<span class="v">${fmt.n(b.op, 1)}</span></div>
      </div>
      <p class="note" style="margin-top:14px">PV = 사용가치 × 0.5 + 교환가치 × 0.5 + 성장 옵션.
        대체 수준 대비 기여 승점 ${fmt.n(b.par, 2)}점 × 승점 시장가 ${D.params.price}억원 = 연간 기여 ${fmt.n(b.annual, 1)}억원,
        잔여 계약 ${b.years}년, 계약 계수 ${b.cf}, 시장 배수 ${fmt.n(b.mult, 2)}${b.export > 1 ? ", 해외 이적 프리미엄 1.15" : ""}${b.gaPrem > 1 ? `, 공격 포인트 프리미엄 ${fmt.n(b.gaPrem, 2)}` : ""}.</p>
    </div>
  </section>

  <section class="grid g-main">
    <div class="card">
      <div class="card-h"><h2>세부 지표 백분위</h2><span class="meta">${gk ? "골키퍼" : { DF: "수비수", MF: "미드필더", FW: "공격수" }[p.group]} 600분 이상 ${(POOL[p.group] || []).length}명 대비</span></div>
      ${Object.entries(groups).map(([g, rows]) => `
        <h3 class="group-h" style="--c:${GROUPS[g][1]}">${GROUPS[g][0]}</h3>
        <div class="pct-list">${rows.map(([k, l, u]) => {
          const pc = pct(p, k); const est = !p.mReal.includes(k);
          return `<div class="pct-row"><span class="lab">${dot(est)}${esc(l)}</span>${bar(pc ?? 0, 100, GROUPS[g][1])}
            <span class="v">${fmt.m(k, p.m[k])}</span><span class="p">${pc ?? "–"}</span></div>`; }).join("")}</div>`).join("")}
      <p class="note" style="margin-top:16px">채운 점은 FotMob 공개 기록을 그대로 쓴 값, 빈 점은 역할·평점·출전 기록으로 만든 모델 추정값입니다. 피지컬·오프더볼 지표는 K리그 트래킹 원자료가 공개되지 않아 모두 추정값입니다.</p>
    </div>
    <div class="card">
      <div class="card-h"><h2>유사 선수</h2><a class="meta" href="#/similar/${p.id}">조건 바꿔 찾기</a></div>
      ${sims.map(s => `<a class="sim-item compact" href="#/player/${s.p.id}">
        ${minipitch(s.p.role, tc(s.p.team)).replace('class="minipitch"', 'class="minipitch" style="width:28px;height:40px"')}
        ${pname(s.p, `${T[s.p.team].short} · ${s.p.roleKo} · ${fmt.n(s.p.age, 0)}세 · ${fmt.won(s.p.pv)}`)}
        <span class="sim-score">${fmt.n(s.s, 0)}</span></a>`).join("")}
      <p class="note" style="margin-top:12px">유사도는 세부 지표 25개(같은 가중치)와 평점·PV 수준을 함께 비교한 0~100 점수입니다.</p>
    </div>
  </section>`;
};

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

const SIM = { id: null, mode: "transfer", w: { att: 1, pas: 1, def: 1, phy: 1, off: 1 }, maxPv: 0, maxAge: 0, sel: null };
routes.similar = (view, id) => {
  if (id && P[id]) SIM.id = id;
  if (!SIM.id) SIM.id = ACTIVE.slice().sort((a, b) => b.pv - a.pv)[0].id;
  const target = P[SIM.id];
  setTitle("유사 선수", "이적 시장에서 쓸 대체 자원·스타일 비교");
  const opts = ACTIVE.slice().sort((a, b) => a.team.localeCompare(b.team) || b.pv - a.pv)
    .map(p => `<option value="${p.id}" ${p.id === SIM.id ? "selected" : ""}>${esc(T[p.team].short)} · ${esc(p.ko)} (${p.role})</option>`).join("");
  view.innerHTML = `
  <div class="frame">
    <div class="card">
      <div class="row" style="align-items:flex-end;gap:16px">
        <label class="field" style="min-width:260px;flex:1"><span>기준 선수</span><select id="s-p">${opts}</select></label>
        <label class="field"><span>최대 PV(억원, 0 = 제한 없음)</span><input class="inp num" type="number" id="s-pv" value="${SIM.maxPv}" min="0" style="width:140px"></label>
        <label class="field"><span>최대 나이(0 = 제한 없음)</span><input class="inp num" type="number" id="s-age" value="${SIM.maxAge}" min="0" style="width:120px"></label>
      </div>
      <div class="chips" id="s-mode" style="margin-top:16px">
        <button class="chip" data-v="transfer">이적 대체: 같은 포지션 · 다른 팀 · 수준 포함</button>
        <button class="chip" data-v="style">스타일만: 포지션 무관 · 수준 제외</button>
        <button class="chip" data-v="level">스타일과 수준: 포지션 무관</button>
      </div>
      ${target.role === "GK" ? `<p class="note" style="margin-top:14px">골키퍼는 골키핑 지표 전체를 같은 가중치로 비교합니다.</p>` : `
      <div class="wts" id="s-w" style="margin-top:18px">
        ${Object.entries({ att: "공격", pas: "패스", def: "수비", phy: "피지컬", off: "오프더볼" }).map(([k, l]) =>
          `<label>${l} 가중치 <span class="v" id="wv-${k}">${SIM.w[k]}</span><input type="range" min="0" max="3" step="0.5" value="${SIM.w[k]}" data-k="${k}"></label>`).join("")}
      </div>`}
    </div>
    <div class="steps"><button class="on"><span class="sn">1</span>기준 선수</button><button class="on"><span class="sn">2</span>조건과 가중치</button><button class="on"><span class="sn">3</span>후보 비교</button></div>
  </div>
  <section class="sim-res">
    <div class="card"><div class="card-h"><h2>후보</h2><span class="meta" id="s-cnt"></span></div><div id="s-list"></div></div>
    <div class="card" id="s-cmp"></div>
  </section>`;
  $$("#s-mode .chip").forEach(c => {
    c.classList.toggle("on", c.dataset.v === SIM.mode);
    c.onclick = () => { SIM.mode = c.dataset.v; $$("#s-mode .chip").forEach(x => x.classList.toggle("on", x === c)); draw(); };
  });
  $("#s-p").onchange = e => go(`#/similar/${e.target.value}`);
  $("#s-pv").oninput = e => { SIM.maxPv = +e.target.value; draw(); };
  $("#s-age").oninput = e => { SIM.maxAge = +e.target.value; draw(); };
  $$("#s-w input").forEach(r => r.oninput = () => { SIM.w[r.dataset.k] = +r.value; $(`#wv-${r.dataset.k}`).textContent = r.value; draw(); });

  function draw() {
    const res = similarPlayers(target, { w: SIM.w, level: SIM.mode !== "style", sameRole: SIM.mode === "transfer",
      otherTeam: SIM.mode === "transfer", maxPv: SIM.maxPv || 0, maxAge: SIM.maxAge || 0 }).slice(0, 12);
    $("#s-cnt").textContent = `상위 ${res.length}명 · 유사도 0~100`;
    if (!res.find(r => r.p.id === SIM.sel)) SIM.sel = res[0] && res[0].p.id;
    $("#s-list").innerHTML = res.length ? res.map((r, i) => `<div class="sim-item ${r.p.id === SIM.sel ? "on" : ""}" data-id="${r.p.id}">
        <span class="rank-n">${i + 1}</span>${pname(r.p, `${T[r.p.team].short} · ${r.p.roleKo} · ${fmt.n(r.p.age, 0)}세 · PV ${fmt.won(r.p.pv)}`)}
        ${bar(r.s, 100)}<span class="sim-score">${fmt.n(r.s, 0)}</span></div>`).join("")
      : `<div class="empty">조건을 만족하는 후보가 없습니다.</div>`;
    $$("#s-list .sim-item").forEach(el => el.onclick = () => { SIM.sel = el.dataset.id; draw(); });
    compare();
  }
  function compare() {
    const o = P[SIM.sel];
    if (!o) { $("#s-cmp").innerHTML = ""; return; }
    const keys = (target.role === "GK" || o.role === "GK") ? D.gkMetrics : D.metrics;
    const rows = keys.map(([k, l, u, g]) => {
      const a = pct(target, k) ?? 0, b2 = pct(o, k) ?? 0;
      return `<div class="cmp-row"><div class="cmp-bar l"><span style="width:${a}%"></span></div><span class="lab">${esc(l)}</span><div class="cmp-bar r"><span style="width:${b2}%"></span></div></div>`;
    }).join("");
    $("#s-cmp").innerHTML = `<div class="card-h"><h2>백분위 비교</h2><span class="meta">왼쪽 기준 선수 · 오른쪽 후보</span></div>
      <div class="cmp-row" style="margin-bottom:14px"><a href="#/player/${target.id}" style="text-align:right">${pname(target, `${T[target.team].short} · ${fmt.won(target.pv)}`)}</a><span></span>
        <a href="#/player/${o.id}">${pname(o, `${T[o.team].short} · ${fmt.won(o.pv)}`)}</a></div>
      ${rows}
      <div class="cmp-row" style="margin-top:14px"><span class="num" style="text-align:right">${fmt.n(target.q, 2)} · ${fmt.n(target.age, 1)}세 · ${fmt.won(target.wage)}</span>
        <span class="lab">평점 · 나이 · 추정 연봉</span><span class="num">${fmt.n(o.q, 2)} · ${fmt.n(o.age, 1)}세 · ${fmt.won(o.wage)}</span></div>`;
  }
  draw();
};

// ------------------------------------------------------------ TEAMS
routes.teams = view => {
  setTitle("팀", "K리그1 12개 구단");
  view.innerHTML = `<section class="tcards">${TEAMS.map(t => `
    <a class="card tcard" href="#/team/${t.id}" style="--tc:${t.color}">
      <div class="tc-top"><span class="crest">${esc(t.short.slice(0, 1))}</span><h3>${esc(t.ko)}</h3><span class="tc-rank">${t.rank}위</span></div>
      <p class="meta" style="margin-top:10px">${esc(t.model)}</p>
      <div class="tc-nums">
        <div><span>승점</span><b>${t.pts}</b></div>
        <div><span>득실</span><b>${t.gf - t.ga > 0 ? "+" : ""}${t.gf - t.ga}</b></div>
        <div><span>스쿼드 PV</span><b>${fmt.n(t.squadPv, 0)}</b></div>
      </div></a>`).join("")}</section>
  <section class="card"><div class="card-h"><h2>최종 순위와 xG</h2><span class="meta">xG는 FotMob 10월 말 기준</span></div>
    <div class="tbl-wrap">${leagueTable(TEAMS)}</div></section>`;
  linkRows(view);
};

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
      <a class="pl" href="#/player/${p.id}" style="left:${lx}%;top:${ly}%;--tc:${t.color}">
        <span class="dotp">${esc(p.no || "")}</span><b>${esc(p.ko)}</b><small>${fmt.n(p.min)}분</small></a>`; }).join("")}
  </div>`;
}

function leagueRank(key, t, asc) {
  const arr = TEAMS.filter(x => x[key] != null).map(x => x[key]).sort((a, b) => asc ? a - b : b - a);
  return arr.indexOf(t[key]) + 1;
}

routes.team = (view, id) => {
  const t = T[id];
  if (!t) { view.innerHTML = `<div class="empty">팀을 찾을 수 없습니다.</div>`; return; }
  setTitle(t.ko, `${t.rank}위 · ${t.manager} 감독 · ${t.form}`);
  const roster = ALL.filter(p => p.team === id).sort((a, b) => b.min - a.min);
  const st = t.style;
  const styleRows = [
    ["점유율", t.poss, "%", false, 35, 60], ["xG", t.xg, "", false, 30, 65], ["PPDA(압박 강도)", st.ppda, "", true, 7, 16],
    ["필드 틸트", st.tilt, "%", false, 30, 70], ["직선성(전진 속도)", st.direct, "", false, .25, .6],
    ["평균 수비 라인 높이", st.high, "m", false, 30, 52], ["크로스 비중", st.cross, "%", false, 10, 26], ["세트피스 득점 비중", st.setp, "%", false, 12, 38],
  ];
  const ext = (k, v, inv) => { const vals = TEAMS.map(x => k === "poss" ? x.poss : k === "xg" ? x.xg : x.style[k]); const s = vals.slice().sort((a, b) => inv ? a - b : b - a); return s.indexOf(v) + 1; };
  view.innerHTML = `
  <section class="grid g-stats">
    <div class="card stat"><div class="lbl">순위 · 승점 ${dot(false)}</div><div class="fig">${t.rank}<small>위</small> ${t.pts}<small>점</small></div><div class="sub">${t.w}승 ${t.d}무 ${t.l}패 · 경기당 ${fmt.n(t.ppg, 2)}점${t.note ? ` · ${esc(t.note)}` : ""}</div></div>
    <div class="card stat"><div class="lbl">득점 · 실점 ${dot(false)}</div><div class="fig">${t.gf}<small>/</small>${t.ga}</div><div class="sub">xG ${t.xg} · 득점−xG ${t.gf - t.xg > 0 ? "+" : ""}${fmt.n(t.gf - t.xg, 1)}</div></div>
    <div class="card stat"><div class="lbl">선수단 인건비 ${dot(t.paySrc !== "pub")}</div><div class="fig">${t.pay ? fmt.n(t.pay, 1) : "–"}<small>억원</small></div><div class="sub">${esc(t.payNote)}</div></div>
    <div class="card stat"><div class="lbl">구단 운영비 ${dot(true)}</div><div class="fig">${t.budget ? fmt.n(t.budget, 0) : "–"}<small>억원</small></div><div class="sub">${t.budget ? `인건비 ÷ ${t.owner.includes("기업") ? "0.60" : "0.55"}(운영비 중 인건비 비중) · 승점 10점당 인건비 ${fmt.n(100 / t.ptsPer10, 1)}억원` : "국군체육부대 예산"}</div></div>
  </section>

  <section class="grid g-main">
    <div class="card">
      <div class="card-h"><h2>게임 모델 · ${esc(t.model)}</h2><span class="meta">${t.form} · ${esc(t.manager)}</span></div>
      <p class="prose">${esc(t.modelText)}</p>
      <h3 class="group-h" style="--c:var(--lime);margin-top:22px">데이터로 본 팀 전술</h3>
      <div class="pct-list">${styleRows.map(([l, v, u, inv, lo, hi], i) => {
        const key = ["poss", "xg", "ppda", "tilt", "direct", "high", "cross", "setp"][i];
        const est = i >= 2;
        return `<div class="pct-row"><span class="lab">${dot(est)}${esc(l)}</span>${bar((inv ? hi - v : v - lo), hi - lo, est ? "rgba(237,237,237,.4)" : "var(--lime)")}
          <span class="v">${typeof v === "number" ? fmt.n(v, v < 1 ? 2 : 1) : v}${u}</span><span class="p">${ext(key, v, inv)}위</span></div>`; }).join("")}</div>
      <p class="note" style="margin-top:12px">점유율·xG는 FotMob 공개값. PPDA·필드 틸트·라인 높이·크로스·세트피스 비중은 점유율·xG·실점으로 추정한 값으로, 구단 간 상대 비교용입니다.</p>
    </div>
    <div class="card">
      <div class="card-h"><h2>베스트 일레븐</h2><span class="meta">출전시간 기준 · ${t.form}</span></div>
      ${pitchXI(t)}
    </div>
  </section>

  <section class="grid g-3">
    <div class="card"><div class="card-h"><h2>핵심 선수</h2><span class="meta">평점 × 출전시간</span></div>
      ${t.key.map(pid => { const p = P[pid]; return `<a class="sim-item" href="#/player/${p.id}" style="grid-template-columns:minmax(0,1fr) 80px">${pname(p, `${p.roleKo} · ${p.g}골 ${p.a}도움 · 평점 ${fmt.n(p.q, 2)}`)}<span class="num" style="text-align:right">${fmt.won(p.pv)}</span></a>`; }).join("")}</div>
    <div class="card"><div class="card-h"><h2>유망주</h2><span class="meta">24세 이하 · 300분 이상 · PV 순</span></div>
      ${t.prospects.length ? t.prospects.map(pid => { const p = P[pid]; return `<a class="sim-item" href="#/player/${p.id}" style="grid-template-columns:minmax(0,1fr) 80px">${pname(p, `${fmt.n(p.age, 1)}세 · ${p.roleKo} · ${fmt.n(p.min)}분`)}<span class="num" style="text-align:right">${fmt.won(p.pv)}</span></a>`; }).join("") : `<p class="empty">명단에 24세 이하 출전 선수가 없습니다.</p>`}</div>
    <div class="card"><div class="card-h"><h2>구단 정보</h2></div>
      <dl class="kv">
        <dt>연고</dt><dd>${esc(t.city)}</dd><dt>경기장</dt><dd>${esc(t.stadium)} · ${fmt.n(t.cap)}석</dd>
        <dt>창단</dt><dd>${t.founded}</dd><dt>운영 형태</dt><dd>${esc(t.owner)}</dd>
        <dt>평균 관중</dt><dd>${t.att ? fmt.n(t.att) + "명" : "공개 자료 미확보"}</dd>
        <dt>평균 나이</dt><dd>${t.avgAge}세 (출전시간 가중)</dd><dt>외국인</dt><dd>${t.foreign}명</dd>
        <dt>U23 출전 비중</dt><dd>${Math.round(t.u23Share * 100)}%</dd><dt>스쿼드 PV</dt><dd>${fmt.won(t.squadPv)}</dd>
        <dt>승점 효율</dt><dd>${t.ptsPer10 ? `인건비 10억원당 ${t.ptsPer10}점 · 리그 ${leagueRank("ptsPer10", t)}위` : "–"}</dd>
      </dl></div>
  </section>

  <section class="card"><div class="card-h"><h2>선수단</h2><span class="meta">${roster.length}명 · 출전시간 순</span><a class="meta" href="#/similar-teams/${t.id}">유사 팀 찾기</a></div>
    <div class="tbl-wrap"><table class="tbl"><thead><tr><th>선수</th><th>포지션</th><th class="r">나이</th><th class="r">출전</th><th class="r">출전시간</th><th class="r">득점</th><th class="r">도움</th><th class="r">평점</th><th class="r">계약</th><th class="r">PV</th></tr></thead><tbody>
    ${roster.map(p => `<tr class="link" data-href="#/player/${p.id}"><td>${pname(p, p.left ? `시즌 중 이적 · ${p.left}` : `${p.en} · ${p.nat}`)}</td><td>${esc(p.roleKo)}</td>
      <td class="r num">${fmt.n(p.age, 1)}</td><td class="r num">${p.st}+${p.sb} ${dot(isEst(p, "apps"))}</td><td class="r num">${fmt.n(p.min)} ${dot(isEst(p, "min"))}</td>
      <td class="r num">${p.g}</td><td class="r num">${p.a}</td><td class="r num">${fmt.n(p.q, 2)}</td><td class="r num">${p.contract}</td><td class="r num">${fmt.won(p.pv)}</td></tr>`).join("")}
    </tbody></table></div></section>`;
  linkRows(view);
};

// ------------------------------------------------------------ SIMILAR TEAMS
const TFEAT = [
  ["ppg", "경기당 승점", t => t.ppg, "res"], ["gf", "경기당 득점", t => t.gf / t.p, "res"], ["ga", "경기당 실점", t => t.ga / t.p, "res"],
  ["xg", "경기당 xG", t => t.xg / t.p, "res"], ["poss", "점유율", t => t.poss, "sty"], ["ppda", "PPDA", t => t.style.ppda, "sty"],
  ["tilt", "필드 틸트", t => t.style.tilt, "sty"], ["direct", "직선성", t => t.style.direct, "sty"], ["high", "라인 높이", t => t.style.high, "sty"],
  ["cross", "크로스 비중", t => t.style.cross, "sty"], ["setp", "세트피스 비중", t => t.style.setp, "sty"],
  ["age", "평균 나이", t => t.avgAge, "sq"], ["u23", "U23 비중", t => t.u23Share * 100, "sq"], ["for", "외국인 수", t => t.foreign, "sq"],
  ["pv", "스쿼드 PV(로그)", t => Math.log(t.squadPv), "sq"],
];
const TS = { id: "SEO", w: { res: 1, sty: 1.5, sq: 0.5 } };
function similarTeams(t0, w) {
  const st = TFEAT.map(([k, , f]) => { const v = TEAMS.map(f); const mu = v.reduce((a, b) => a + b) / v.length; const sd = Math.sqrt(v.reduce((a, b) => a + (b - mu) ** 2, 0) / v.length) || 1; return [mu, sd]; });
  return TEAMS.filter(t => t.id !== t0.id).map(t => {
    let d = 0, ws = 0;
    TFEAT.forEach(([k, , f, g], i) => { const wk = w[g]; d += wk * ((f(t) - f(t0)) / st[i][1]) ** 2; ws += wk; });
    return { t, s: 100 * Math.exp(-0.5 * d / Math.max(ws, 1)) };
  }).sort((a, b) => b.s - a.s);
}
routes["similar-teams"] = (view, id) => {
  if (id && T[id]) TS.id = id;
  const t0 = T[TS.id];
  setTitle("유사 팀", "결과·스타일·스쿼드 구성으로 비교");
  view.innerHTML = `
  <section class="card">
    <div class="row" style="align-items:flex-end;gap:20px">
      <label class="field" style="min-width:220px"><span>기준 팀</span><select id="ts-t">${TEAMS.map(t => `<option value="${t.id}" ${t.id === TS.id ? "selected" : ""}>${esc(t.ko)}</option>`).join("")}</select></label>
      <div class="wts" style="grid-template-columns:repeat(3,minmax(140px,1fr));flex:1">
        ${Object.entries({ res: "결과 지표", sty: "전술 스타일", sq: "스쿼드 구성" }).map(([k, l]) => `<label>${l} 가중치 <span class="v" id="tw-${k}">${TS.w[k]}</span><input type="range" min="0" max="3" step="0.5" value="${TS.w[k]}" data-k="${k}"></label>`).join("")}
      </div>
    </div>
  </section>
  <section class="sim-res"><div class="card"><div class="card-h"><h2>${esc(t0.ko)}와 닮은 팀</h2></div><div id="ts-list"></div></div>
    <div class="card" id="ts-cmp"></div></section>`;
  $("#ts-t").onchange = e => go(`#/similar-teams/${e.target.value}`);
  $$(".wts input").forEach(r => r.oninput = () => { TS.w[r.dataset.k] = +r.value; $(`#tw-${r.dataset.k}`).textContent = r.value; draw(); });
  let sel = null;
  function draw() {
    const res = similarTeams(t0, TS.w);
    if (!sel || !res.find(r => r.t.id === sel)) sel = res[0].t.id;
    $("#ts-list").innerHTML = res.map((r, i) => `<div class="sim-item ${r.t.id === sel ? "on" : ""}" data-id="${r.t.id}" style="grid-template-columns:28px minmax(0,1fr) 120px 60px">
      <span class="rank-n">${i + 1}</span><div class="pname"><b>${teamTag(r.t.id)}</b><small>${esc(r.t.model)}</small></div>${bar(r.s, 100)}<span class="sim-score">${fmt.n(r.s, 0)}</span></div>`).join("");
    $$("#ts-list .sim-item").forEach(el => el.onclick = () => { sel = el.dataset.id; draw(); });
    const o = T[sel];
    $("#ts-cmp").innerHTML = `<div class="card-h"><h2>지표 비교</h2><span class="meta">${esc(t0.short)} · ${esc(o.short)}</span></div>
      <table class="tbl"><thead><tr><th>지표</th><th class="r">${esc(t0.short)}</th><th class="r">${esc(o.short)}</th></tr></thead><tbody>
      ${TFEAT.map(([k, l, f]) => `<tr><td>${l}</td><td class="r num">${fmt.n(k === "pv" ? t0.squadPv : f(t0), k === "for" || k === "pv" ? 0 : 2)}</td><td class="r num">${fmt.n(k === "pv" ? o.squadPv : f(o), k === "for" || k === "pv" ? 0 : 2)}</td></tr>`).join("")}
      </tbody></table>`;
  }
  draw();
};

// ------------------------------------------------------------ RANKINGS
const RK = { tab: "players", pm: "pv", tm: "pts", role: "all", minMin: 900 };
const P_RANK = [
  ["pv", "PV(억원)", p => p.pv], ["q", "평점", p => p.q], ["ga", "공격 포인트", p => p.g + p.a], ["g", "득점", p => p.g], ["a", "도움", p => p.a],
  ...D.metrics.map(([k, l, u]) => [k, `${l} (${u})`, p => p.m[k]]),
  ["value", "가성비(PV ÷ 추정 연봉)", p => p.wage ? p.pv / p.wage : null],
];
const T_RANK = [
  ["pts", "승점", t => t.pts], ["gd", "득실차", t => t.gf - t.ga], ["xg", "xG", t => t.xg], ["xgd", "득점 − xG", t => t.gf - t.xg],
  ["poss", "점유율", t => t.poss], ["squadPv", "스쿼드 PV", t => t.squadPv], ["pay", "인건비", t => t.pay],
  ["ptsPer10", "인건비 10억원당 승점", t => t.ptsPer10], ["avgAge", "평균 나이(낮은 순)", t => -t.avgAge], ["u23Share", "U23 출전 비중", t => t.u23Share * 100],
  ["ppda", "압박 강도(PPDA 낮은 순)", t => -t.style.ppda],
];
routes.rankings = view => {
  setTitle("순위", "데이터 기준 선수·팀 순위");
  view.innerHTML = `<section class="card">
    <div class="tabs" id="rk-tabs"><button data-v="players">선수</button><button data-v="teams">팀</button></div>
    <div class="row" id="rk-ctl"></div>
    <div class="tbl-wrap" id="rk-tbl" style="margin-top:16px"></div></section>`;
  $$("#rk-tabs button").forEach(b => { b.classList.toggle("on", b.dataset.v === RK.tab); b.onclick = () => { RK.tab = b.dataset.v; $$("#rk-tabs button").forEach(x => x.classList.toggle("on", x === b)); draw(); }; });
  function draw() {
    if (RK.tab === "players") {
      $("#rk-ctl").innerHTML = `<label class="field"><span>지표</span><select id="rk-m">${P_RANK.map(([k, l]) => `<option value="${k}" ${k === RK.pm ? "selected" : ""}>${l}</option>`).join("")}</select></label>
        <label class="field"><span>포지션</span><select id="rk-r"><option value="all">전체</option>${ROLES.map(([k, l]) => `<option value="${k}" ${k === RK.role ? "selected" : ""}>${l}</option>`).join("")}</select></label>
        <label class="field"><span>최소 출전시간</span><select id="rk-min">${[0, 450, 900, 1500, 2000].map(v => `<option value="${v}" ${v === RK.minMin ? "selected" : ""}>${v}분</option>`).join("")}</select></label>`;
      $("#rk-m").onchange = e => { RK.pm = e.target.value; draw(); };
      $("#rk-r").onchange = e => { RK.role = e.target.value; draw(); };
      $("#rk-min").onchange = e => { RK.minMin = +e.target.value; draw(); };
      const [k, l, f] = P_RANK.find(x => x[0] === RK.pm);
      const list = ACTIVE.filter(p => (RK.role === "all" || p.role === RK.role) && p.min >= RK.minMin && f(p) != null && (MET[k] ? p.role !== "GK" : true))
        .sort((a, b) => f(b) - f(a)).slice(0, 50);
      const max = Math.max(...list.map(f), 0.001);
      const estK = MET[k] ? (p => !p.mReal.includes(k)) : k === "q" ? (p => isEst(p, "rt")) : k === "pv" || k === "value" ? () => true : () => false;
      $("#rk-tbl").innerHTML = `<table class="tbl"><thead><tr><th>#</th><th>선수</th><th>팀</th><th>포지션</th><th class="r">나이</th><th class="r">출전시간</th><th style="width:30%">${esc(l)}</th><th class="r">값</th></tr></thead><tbody>
        ${list.map((p, i) => `<tr class="link" data-href="#/player/${p.id}"><td class="rank-n">${i + 1}</td><td>${pname(p)}</td><td>${teamTag(p.team)}</td><td>${esc(p.roleKo)}</td>
          <td class="r num">${fmt.n(p.age, 1)}</td><td class="r num">${fmt.n(p.min)}</td><td>${bar(f(p), max, i < 3 ? NEON[i] : "rgba(237,237,237,.35)")}</td>
          <td class="r num">${dot(estK(p))} ${k === "pv" ? fmt.won(f(p)) : fmt.n(f(p), k === "g" || k === "a" || k === "ga" ? 0 : 2)}</td></tr>`).join("")}</tbody></table>`;
    } else {
      $("#rk-ctl").innerHTML = `<label class="field"><span>지표</span><select id="rk-tm">${T_RANK.map(([k, l]) => `<option value="${k}" ${k === RK.tm ? "selected" : ""}>${l}</option>`).join("")}</select></label>`;
      $("#rk-tm").onchange = e => { RK.tm = e.target.value; draw(); };
      const [k, l, f] = T_RANK.find(x => x[0] === RK.tm);
      const list = TEAMS.filter(t => f(t) != null).sort((a, b) => f(b) - f(a));
      const vals = list.map(f), max = Math.max(...vals.map(Math.abs), .001);
      $("#rk-tbl").innerHTML = `<table class="tbl"><thead><tr><th>#</th><th>팀</th><th>게임 모델</th><th style="width:34%">${esc(l)}</th><th class="r">값</th></tr></thead><tbody>
        ${list.map((t, i) => `<tr class="link" data-href="#/team/${t.id}"><td class="rank-n">${i + 1}</td><td>${teamTag(t.id)}</td><td class="t2">${esc(t.model)}</td>
          <td>${bar(Math.abs(f(t)), max, t.color)}</td><td class="r num">${fmt.n(Math.abs(f(t)), ["pts", "gd", "for"].includes(k) ? 0 : 2)}</td></tr>`).join("")}</tbody></table>`;
    }
    linkRows($("#rk-tbl"));
  }
  draw();
};

// ------------------------------------------------------------ LOWER LEAGUES
routes.lower = view => {
  setTitle("K리그2 · K3 · K4", "1부부터 4부까지 2026 시즌 순위");
  const k2 = D.k2;
  view.innerHTML = `
  <section class="card">
    <div class="tabs" id="lw-tabs"><button data-v="k1">K리그1</button><button data-v="k2" class="on">K리그2</button><button data-v="k3">K3리그</button><button data-v="k4">K4리그</button></div>
    <div id="lw"></div>
  </section>`;
  const tables = {
    k1: () => `<p class="note" style="margin-bottom:12px">1부. 선수 단위 분석은 왼쪽 메뉴의 선수·팀 화면에서 봅니다.</p><div class="tbl-wrap">${leagueTable(TEAMS)}</div>`,
    k2: () => `<p class="note" style="margin-bottom:12px">17개 구단 32라운드 최종. 수원삼성 우승, 수원FC 2위로 자동 승격. 플레이오프에서 대구가 서울이랜드를 2-0으로 꺾고 승격했고, 서울이랜드는 광주FC와 승강 플레이오프를 치릅니다. 인건비는 2025 연맹 공개분만 표기.</p>
      <div class="tbl-wrap">${lowerTable(k2, true)}</div>
      <h3 class="group-h" style="--c:var(--cyan);margin-top:28px">주요 선수 · 득점과 도움</h3>
      <div class="tbl-wrap"><table class="tbl"><thead><tr><th>선수</th><th>팀</th><th>포지션</th><th class="r">나이</th><th class="r">득점</th><th class="r">도움</th><th class="r">공격 포인트</th><th>메모</th></tr></thead><tbody>
      ${D.k2Players.slice().sort((a, b) => (b.g + b.a) - (a.g + a.a)).map(p => `<tr><td>${pname(p, `${p.en} · ${p.nat}`)}</td><td>${esc(k2.find(t => t.id === p.team).ko)}</td><td>${esc(p.roleKo)}</td>
        <td class="r num">${fmt.n(p.age, 0)} ${dot(true)}</td><td class="r num">${p.g}</td><td class="r num">${p.a}</td><td class="r num">${p.g + p.a}</td><td class="meta">${esc(p.memo)}</td></tr>`).join("")}
      </tbody></table></div>
      <p class="note" style="margin-top:12px">득점·도움은 위키백과 10월 11일 기준 표와 11월 보도를 합친 값이라 최종 기록과 몇 골 차이가 날 수 있습니다. K리그2 세부 지표와 PV는 공개 세부 기록을 확보하는 대로 추가합니다.</p>`,
    k3: () => `<p class="note" style="margin-bottom:12px">3부(세미프로). 14개 구단 26라운드 기준. 시흥·대전코레일이 K리그2 참가 라이선스를 신청했습니다.</p><div class="tbl-wrap">${lowerTable(D.k3)}</div>`,
    k4: () => `<p class="note" style="margin-bottom:12px">4부(세미프로). 13개 구단 24라운드 기준.</p><div class="tbl-wrap">${lowerTable(D.k4)}</div>`,
  };
  const show = v => { $$("#lw-tabs button").forEach(b => b.classList.toggle("on", b.dataset.v === v)); $("#lw").innerHTML = tables[v](); icons($("#lw")); linkRows($("#lw")); };
  $$("#lw-tabs button").forEach(b => b.onclick = () => show(b.dataset.v));
  show("k2");
};
function lowerTable(list, k2) {
  return `<table class="tbl"><thead><tr><th>#</th><th>팀</th><th class="r">경기</th><th class="r">승</th><th class="r">무</th><th class="r">패</th><th class="r">득</th><th class="r">실</th><th class="r">득실</th><th class="r">승점</th>${k2 ? `<th>감독</th><th class="r">인건비(2025)</th>` : ""}<th>비고</th></tr></thead><tbody>
  ${list.map(t => `<tr><td class="rank-n">${t.rank}</td><td><b style="font-weight:500">${esc(t.ko)}</b> <span class="meta">${esc(t.en)}</span></td>
    <td class="r num">${t.p}</td><td class="r num">${t.w}</td><td class="r num">${t.d}</td><td class="r num">${t.l}</td><td class="r num">${t.gf}</td><td class="r num">${t.ga}</td>
    <td class="r num">${t.gf - t.ga > 0 ? "+" : ""}${t.gf - t.ga}</td><td class="r num" style="color:var(--t1);font-weight:500">${t.pts}</td>
    ${k2 ? `<td class="t2">${esc(t.manager)}</td><td class="r num">${t.pay ? fmt.won(t.pay) : "–"}</td>` : ""}
    <td class="meta">${t.note ? (/승격|우승/.test(t.note) ? `<span class="pill up">${esc(t.note)}</span>` : /최하위|승강/.test(t.note) ? `<span class="pill down">${esc(t.note)}</span>` : esc(t.note)) : ""}</td></tr>`).join("")}
  </tbody></table>`;
}

// ------------------------------------------------------------ PV METHOD
routes.pv = view => {
  setTitle("PV 산정 기준", "선수가치를 원화로 매기는 방법");
  const pr = D.params;
  const ober = ALL.find(p => p.en === "Oberdan");
  view.innerHTML = `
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
};

// ------------------------------------------------------------ SOURCES
routes.sources = view => {
  setTitle("데이터 출처", "공개 기록과 모델 추정의 구분");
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
  view.innerHTML = `
  <section class="grid g-main">
    <div class="card"><div class="card-h"><h2>출처</h2><span class="meta">${esc(D.built)} 수집</span></div>
      <table class="tbl"><thead><tr><th>항목</th><th>출처</th></tr></thead><tbody>
      ${src.map(([a, b, u]) => `<tr><td style="white-space:normal">${esc(a)}</td><td style="white-space:normal"><a href="${u}" target="_blank" rel="noopener" style="color:var(--cyan)">${esc(b)}</a></td></tr>`).join("")}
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

// ------------------------------------------------------------ search
function searchInit() {
  const q = $("#q"), pop = $("#search-pop");
  let sel = 0, items = [];
  const render = () => {
    const s = q.value.trim().toLowerCase();
    if (!s) { pop.hidden = true; return; }
    items = [
      ...TEAMS.filter(t => t.ko.includes(s) || t.en.toLowerCase().includes(s)).map(t => ({ h: `#/team/${t.id}`, l: t.ko, sub: `${t.rank}위 · 팀` })),
      ...ALL.filter(p => p.ko.includes(s) || p.en.toLowerCase().includes(s)).slice(0, 12).map(p => ({ h: `#/player/${p.id}`, l: p.ko, sub: `${T[p.team].short} · ${p.roleKo}` })),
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
