/* The regular sample includes K1 final groups. Knockout games never enter the split stats. */
(() => {
"use strict";
const sum = (items, fn) => items.reduce((s, x) => s + fn(x), 0);
const points = diff => diff > 0 ? 3 : diff < 0 ? 0 : 1;
const matches = window.KLMatches.map(([league, game, round, date, home, away, crowd, raw, video, fh, fa]) => {
  const scores = [0, 0];
  const goals = raw.map(([side, half, minute, kind, name]) => {
    scores[side]++;
    const limit = half <= 2 ? 45 : 15, start = [0, 0, 45, 90, 105][half];
    const clock = half >= 3 ? `연장 ${half === 3 ? "전" : "후"}반 ${minute}분` :
      `${start + Math.min(minute, limit)}${minute > limit ? "+" + (minute - limit) : ""}분`;
    return {side, half, minute, name, kind, clock, score:scores.join("–"),
      bin: (half - 1) * 3 + Math.min(2, Math.floor(minute / 15))};
  });
  return {league, game, round, date, home, away, crowd, goals, scores, video, forms:[fh, fa], regular:!!fh};
});
function teamGame(m, id) {
  const side = +(m.away === id);
  const gf = m.scores[side], ga = m.scores[1 - side], pts = points(gf - ga);
  let at75 = 0, at90 = 0, diff = 0, led = false, trailed = false;
  for (const g of m.goals) {
    diff += g.side === side ? 1 : -1;
    if (g.half === 1 || g.minute < 30) at75 = diff;
    if (g.half === 1 || g.minute < 45) at90 = diff;
    led ||= diff > 0;
    trailed ||= diff < 0;
  }
  const first = m.goals.length ? (m.goals[0].side === side ? 1 : -1) : 0;
  return {m, side, gf, ga, pts, first, led, trailed, delta:pts - points(at75), added:pts - points(at90)};
}
const record = rows => ({
  games:rows.length, pts:sum(rows,x=>x.pts), gf:sum(rows,x=>x.gf), ga:sum(rows,x=>x.ga),
  w:sum(rows,x=>x.pts===3), d:sum(rows,x=>x.pts===1), l:sum(rows,x=>x.pts===0)
});
function describe(team) {
  const id = team.id;
  const rows = matches.filter(m=>m.regular && (m.home===id || m.away===id)).map(m=>teamGame(m,id));
  const subset = f => record(rows.filter(f));
  const bins = Array.from({length:6},()=>[0,0]);
  let subs = 0;
  for (const x of rows) {
    for (const g of x.m.goals) {
      bins[g.bin][+(g.side !== x.side)]++;
      if (g.side === x.side && g.kind === "s") subs++;
    }
  }
  return {team, rows, bins, subs, home:subset(x=>!x.side), away:subset(x=>x.side),
    first:subset(x=>x.first===1), behind:subset(x=>x.first===-1),
    narrow:subset(x=>Math.abs(x.gf-x.ga)===1),
    cs:sum(rows,x=>!x.ga), blank:sum(rows,x=>!x.gf), draw0:sum(rows,x=>!x.gf&&!x.ga),
    crowd:sum(rows,x=>!x.side ? x.m.crowd : 0),
    gained:sum(rows,x=>x.trailed ? x.pts : 0), lost:sum(rows,x=>x.led ? 3 - x.pts : 0),
    late:sum(rows,x=>x.delta), added:sum(rows,x=>x.added),
    early:record(rows.slice(0,rows.length/2)), end:record(rows.slice(rows.length/2)),
    quarters:[0,1,2,3].map(i=>record(rows.slice(Math.round(i*rows.length/4),Math.round((i+1)*rows.length/4))))};
}
const clubs = Object.fromEntries(window.KL.teams.map(t=>[t.id,describe(t)]));
window.KLSeason = {matches, clubs, sum, record};
})();
