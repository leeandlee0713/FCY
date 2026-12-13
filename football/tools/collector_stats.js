// SofaScore 시즌 통계 기반 수집기(요청 절약형). 시즌마다
//  1) 경기 목록(events/last) → 단계·상태·대진
//  2) 시즌 선수 통계(statistics: appearances·matchesStarted·minutesPlayed, 선수·구단별)
//  3) 정규 외 단계 경기의 라인업(정규에서 빼기 위해)
// 를 받는다. 정규 여부 판정은 convert 단계(Python)에서 다시 한다. 여기서는 EXC(리그별 정규 외 규칙)로 라인업을 받을 경기만 고른다.
(() => {
  const sl = (ms) => new Promise((r) => setTimeout(r, ms));
  const S = (window.FC2 = window.FC2 || { done: {}, log: [], jobs: {} });
  let req = 0;
  async function J(u, tries = 5) {
    for (let i = 0; i < tries; i++) {
      req++;
      await sl(900);
      if (S.blocked) throw new Error("BLOCKED");
      let r;
      try { r = await fetch(u); } catch (e) { await sl(3000 * (i + 1)); continue; }
      if (r.status === 200) return r.json();
      if (r.status === 404) return null;
      if (r.status === 403) { const t = await r.text(); if (t.includes("challenge")) { S.blocked = true; throw new Error("BLOCKED"); } }
      await sl(10000 * (i + 1));
    }
    throw new Error("fetch failed " + u);
  }
  const DEF = "play[- ]?offs?|playoff|relegation/promotion|promotion/relegation|qualification|liguilla|reclasificaci|repechaje|play[- ]?in|finals?$|championship playoff";
  S.EXC = {"BEL1": "championship round|champions' play[- ]?off|europe|relegation|play[- ]?off", "GRE1": "play[- ]?off|playout|relegation|championship round|europa|conference", "BRA3": "group|play[- ]?off|final", "COL1": "group|play[- ]?off|championship|final$", "VEN1": "group|main round|play[- ]?off|final"};
  const isReg = (key, stage) => { const [sub, rnd] = stage.split("|"); if (rnd !== "R") return false; return !new RegExp(S.EXC[key] || DEF, "i").test(sub); };
  async function season(job) {
    const { ut, s, tag } = job; const key = tag.split("|")[0];
    const st = (S.jobs[tag] = { tag, phase: "events", n: 0, done: 0 });
    const events = [];
    for (let p = 0; p < 200; p++) { const d = await J(`/api/v1/unique-tournament/${ut}/season/${s}/events/last/${p}`); if (!d) break; events.push(...d.events); if (!d.hasNextPage) break; }
    const seen = new Set();
    const evs = events.filter((e) => !seen.has(e.id) && seen.add(e.id)).map((e) => [e.id, `${e.tournament?.name || ""}|${e.roundInfo?.name || (e.roundInfo?.cupRoundType ? "cup" : "R")}`, e.startTimestamp, e.homeTeam.id, e.awayTeam.id, e.homeScore?.current ?? null, e.awayScore?.current ?? null, e.status?.code, e.roundInfo?.round ?? null, e.status?.type === "finished" ? "fin" : "nf", e.homeTeam.name, e.awayTeam.name]);
    st.phase = "stats";
    const stats = []; let pages = 1;
    for (let p = 0; p < pages && p < 80; p++) {
      const d = await J(`/api/v1/unique-tournament/${ut}/season/${s}/statistics?limit=100&offset=${p * 100}&order=-minutesPlayed&accumulation=total&fields=minutesPlayed%2Cappearances%2CmatchesStarted`);
      if (!d) break; pages = d.pages || 1;
      for (const x of d.results) stats.push([x.player.id, x.player.name, x.team?.id ?? null, x.team?.name ?? null, x.appearances ?? null, x.matchesStarted ?? null, x.minutesPlayed ?? null]);
    }
    st.phase = "nonreg";
    const non = evs.filter((e) => e[9] === "fin" && !isReg(key, e[1]));
    st.n = non.length;
    const nonRows = []; const players = {};
    for (const e of non) {
      const L = await J(`/api/v1/event/${e[0]}/lineups`);
      if (!L || !L.home?.players?.length || !L.away?.players?.length) { nonRows.push([e[0], null]); st.done++; continue; }
      const ps = [];
      for (const [side, tid] of [["home", e[3]], ["away", e[4]]]) for (const x of L[side].players) {
        const stt = x.statistics || {}; const nk = Object.keys(stt).length; const min = typeof stt.minutesPlayed === "number" ? stt.minutesPlayed : null;
        const start = !x.substitute; const sub = x.substitute && (min > 0 || nk > 2 || min === 0);
        if (!start && !sub) continue;
        players[x.player.id] = [x.player.name, x.player.dateOfBirthTimestamp ?? null];
        ps.push([x.player.id, tid, start ? 1 : 0, min]);
      }
      nonRows.push([e[0], ps]); st.done++;
    }
    FCY.done[tag] = { tag, ut, s, kind: "stats", anomalies: [], retrieved: new Date().toISOString(), events: evs, stats, nonreg: nonRows, players, requests: req };
    await FCYDB.put(tag, FCY.done[tag]); st.phase = "done";
  }
  S.worker = () => { (async () => { S.workers = (S.workers || 0) + 1; while (S.queue && S.queue.length) { const j = S.queue.shift(); localStorage.setItem("fcy39_q2", JSON.stringify(S.queue.concat([j]))); try { await season(j); } catch (e) { if (S.blocked) { S.queue.unshift(j); break; } S.log.push([j.tag, String(e)]); } } S.workers--; localStorage.setItem("fcy39_q2", JSON.stringify(S.queue)); })(); return "worker"; };
  S.status = () => ({ req, q: S.queue?.length, blocked: !!S.blocked, jobs: Object.values(S.jobs).map((j) => `${j.tag}:${j.phase}:${j.done}/${j.n}`), log: S.log.slice(-3) });
  return "fc2 ready";
})();
