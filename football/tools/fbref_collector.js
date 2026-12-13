// FBref 경기 보고서 수집기(브라우저에서 fbref.com 페이지에 주입). SofaScore 라인업이 없거나 교체 기록이 빠진 시즌용.
// FB.season(tag, scheduleUrl, roundRegex): 일정표(sched_all)에서 정규 단계 경기만 골라 경기 보고서를 차례로 읽는다.
// 요청 간격 8초(사이트 권장 분당 10회 이하). 결과는 IndexedDB fcy39fb에 보관하고 'FB 저장' 버튼으로 내려받는다.
(() => {
  const sl = (ms) => new Promise((r) => setTimeout(r, ms));
  const DB = (mode, fn) => new Promise((res, rej) => { const rq = indexedDB.open("fcy39fb", 1); rq.onupgradeneeded = () => rq.result.createObjectStore("m"); rq.onsuccess = () => { const tx = rq.result.transaction("m", mode); const r = fn(tx.objectStore("m")); tx.oncomplete = () => res(r && r.result); tx.onerror = () => rej(tx.error); }; });
  const all = () => new Promise((res) => { const rq = indexedDB.open("fcy39fb", 1); rq.onupgradeneeded = () => rq.result.createObjectStore("m"); rq.onsuccess = () => { const o = {}; const c = rq.result.transaction("m").objectStore("m").openCursor(); c.onsuccess = () => { const x = c.result; if (x) { o[x.key] = x.value; x.continue(); } else res(o); }; }; });
  const FB = (window.FB = window.FB || { log: [], st: {} });
  async function get(u) {
    for (let i = 0; i < 4; i++) {
      await sl(10000);
      const r = await fetch(u);
      if (r.status === 200) return new DOMParser().parseFromString(await r.text(), "text/html");
      if (r.status === 404) throw new Error("404 " + u);
      if (r.status === 429 || r.status === 403) { FB.blocked = true; throw new Error("429"); }
      await sl(20000 * (i + 1));
    }
    throw new Error("fail " + u);
  }
  function match(d) {
    const out = [];
    for (const t of d.querySelectorAll("table[id$=_summary]")) {
      const tid = t.id.split("_")[1];
      const team = (t.querySelector("caption")?.textContent || "").replace(/ Player Stats Table$/, "").trim();
      for (const tr of t.querySelectorAll("tbody tr")) {
        const p = tr.querySelector("[data-stat=player]");
        if (!p) continue;
        const a = p.querySelector("a");
        const sub = /^ /.test(p.textContent) || /^\s{2,}/.test(p.textContent);
        const m = tr.querySelector("[data-stat=minutes]")?.textContent.trim();
        out.push([a ? a.getAttribute("href").split("/")[3] : null, p.textContent.trim(), tid, team, sub ? 0 : 1, m === "" || m == null ? null : +m]);
      }
    }
    return out;
  }
  FB.season = async (tag, schedUrl, roundRe) => {
    const d = await get(schedUrl);
    const seen = new Set();
    const rows = [...d.querySelectorAll("table#sched_all tbody tr, table[id^=sched_] tbody tr")].map((tr) => {
      const g = (s) => tr.querySelector(`[data-stat=${s}]`)?.textContent.trim();
      const a = tr.querySelector("[data-stat=match_report] a");
      return { round: g("round") || "", wk: g("gameweek") || "", date: g("date"), home: g("home_team"), away: g("away_team"), score: g("score"), url: a?.getAttribute("href") };
    }).filter((r) => r.url && r.url.includes("/matches/") && !seen.has(r.url) && seen.add(r.url));
    const reg = rows.filter((r) => new RegExp(roundRe).test(r.round || "R"));
    FB.st[tag] = { n: reg.length, done: 0, all: rows.length, rounds: [...new Set(rows.map((r) => r.round))] };
    const have = await all();
    for (const r of reg) {
      const k = tag + "#" + r.url.split("/")[3];
      if (have[k]) { FB.st[tag].done++; continue; }
      if (!r.score) { await DB("readwrite", (s) => s.put({ tag, ...r, status: "nf" }, k)); FB.st[tag].done++; continue; }
      try {
        const md = await get(r.url);
        const p = match(md);
        await DB("readwrite", (s) => s.put({ tag, ...r, status: p.length ? "ok" : "nolineup", players: p }, k));
      } catch (e) { FB.log.push([k, String(e)]); if (FB.blocked) return "blocked"; }
      FB.st[tag].done++;
    }
    return "done " + tag;
  };
  // 시즌 선수 출전 표(playingtime: 출전·분·선발·교체, 선수×구단 행)와 일정표를 받는다. 키 "S#"+tag.
  FB.stats = async (tag, comp, slug, name) => {
    const k = "S#" + tag; const have = await all(); if (have[k]) return "have";
    const base = slug ? `/en/comps/${comp}/${slug}/` : `/en/comps/${comp}/`; const pre = slug ? slug + "-" : "";
    const strip = (d) => new DOMParser().parseFromString(d.documentElement.outerHTML.replace(/<!--|-->/g, ""), "text/html");
    const pd = strip(await get(`${base}playingtime/${pre}${name}-Stats`));
    const tb = pd.querySelector("table#stats_playing_time");
    const pt = tb ? [...tb.querySelectorAll("tbody tr:not(.thead)")].map((tr) => {
      const g = (s) => tr.querySelector(`[data-stat=${s}]`); const v = (s) => { const x = g(s)?.textContent.trim().replace(/,/g, ""); return x === "" || x == null ? null : +x; };
      const pa = g("player"); const ta = g("team")?.querySelector("a");
      return [pa?.dataset.appendCsv || null, pa?.textContent.trim(), ta ? ta.getAttribute("href").split("/")[3] : null, g("team")?.textContent.trim(), v("games"), v("minutes"), v("games_starts"), v("games_subs"), v("unused_subs"), v("birth_year"), g("position")?.textContent.trim()];
    }).filter((r) => r[1]) : null;
    const title = pd.querySelector("h1")?.textContent.trim();
    const sd = await get(`${base}schedule/${pre}${name}-Scores-and-Fixtures`);
    const sched = [...sd.querySelectorAll("table[id^=sched] tbody tr")].map((tr) => {
      const g = (s) => tr.querySelector(`[data-stat=${s}]`)?.textContent.trim(); const a = tr.querySelector("[data-stat=match_report] a");
      return [g("round") || "", g("gameweek") || "", g("date"), g("home_team"), g("away_team"), g("score"), a?.getAttribute("href") || null, g("notes") || ""];
    }).filter((r) => r[3]);
    await DB("readwrite", (s) => s.put({ tag, kind: "stats", comp, slug, title, pt, sched, retrieved: new Date().toISOString() }, k));
    return `${tag}: pt ${pt ? pt.length : "none"}, sched ${sched.length}`;
  };
  // 정규 외 경기 등 특정 경기 보고서만 받는다. ms = [[tag, url]]
  FB.matches = async (ms) => { const have = await all(); FB.st.m = { n: ms.length, done: 0 }; for (const [tag, url] of ms) { const k = tag + "#" + url.split("/")[3]; if (!have[k]) { try { const md = await get(url); const p = match(md); await DB("readwrite", (s) => s.put({ tag, url, status: p.length ? "ok" : "nolineup", players: p }, k)); } catch (e) { FB.log.push([k, String(e)]); if (FB.blocked) return "blocked"; } } FB.st.m.done++; } return "done"; };
  FB.runStats = async (jobs) => { FB.st.s = { n: jobs.length, done: 0 }; for (const j of jobs) { try { FB.log.push(await FB.stats(...j)); } catch (e) { FB.log.push([j[0], String(e)]); if (FB.blocked) break; } FB.st.s.done++; } FB.finishedStats = true; };
  FB.run = async (jobs) => { for (const [tag, url, re] of jobs) { const r = await FB.season(tag, url, re); if (r === "blocked") break; } FB.finished = true; };
  let b = document.getElementById("fcy-fb");
  if (!b) { b = document.createElement("button"); b.id = "fcy-fb"; b.style.cssText = "position:fixed;left:10px;top:10px;z-index:2147483647;padding:14px 20px;background:#ff7a1a;color:#000;font:700 16px sans-serif;border:0;border-radius:8px"; document.body.appendChild(b); }
  b.textContent = "FB 저장";
  b.onclick = async () => { const o = await all(); const s = JSON.stringify({ fb: o }); const bl = new Blob([s], { type: "application/json" }); const a = document.createElement("a"); a.href = URL.createObjectURL(bl); window.__lastName = "fcy39_fb_" + Date.now() + "_" + Object.keys(o).length + ".json"; a.download = window.__lastName; document.body.appendChild(a); a.click(); a.remove(); b.textContent = "FB 저장 (" + Object.keys(o).length + ")"; };
  return "fb ready";
})();
