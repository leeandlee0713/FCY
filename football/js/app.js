/* 풋볼 컬러스: 39개 리그 선수 출전 기록.
   데이터: data/index.json(리그·시즌 칸 요약) → 리그를 열 때 data/lg/<KEY>.json, 리그를 넘나드는 선수는 data/px/<조각>.json.
   미확인 값은 null이며 화면에서 N/A. 0은 출처가 실제 0으로 확인한 경우에만 표시한다. */
(() => {
  "use strict";
  const $ = (s, el = document) => el.querySelector(s);
  const view = $("#view");
  const pop = $("#pop");
  const cache = {};
  let IDX = null;
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fmt = (n) => (n == null ? "N/A" : n.toLocaleString("ko-KR"));
  const F = { minutes: 4, starts: 5, subs: 6, apps: 7 };
  const LABEL = { minutes: "출전시간", starts: "선발", subs: "교체 투입", apps: "총출전" };

  async function json(url) {
    if (!cache[url]) cache[url] = fetch(url, { cache: "no-cache" }).then((r) => { if (!r.ok) throw new Error(url + " " + r.status); return r.json(); });
    return cache[url];
  }
  const league = (key) => IDX.leagues.find((l) => l.key === key);
  const reason = (code) => IDX.reasons[code] || "확인하지 못함";

  // N/A 버튼: 누르면 사유
  function na(code, extra) {
    return `<button type="button" class="na" data-why="${esc(reason(code) + (extra ? " · " + extra : ""))}">N/A</button>`;
  }
  function val(v, code, derived, part) {
    if (v === null || v === undefined) return na(code || "nosrc", part !== undefined && part !== null ? "확인된 부분합 " + fmt(part) : "");
    return fmt(v) + (derived ? `<span class="calc" title="${esc(derived)}">계산</span>` : "");
  }
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-why]");
    if (!b) { pop.hidden = true; return; }
    const r = b.getBoundingClientRect();
    pop.innerHTML = `<b>N/A 사유</b><p style="margin:4px 0 0">${esc(b.dataset.why)}</p>`;
    pop.hidden = false;
    pop.style.left = Math.min(r.left, innerWidth - pop.offsetWidth - 10) + "px";
    pop.style.top = Math.min(r.bottom + 6, innerHeight - pop.offsetHeight - 10) + "px";
    e.stopPropagation();
  });
  addEventListener("scroll", () => (pop.hidden = true), { passive: true });

  function cellClass(c) {
    if (c.status === "notyet") return "";
    if (c.status === "error") return "err";
    return c.all3 === c.players && c.players ? "ok" : "part";
  }
  function cellText(c) {
    if (c.status === "notyet") return "미수집";
    if (c.status === "error") return "오류";
    return c.players ? Math.round((100 * c.all3) / c.players) + "%" : "0명";
  }
  function setSec(sec) {
    document.body.dataset.sec = sec;
    document.querySelectorAll(".nav a[data-sec]").forEach((a) => a.toggleAttribute("aria-current", a.dataset.sec === sec || (sec === "league" && a.dataset.sec === "home") || (sec === "player" && a.dataset.sec === "home")));
  }

  /* 홈: 39개 리그 */
  function home() {
    setSec("home");
    const all = IDX.leagues.flatMap((l) => l.cells);
    const got = all.filter((c) => c.players);
    const sum = (k) => got.reduce((s, c) => s + (c[k] || 0), 0);
    const card = (l) => `<a class="card lg-card" href="#/l/${l.key}">
      <header><b>${esc(l.name)}</b><span>${esc(l.country)} · ${l.tier}부</span></header>
      <div class="cells">${l.cells.map((c) => `<span class="cell ${cellClass(c)}" title="${esc(c.season)}">${esc(c.season.replace("20", "’").replace("/20", "/"))}<br>${cellText(c)}</span>`).join("")}</div></a>`;
    const grp = (g, title, note) => {
      const ls = IDX.leagues.filter((l) => l.group === g);
      return `<div class="group-h"><h2>${title}</h2><small>${ls.length}개 · ${note}</small></div><div class="grid">${ls.map(card).join("")}</div>`;
    };
    view.innerHTML = `<h1>39개 리그 선수 출전 기록</h1>
      <p class="lede">리그마다 최근 5시즌, 모든 선수의 출전시간·선발·교체 투입을 출처와 함께 모읍니다. 확인하지 못한 값은 N/A로 두고 추정하지 않습니다.</p>
      <div class="stats">
        <div><b>${got.length}<small style="font-size:15px;color:var(--t2)"> / 195</small></b><small>자료를 확보한 리그·시즌 칸</small></div>
        <div><b>${fmt(sum("players"))}</b><small>선수-시즌 기록</small></div>
        <div><b>${fmt(sum("all3"))}</b><small>3종 모두 확인</small></div>
      </div>
      <div class="legend"><span><i class="ok"></i>3종 모두 확인</span><span><i class="part"></i>일부 N/A</span><span><i></i>미수집</span><span>칸의 숫자는 시즌별 3종 확인 비율</span></div>
      ${grp("A", "A그룹", "EPL 기준으로 정의를 맞춘 리그")}
      ${grp("B", "B그룹", "확보되는 기록을 최대한 반영")}`;
  }

  /* 리그: 시즌 탭 + 선수 표 */
  async function leaguePage(key, q) {
    setSec("league");
    const L = league(key);
    if (!L) return notFound();
    $("#league-pick").value = key;
    const si = Math.max(0, Math.min(L.seasons.length - 1, +(q.get("s") || 0)));
    const c = L.cells[si];
    const head = `<p class="meta"><a href="#/">리그</a> / ${esc(L.country)} ${L.tier}부 · ${L.group}그룹</p>
      <h1>${esc(L.name)} <small class="meta">${esc(L.local)}</small></h1>
      <p class="lede">${esc(L.format)}. 정규시즌만 합산하고 PO·컵·대륙 대회는 섞지 않습니다.</p>
      <nav class="tabs" aria-label="시즌">${L.cells.map((x, i) => `<a href="#/l/${key}?s=${i}" ${i === si ? 'aria-current="page"' : ""}>${esc(x.season)}<small>${x.status === "in_progress" ? "진행 중" : cellText(x)}</small></a>`).join("")}</nav>
      ${L.extra?.length ? `<p class="meta">별도 단계: ${L.extra.map((e) => esc(e.label) + (e.status === "collected" ? ` · 출전 ${fmt(e.players)}명, 라인업 경기 ${fmt(e.matches)}` : " · 미수집")).join(", ")} (5시즌 합계에 넣지 않고 선수 화면의 '정규 외 단계 기록'에 표시)</p>` : ""}`;
    if (c.status === "notyet" || c.status === "error") {
      view.innerHTML = head + `<div class="empty"><b>${esc(c.season)} 시즌 자료를 아직 확보하지 못했습니다</b>${esc(reason(c.reason))}${c.error ? " · " + esc(c.error) : ""}<br>공식 기록: <a href="${esc(L.official)}" target="_blank" rel="noopener">${esc(L.official)}</a></div>`;
      return;
    }
    view.innerHTML = head + `<p class="loading">선수 기록을 불러오는 중…</p>`;
    const D = await json(`data/lg/${key}.json`);
    const rows = playerSeasonRows(D, si);
    const st = q.get("sort") || "minutes";
    const dir = q.get("dir") === "asc" ? 1 : -1;
    const term = (q.get("q") || "").toLowerCase();
    let list = rows.filter((r) => !term || (r.name || "").toLowerCase().includes(term) || r.clubs.join(" ").toLowerCase().includes(term));
    list.sort((a, b) => {
      if (st === "name") return dir * String(a.name).localeCompare(String(b.name));
      const x = a[st], y = b[st];
      if (x === null && y === null) return 0;
      if (x === null) return 1;
      if (y === null) return -1;
      return dir * (x - y);
    });
    const lim = +(q.get("n") || 100);
    const src = c.source || {};
    const th = (k, label, cls = "") => `<th class="${cls}" ${st === k ? `aria-sort="${dir > 0 ? "ascending" : "descending"}"` : ""}><button type="button" data-sort="${k}">${label}${st === k ? (dir > 0 ? " ↑" : " ↓") : ""}</button></th>`;
    view.innerHTML = head + `
      <div class="stats">
        <div><b>${fmt(c.players)}</b><small>선수(출처 기준)</small></div>
        <div><b>${fmt(c.all3)}</b><small>3종 모두 확인</small></div>
        <div><b>${c.cov.minutes === c.players ? "100%" : Math.round((100 * c.cov.minutes) / c.players) + "%"}</b><small>출전시간 확보</small></div>
        <div><b>${c.population?.registered ? fmt(c.population.registered) : na("nosrc", "등록 명단 수 미확인")}</b><small>등록 명단</small></div>
      </div>
      <p class="meta">출처 <a href="${esc(src.url)}" target="_blank" rel="noopener">${esc(src.name)}</a> · 조회 ${esc(src.retrieved)}${c.status === "in_progress" ? ` · <b>진행 중</b>, ${esc(c.as_of || IDX.as_of)} 종료 경기까지` : ""}${c.matches?.played ? ` · 종료 ${c.matches.played}경기` : ""}</p>
      ${src.method ? `<details class="meta"><summary>집계 방법</summary>${esc(src.method)}${src.terms ? ` · ${esc(src.terms)}` : ""}</details>` : ""}
      ${c.sanity ? `<p class="meta">검증: 정규 종료 ${fmt(c.sanity.regular_finished)}경기 중 라인업 확인 ${fmt(c.sanity.with_lineups)}경기${c.sanity.no_lineup ? ` · <b>라인업 없음 ${c.sanity.no_lineup}경기</b>(해당 구단 선수는 부분합)` : ""} · 선발 합계 ${fmt(c.sanity.starts_total)} ${c.sanity.starts_total === c.sanity.starts_expected ? "= 22 × 경기 수" : `≠ 기대 ${fmt(c.sanity.starts_expected)}`}${c.sanity.starter_anomalies ? ` · <b>선발 11명이 아닌 라인업 ${c.sanity.starter_anomalies}건</b>(해당 구단 선수는 부분합)` : ""}${c.sanity.duplicate_fixtures ? ` · <b>같은 라운드 같은 대진 중복 ${c.sanity.duplicate_fixtures}건</b>(중단·재개 경기 가능성, 해당 구단 선수는 부분합)` : ""}${c.sanity.no_sub_data ? ` · <b>출처 라인업에 교체 선수 기록 없음</b>(선발만 확인, 교체·출전·시간은 N/A)` : ""}${c.sanity.minutes_basis ? ` · 출전시간 기준: ${esc(c.sanity.minutes_basis)}` : ""}${c.sanity.conflicts ? ` · 출전 수와 선발+교체가 다른 선수 ${c.sanity.conflicts}명(해당 항목 N/A)` : ""}</p>` : ""}
      ${c.population?.registered ? `<p class="meta">등록 선수 ${fmt(c.population.registered)}명(구단별 명단 기준) 중 ${fmt(c.all3_rows)}명 3종 확인${c.complete_census ? " · <b>전수 확인</b>" : ""}</p>` : ""}
      ${c.official_check ? `<p class="meta">J리그 공식 출장 기록과 대조: 출전 구단행 ${fmt(c.official_check.ours)} / 공식 ${fmt(c.official_check.appeared)} ${c.official_check.match ? "(일치)" : "(차이 있음)"} · 공식 등록 ${fmt(c.official_check.registered)}명</p>` : ""}
      ${c.stages?.length > 1 ? `<details><summary>단계 구분 (정규 ${c.stages.filter((x) => x[2]).length} · 별도 ${c.stages.filter((x) => !x[2]).length})</summary><ul class="prose">${c.stages.map((x) => `<li>${x[2] ? "<b>정규</b>" : "별도"} · ${esc((x[0].includes(":") ? x[0].split(":").slice(1).join(":") : x[0]).replace("|R", "").replace("|", " · "))} · ${x[1]}경기</li>`).join("")}</ul></details>` : ""}
      <div class="bar"><input id="filter" type="search" placeholder="선수·구단 찾기" value="${esc(q.get("q") || "")}" aria-label="선수·구단 찾기"><span class="meta">${fmt(list.length)}명</span></div>
      <div class="wide"><table class="tbl"><thead><tr>${th("name", "선수", "l")}<th class="l hide-m">구단</th>${th("minutes", "출전시간")}${th("starts", "선발")}${th("subs", "교체")}${th("apps", "출전")}</tr></thead>
      <tbody>${list.slice(0, lim).map((r) => `<tr><td class="l"><a href="#/p/${key}/${encodeURIComponent(r.pid)}">${esc(r.name || r.pid)}</a><span class="sub only-m">${esc(r.clubs.join(" → "))}</span></td>
        <td class="l hide-m">${esc(r.clubs.join(" → "))}</td><td class="num">${val(r.minutes, r.na?.minutes, null, r.part.minutes)}</td><td>${val(r.starts, r.na?.starts, null, r.part.starts)}</td><td>${val(r.subs, r.na?.subs, r.derived?.subs, r.part.subs)}</td><td>${val(r.apps, r.na?.apps, null, r.part.apps)}</td></tr>`).join("")}</tbody></table></div>
      ${list.length > lim ? `<button type="button" class="more" data-more="${lim + 200}">더 보기 (${fmt(list.length - lim)}명 남음)</button>` : ""}
      ${c.n_errors ? `<details><summary>검증에서 걸러낸 값 ${c.n_errors}건</summary><ul class="prose">${c.errors.map((e) => `<li>${esc(e)}</li>`).join("")}</ul></details>` : ""}`;
    const go = (patch) => { const p = new URLSearchParams(q); for (const [k, v] of Object.entries(patch)) v === null ? p.delete(k) : p.set(k, v); location.replace(`#/l/${key}?${p}`); };
    view.querySelectorAll("[data-sort]").forEach((b) => b.addEventListener("click", () => go({ sort: b.dataset.sort, dir: st === b.dataset.sort && dir < 0 ? "asc" : null })));
    const more = view.querySelector("[data-more]");
    if (more) more.addEventListener("click", () => { const y = scrollY; go({ n: more.dataset.more }); requestAnimationFrame(() => scrollTo(0, y)); });
    const f = $("#filter");
    let t;
    f.addEventListener("input", () => { clearTimeout(t); t = setTimeout(() => { go({ q: f.value || null, n: null }); }, 250); });
    if (q.get("q")) { f.focus(); f.setSelectionRange(f.value.length, f.value.length); }
  }

  // 시즌 합계 행: total 행 우선, 없으면 구단별 행 합산(값이 모두 있을 때만). 한 시즌을 두 번 세지 않는다.
  function playerSeasonRows(D, si) {
    const by = new Map();
    for (const r of D.rows) {
      if (r[1] !== si) continue;
      const g = by.get(r[0]) || { total: null, club: [] };
      r[3] ? g.club.push(r) : (g.total = r);
      by.set(r[0], g);
    }
    const out = [];
    for (const [pid, g] of by) {
      const [name, dob] = D.players[pid] || [];
      const o = { pid, name, dob, clubs: g.club.length ? g.club.map((r) => r[2]) : [g.total[2]], na: {}, derived: {} };
      if (g.total) {
        for (const k in F) o[k] = g.total[F[k]];
        Object.assign(o.na, g.total[8] || {});
        Object.assign(o.derived, g.total[9] || {});
        o.part = g.total[10] || {};
      } else {
        o.part = {};
        for (const k in F) {
          const vs = g.club.map((r) => r[F[k]]);
          o[k] = vs.every((v) => v !== null) ? vs.reduce((a, b) => a + b, 0) : null;
          if (o[k] === null) {
            o.na[k] = g.club.find((r) => r[8]?.[k])?.[8][k] || "partial";
            const ps = g.club.map((r) => (r[F[k]] ?? r[10]?.[k] ?? null));
            if (ps.every((v) => v !== null)) o.part[k] = ps.reduce((a, b) => a + b, 0);
          }
        }
        if (g.club.some((r) => r[9]?.subs)) o.derived.subs = "구단별 행 합산(일부 apps-starts)";
      }
      o.split = g.club;
      out.push(o);
    }
    return out;
  }

  /* 선수: 최근 1~5시즌 */
  async function playerPage(key, pid, q) {
    setSec("player");
    const L = league(key);
    if (!L) return notFound();
    const D = await json(`data/lg/${key}.json`);
    if (!D.players[pid]) return notFound();
    const [name, dob] = D.players[pid];
    // 다른 대상 리그 기록: 같은 출처 ID로 연결
    let keys = [key];
    try {
      const shard = await json(`data/px/${await hashShard(pid)}.json`);
      if (shard[pid]) keys = shard[pid];
    } catch (e) { /* 연결 조각이 없으면 이 리그만 */ }
    const seasons = []; // 창의 i번째 칸(최신 0)마다 리그별 기록
    for (let i = 0; i < 5; i++) seasons.push([]);
    for (const k of keys) {
      const LL = league(k);
      const DD = k === key ? D : await json(`data/lg/${k}.json`);
      LL.cells.forEach((c, i) => {
        const r = playerSeasonRows(DD, i).find((x) => x.pid === pid);
        seasons[i].push({ L: LL, c, r });
      });
    }
    const poRows = [];
    for (const k of keys) {
      const DD = await json(`data/lg/${k}.json`);
      for (const p of DD.po || []) if (p[0] === pid) poRows.push({ season: DD.seasons[p[1]], league: league(k).name, club: p[2], stage: p[3].split("|").map((x) => x === "R" ? "" : x).filter(Boolean).join(" · "), min: p[4], st: p[5], sub: p[6], app: p[7] });
    }
    const win = Math.max(1, Math.min(5, +(q.get("w") || 5)));
    // 칸 i의 상태: 기록 있음 / 자료 미수집 / 자료 있으나 이 선수 기록 없음
    const lines = [];
    seasons.forEach((list, i) => {
      const has = list.filter((x) => x.r);
      if (has.length) has.forEach((x) => lines.push({ i, ...x }));
      else {
        const pending = list.some((x) => x.c.status === "notyet" || x.c.status === "error");
        lines.push({ i, L, c: list.find((x) => x.L.key === key)?.c || L.cells[i], r: null, pending });
      }
    });
    const inWin = lines.filter((x) => x.i < win);
    const total = {};
    let known = 0;
    const seasonKnown = new Set();
    for (const k of ["minutes", "starts", "subs", "apps"]) {
      const vals = inWin.filter((x) => x.r).map((x) => x.r[k]);
      total[k] = { part: vals.filter((v) => v !== null).reduce((a, b) => a + b, 0), complete: false };
    }
    for (let i = 0; i < win; i++) {
      const ls = inWin.filter((x) => x.i === i);
      if (ls.some((x) => x.r) && ls.filter((x) => x.r).every((x) => ["minutes", "starts", "subs"].every((k) => x.r[k] !== null))) seasonKnown.add(i);
    }
    known = seasonKnown.size;
    const complete = known === win;
    const big = (k) => complete ? `<b>${fmt(total[k].part)}</b>` : `<b>${na("partial", `확인 ${known}/${win}시즌 부분합 ${fmt(total[k].part)}`)}</b><em>확인 ${known}/${win}시즌 부분합 ${fmt(total[k].part)}</em>`;
    view.innerHTML = `<p class="meta"><a href="#/">리그</a> / <a href="#/l/${key}">${esc(L.name)}</a></p>
      <h1>${esc(name || pid)}</h1>
      <p class="meta">${dob ? "생년월일 " + esc(dob) + " · " : ""}출처 ID ${esc(pid)}${keys.length > 1 ? " · 대상 리그 " + keys.map((k) => esc(league(k).name)).join(", ") : ""}</p>
      <div class="bar"><span class="meta">최근</span><div class="windows" role="group" aria-label="시즌 구간">${[1, 2, 3, 4, 5].map((n) => `<button type="button" data-w="${n}" aria-pressed="${n === win}">${n}시즌</button>`).join("")}</div></div>
      <div class="hero3"><div><small>출전시간(분)</small>${big("minutes")}</div><div><small>선발</small>${big("starts")}</div><div><small>교체 투입</small>${big("subs")}</div></div>
      <div class="wide"><table class="tbl"><thead><tr><th class="l">시즌</th><th class="l">리그 · 구단</th><th>출전시간</th><th>선발</th><th>교체</th><th>출전</th><th class="l hide-m">근거</th></tr></thead><tbody>
      ${lines.map((x) => {
        const dim = x.i >= win ? ' style="opacity:.45"' : "";
        if (!x.r) {
          const why = x.pending ? "notyet" : null;
          const msg = x.pending ? "이 시즌 자료 미수집(기록 미확인)" : "대상 리그 출전 기록 없음(데뷔 전·미등록·대상 밖 리그·미출전 구분 불가)";
          return `<tr${dim}><td class="l season">${esc(x.c.season)}</td><td class="l" colspan="5"><span class="meta">${msg}</span>${why ? " " + na(why) : ""}</td><td class="hide-m"></td></tr>`;
        }
        const r = x.r;
        const split = r.split.length > 1 ? r.split.map((s) => `<span class="sub">${esc(s[2])}: ${s[4] ?? "N/A"}분 · 선발 ${s[5] ?? "N/A"} · 교체 ${s[6] ?? "N/A"}</span>`).join("") : "";
        return `<tr${dim}><td class="l season">${esc(x.c.season)}${x.c.status === "in_progress" ? '<span class="sub">진행 중</span>' : ""}</td>
          <td class="l">${esc(x.L.name)}<span class="sub">${esc(r.clubs.join(" → "))}</span>${split}</td>
          <td class="num">${val(r.minutes, r.na.minutes, null, r.part.minutes)}</td><td>${val(r.starts, r.na.starts, null, r.part.starts)}</td><td>${val(r.subs, r.na.subs, r.derived.subs, r.part.subs)}</td><td>${val(r.apps, r.na.apps, null, r.part.apps)}</td>
          <td class="l hide-m"><a href="${esc(x.c.source?.url)}" target="_blank" rel="noopener">${esc(x.c.source?.name || "")}</a><span class="sub">조회 ${esc(x.c.source?.retrieved || "")}</span></td></tr>`;
      }).join("")}</tbody></table></div>
      ${poRows.length ? `<details><summary>정규 외 단계 기록 ${poRows.length}건 (합계에 넣지 않음)</summary><div class="wide"><table class="tbl"><thead><tr><th class="l">시즌</th><th class="l">단계 · 구단</th><th>출전시간</th><th>선발</th><th>교체</th><th>출전</th></tr></thead><tbody>${poRows.map((p) => `<tr><td class="l">${esc(p.season)}</td><td class="l">${esc(p.league)} · ${esc(p.stage)}<span class="sub">${esc(p.club)}</span></td><td>${val(p.min, "partial")}</td><td>${fmt(p.st)}</td><td>${fmt(p.sub)}</td><td>${fmt(p.app)}</td></tr>`).join("")}</tbody></table></div></details>` : ""}
      <details><summary>표기 기준</summary><ul class="prose">
        <li>정규시즌만 셉니다. 한 시즌에 두 구단을 거쳐도 시즌은 한 번이며 구단별 행은 아래에 따로 보입니다.</li>
        <li><b>계산</b> 표시는 같은 범위의 총출전 − 선발로 정확히 계산한 교체 투입입니다. 출전시간은 계산하지 않습니다.</li>
        <li>구간 합계는 선택한 모든 시즌의 세 항목이 확인될 때만 표시합니다. 아니면 N/A와 확인된 부분합을 함께 적습니다.</li>
        <li>리그마다 시즌 창(추춘제·연도제)이 달라 같은 줄의 시즌명이 다를 수 있습니다.</li></ul></details>`;
    view.querySelectorAll("[data-w]").forEach((b) => b.addEventListener("click", () => location.replace(`#/p/${key}/${encodeURIComponent(pid)}?w=${b.dataset.w}`)));
  }

  async function hashShard(pid) {
    // build.py와 같은 규칙: md5(pid)의 첫 16진 자리. 브라우저에는 md5가 없으므로 작은 구현을 쓴다.
    return md5(pid)[0];
  }

  /* 확보표: 39 × 5 */
  function coverage() {
    setSec("coverage");
    const tot = { cells: 0, players: 0, all3: 0 };
    IDX.leagues.forEach((l) => l.cells.forEach((c) => { if (c.players) { tot.cells++; tot.players += c.players; tot.all3 += c.all3; } }));
    view.innerHTML = `<h1>리그·시즌 확보표</h1>
      <p class="lede">195개 조사 칸마다 상태를 남깁니다. 칸의 비율은 출처에 나타난 선수 중 출전시간·선발·교체를 모두 확인한 비율입니다. 등록 명단 수를 모르면 전수 완료로 보지 않습니다.</p>
      <div class="stats"><div><b>${tot.cells}/195</b><small>확보한 칸</small></div><div><b>${fmt(tot.players)}</b><small>선수-시즌</small></div><div><b>${fmt(tot.all3)}</b><small>3종 모두 확인</small></div><div><b>${fmt(tot.players - tot.all3)}</b><small>미해결</small></div></div>
      <div class="wide"><table class="tbl matrix"><thead><tr><th class="l">리그</th>${[0, 1, 2, 3, 4].map((i) => `<th>${i === 0 ? "최신" : i + "시즌 전"}</th>`).join("")}</tr></thead><tbody>
      ${IDX.leagues.map((l) => `<tr><td class="l"><a href="#/l/${l.key}">${esc(l.name)}</a><span class="sub">${esc(l.country)} ${l.tier}부 · ${l.group}</span></td>${l.cells.map((c, i) => `<td><a class="cell ${cellClass(c)}" href="#/l/${l.key}?s=${i}" title="${esc(c.status === "notyet" ? reason(c.reason) : `${c.all3}/${c.players}명`)}">${esc(c.season)}<br>${cellText(c)}${c.players ? `<br>${fmt(c.all3)}/${fmt(c.players)}` : ""}</a></td>`).join("")}</tr>`).join("")}
      </tbody></table></div>`;
  }

  function sources() {
    setSec("sources");
    view.innerHTML = `<h1>출처와 표기 기준</h1><div class="prose">
      <h2>세 항목의 정의</h2><ul>
      <li><b>출전시간</b>: 출처가 확정한 실제 출전 분. 선발 × 90분 같은 추정은 하지 않습니다.</li>
      <li><b>선발</b>: 실제 킥오프 때 선발로 뛴 경기 수.</li>
      <li><b>교체 투입</b>: 벤치에서 시작해 실제로 들어간 경기 수. 벤치 대기와 교체 아웃은 세지 않습니다. 추가시간 투입 0분도 1회입니다.</li>
      <li>검산: 총출전 = 선발 + 교체. 맞지 않으면 두 값을 N/A(충돌)로 둡니다.</li></ul>
      <h2>N/A 사유</h2><ul>${Object.entries(IDX.reasons).map(([k, v]) => `<li><b>${esc(k)}</b> ${esc(v)}</li>`).join("")}</ul>
      <h2>시즌 창</h2><p>기준일 ${esc(IDX.as_of)}(${esc(IDX.tz)}). 공식 경기가 시작된 가장 최근 정규시즌과 그 직전 4개 시즌입니다. 진행 중 시즌은 기준일까지 끝난 경기만 담습니다. 자료가 없다고 창을 더 과거로 밀지 않습니다. J리그의 2026년 특별 대회는 정규시즌과 분리합니다.</p>
      <h2>리그별 공식 기록실</h2><ul>${IDX.leagues.map((l) => `<li>${esc(l.name)} (${esc(l.country)}): <a href="${esc(l.official)}" target="_blank" rel="noopener">${esc(l.official)}</a></li>`).join("")}</ul></div>`;
  }

  function notFound() {
    view.innerHTML = `<div class="empty"><b>찾을 수 없습니다</b><a href="#/">리그 목록으로</a></div>`;
  }

  async function route() {
    pop.hidden = true;
    const [path, qs] = location.hash.slice(1).split("?");
    const q = new URLSearchParams(qs || "");
    const p = (path || "/").split("/").filter(Boolean);
    try {
      if (!p.length) home();
      else if (p[0] === "l") await leaguePage(p[1], q);
      else if (p[0] === "p") await playerPage(p[1], decodeURIComponent(p[2] || ""), q);
      else if (p[0] === "coverage") coverage();
      else if (p[0] === "sources") sources();
      else notFound();
    } catch (e) {
      view.innerHTML = `<div class="empty"><b>불러오지 못했습니다</b>${esc(e.message)}</div>`;
      console.error(e);
    }
    if (!q.get("q")) view.focus({ preventScroll: true });
  }
  let lastPath = "";
  addEventListener("hashchange", () => {
    const path = location.hash.split("?")[0];
    if (path !== lastPath) scrollTo(0, 0);
    lastPath = path;
    route();
  });

  /* 작은 md5 (build.py의 조각 규칙과 맞추기 위함) */
  function md5(str) {
    const k = [], s = [7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21];
    for (let i = 0; i < 64; i++) k[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 2 ** 32) >>> 0;
    const bytes = new TextEncoder().encode(str);
    const len = bytes.length, nb = ((len + 8) >> 6) + 1, w = new Uint32Array(nb * 16);
    for (let i = 0; i < len; i++) w[i >> 2] |= bytes[i] << ((i % 4) * 8);
    w[len >> 2] |= 0x80 << ((len % 4) * 8);
    w[nb * 16 - 2] = len * 8;
    let a0 = 0x67452301, b0 = 0xefcdab89, c0 = 0x98badcfe, d0 = 0x10325476;
    for (let j = 0; j < nb * 16; j += 16) {
      let a = a0, b = b0, c = c0, d = d0;
      for (let i = 0; i < 64; i++) {
        let f, g;
        if (i < 16) { f = (b & c) | (~b & d); g = i; }
        else if (i < 32) { f = (d & b) | (~d & c); g = (5 * i + 1) % 16; }
        else if (i < 48) { f = b ^ c ^ d; g = (3 * i + 5) % 16; }
        else { f = c ^ (b | ~d); g = (7 * i) % 16; }
        const t = d; d = c; c = b;
        const x = (a + f + k[i] + w[j + g]) >>> 0, r = s[(i >> 4) * 4 + (i % 4)];
        b = (b + ((x << r) | (x >>> (32 - r)))) >>> 0; a = t;
      }
      a0 = (a0 + a) >>> 0; b0 = (b0 + b) >>> 0; c0 = (c0 + c) >>> 0; d0 = (d0 + d) >>> 0;
    }
    return [a0, b0, c0, d0].map((v) => [0, 1, 2, 3].map((i) => ((v >>> (i * 8)) & 255).toString(16).padStart(2, "0")).join("")).join("");
  }
  window.__md5 = md5;

  json("data/index.json").then((d) => {
    IDX = d;
    $("#as-of").textContent = `기준일 ${d.as_of} · ${d.tz}`;
    const sel = $("#league-pick");
    sel.innerHTML = `<option value="">리그 고르기</option>` + ["A", "B"].map((g) => `<optgroup label="${g}그룹">${d.leagues.filter((l) => l.group === g).map((l) => `<option value="${l.key}">${esc(l.country)} · ${esc(l.name)}</option>`).join("")}</optgroup>`).join("");
    sel.addEventListener("change", () => sel.value && (location.hash = `#/l/${sel.value}`));
    lastPath = location.hash.split("?")[0];
    route();
  }).catch((e) => { view.innerHTML = `<div class="empty"><b>데이터를 불러오지 못했습니다</b>${esc(e.message)}</div>`; });
})();
