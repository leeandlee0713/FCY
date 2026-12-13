/* SofaScore 경기별 라인업 집계기. www.sofascore.com 페이지 안에서 실행한다(같은 출처의 /api/v1).
   대회 시즌의 종료 경기 전부를 돌며 경기별 선발·교체 투입·출전 분을 선수×구단×단계로 합산한다.
   - 선발: lineups의 substitute=false
   - 교체 투입: substitute=true 이고 실제 출전(분>0 또는 경기 기록 필드 3개 이상). 애매하면 incidents의 교체 기록으로 확정
   - 출전 분: 경기별 statistics.minutesPlayed (SofaScore 원값). 출전했는데 분이 없으면 그 선수의 분은 미확인으로 센다
   - 라인업이 없는 경기는 missing으로 남기고 그 경기 두 팀 선수의 합계는 부분 수집이 된다
   사용: FCY.run([{tag, ut, s}], {conc}) → FCY.status() → FCY.take(tag)
*/
(() => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const S = (window.FCY = window.FCY || { jobs: {}, done: {}, log: [] });
  let req = 0;
  async function J(u, tries = 6) {
    for (let i = 0; i < tries; i++) {
      req++;
      await sleep(120);
      let r;
      try { r = await fetch(u); } catch (e) { await sleep(1500 * (i + 1)); continue; }
      if (r.status === 200) return r.json();
      if (r.status === 404) return null;
      await sleep((r.status === 429 || r.status === 403 ? 8000 : 1500) * (i + 1));
    }
    throw new Error("fetch failed " + u);
  }
  async function pool(items, n, fn) {
    let i = 0;
    const w = async () => { while (i < items.length) { const k = i++; await fn(items[k], k); } };
    await Promise.all(Array.from({ length: n }, w));
  }
  async function season(job, conc) {
    const { ut, s, tag } = job;
    const st = (S.jobs[tag] = { tag, ut, s, phase: "events", n: 0, done: 0, t0: Date.now() });
    const events = [];
    for (let p = 0; p < 200; p++) {
      const d = await J(`/api/v1/unique-tournament/${ut}/season/${s}/events/last/${p}`);
      if (!d) break;
      events.push(...d.events);
      if (!d.hasNextPage) break;
    }
    const seen = new Set();
    const evs = events.filter((e) => !seen.has(e.id) && seen.add(e.id));
    st.n = evs.length;
    st.phase = "lineups";
    const agg = new Map(); // pid|tid|stage → [starts, subs, minutes, minutesMissing, apps]
    const players = {}, teams = {}, stages = {}, evOut = [], anomalies = [];
    const stageOf = (e) => `${e.tournament?.name || ""}|${e.roundInfo?.name || (e.roundInfo?.cupRoundType ? "cup" : "R")}`;
    await pool(evs, conc, async (e) => {
      const stage = stageOf(e);
      const type = e.status?.type;
      const g = (stages[stage] = stages[stage] || { finished: 0, other: 0, missing: 0, rounds: new Set() });
      g.rounds.add(e.roundInfo?.round);
      teams[e.homeTeam.id] = e.homeTeam.name;
      teams[e.awayTeam.id] = e.awayTeam.name;
      const base = [e.id, stage, e.startTimestamp, e.homeTeam.id, e.awayTeam.id, e.homeScore?.current ?? null, e.awayScore?.current ?? null, e.status?.code, e.roundInfo?.round ?? null];
      if (type !== "finished") { g.other++; evOut.push([...base, "nf"]); st.done++; return; }
      g.finished++;
      const L = await J(`/api/v1/event/${e.id}/lineups`);
      if (!L || !L.home || !L.away || !L.home.players?.length || !L.away.players?.length) {
        g.missing++; evOut.push([...base, "nolineup"]); st.done++; return;
      }
      let inc = null;
      const sides = [["home", e.homeTeam.id], ["away", e.awayTeam.id]];
      const starters = [0, 0];
      for (let si = 0; si < 2; si++) {
        const [side, tid] = sides[si];
        for (const x of L[side].players) {
          const pid = x.player.id;
          players[pid] = players[pid] || [x.player.name, x.player.dateOfBirthTimestamp ?? null];
          const stt = x.statistics || {};
          const nkeys = Object.keys(stt).length;
          const min = typeof stt.minutesPlayed === "number" ? stt.minutesPlayed : null;
          let start = !x.substitute, sub = false;
          if (x.substitute) {
            if (min > 0 || nkeys > 3) sub = true;
            else if (nkeys > 2 || min === 0) {
              // 애매: 교체 기록으로 확정
              inc = inc || (await J(`/api/v1/event/${e.id}/incidents`)) || { incidents: [] };
              sub = inc.incidents.some((i) => i.incidentType === "substitution" && i.playerIn?.id === pid);
              anomalies.push([e.id, pid, "ambiguous-sub", sub]);
            }
          }
          if (start) starters[si]++;
          if (!start && !sub) continue;
          const k = `${pid}|${tid}|${stage}`;
          const a = agg.get(k) || [0, 0, 0, 0, 0];
          if (start) a[0]++; else a[1]++;
          a[4]++;
          if (min === null) a[3]++; else a[2] += min;
          agg.set(k, a);
        }
      }
      if (starters[0] !== 11 || starters[1] !== 11) anomalies.push([e.id, null, "starters", starters]);
      evOut.push([...base, L.confirmed ? "ok" : "unconfirmed", starters[0], starters[1], L.home.formation || null, L.away.formation || null]);
      st.done++;
    });
    for (const g of Object.values(stages)) g.rounds = [...g.rounds].filter((x) => x != null).sort((a, b) => a - b);
    const rows = [...agg].map(([k, a]) => { const [pid, tid, stage] = k.split("|"); return [+pid, +tid, k.slice(pid.length + tid.length + 2), ...a]; });
    S.done[tag] = { tag, ut, s, retrieved: new Date().toISOString(), stages, teams, players, rows, events: evOut, anomalies, requests: req };
    st.phase = "done";
    st.t1 = Date.now();
  }
  S.worker = (conc = 8) => { (async () => { S.workers = (S.workers || 0) + 1; while (S.queue && S.queue.length) { const j = S.queue.shift(); try { await season(j, conc); } catch (e) { S.jobs[j.tag] = { ...(S.jobs[j.tag] || {}), phase: "error", error: String(e) }; S.log.push([j.tag, String(e)]); } } S.workers--; })(); return "worker"; };
  S.run = (jobs, opt = {}) => {
    const conc = opt.conc || 6;
    S.queue = (S.queue || []).concat(jobs);
    if (S.running) return "queued " + S.queue.length;
    S.running = true;
    (async () => {
      while (S.queue.length) {
        const j = S.queue.shift();
        try { await season(j, conc); } catch (e) { S.jobs[j.tag] = { ...(S.jobs[j.tag] || {}), phase: "error", error: String(e) }; S.log.push([j.tag, String(e)]); }
      }
      S.running = false;
    })();
    return "started " + S.queue.length;
  };
  S.status = () => ({ running: S.running, queue: S.queue?.map((j) => j.tag), req, jobs: Object.values(S.jobs).map((j) => `${j.tag}:${j.phase}:${j.done}/${j.n}${j.error ? " " + j.error : ""}`) });
  S.take = (tags) => { const o = {}; for (const t of tags) { o[t] = S.done[t]; } return JSON.stringify(o); };
  S.drop = (tags) => { for (const t of tags) delete S.done[t]; return Object.keys(S.done); };
  return "collector ready";
})();
