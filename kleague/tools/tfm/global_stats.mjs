// 전 세계 유료 이적(Transfermarkt 공개 자료)에서 TFM-X의 사전분포(prior)에 쓰는 충분통계량을 만든다.
// 실행: node kleague/tools/tfm/global_stats.mjs > global_stats.json   (Node 22+, 외부 패키지 없음)
//       node kleague/tools/tfm/global_stats.mjs current > players_tm_now.psv
// 자료: https://github.com/dcaribou/transfermarkt-datasets (transfers, players, player_valuations)
// 같은 core()를 브라우저 콘솔에서도 그대로 돌릴 수 있다(2026-12-14 수집본은 그렇게 만들었다).
import { gunzipSync } from "node:zlib";

const BASE = "https://pub-e682421888d945d684bcae8890b0ec20.r2.dev/data/";
// K리그1·2 성인 구단의 Transfermarkt 구단 번호(군 팀 포함)
export const KID = ["6505", "2996", "21459", "6502", "311", "38898", "30925", "39418", "19684", "3535", "35759", "6499", "78388", "3301", "6504",
  "6500", "31622", "46292", "3610", "16696", "2582", "6503", "39429", "31168", "57434", "43177", "35761", "76180", "34998", "72758"];
export const MIL = ["6505", "76180", "34998"]; // 상주·김천 상무, 아산 무궁화, 안산 무궁화(경찰)

export function parseCSV(text) {
  const rows = []; let row = [], f = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true;
    else if (c === ",") { row.push(f); f = ""; }
    else if (c === "\n") { row.push(f); rows.push(row); row = []; f = ""; }
    else if (c !== "\r") f += c;
  }
  if (f.length || row.length) { row.push(f); rows.push(row); }
  const h = rows.shift();
  return { h, rows: rows.filter(x => x.length === h.length) };
}

// 특징 이름. tfm.py의 GFEATS와 순서·정의가 같아야 한다. EXT는 확장 사전모형이 더 쓰는 구단 수준 변수.
export const FEATURES = ["one", "lmv", "a", "a2", "youth", "mom", "mom_na", "dd", "stale", "gk", "def", "mid", "yr"];
export const EXT = ["buy", "buy_na", "sell", "sell_na"];

function solve(A, b) {
  const n = b.length, M = A.map((r, i) => [...r, b[i]]);
  for (let i = 0; i < n; i++) {
    let m = i; for (let k = i + 1; k < n; k++) if (Math.abs(M[k][i]) > Math.abs(M[m][i])) m = k;
    [M[i], M[m]] = [M[m], M[i]];
    const z = M[i][i]; for (let j = i; j <= n; j++) M[i][j] /= z;
    for (let k = 0; k < n; k++) if (k !== i) { const f = M[k][i]; if (f) for (let j = i; j <= n; j++) M[k][j] -= f * M[i][j]; }
  }
  return M.map(r => r[n]);
}
function ols(rows, cols) {
  const p = cols.length, A = Array.from({ length: p }, () => Array(p).fill(0)), b = Array(p).fill(0);
  for (const f of rows) for (let i = 0; i < p; i++) { const xi = f.x[cols[i]]; b[i] += xi * f.y; for (let j = 0; j < p; j++) A[i][j] += xi * f.x[cols[j]]; }
  for (let i = 0; i < p; i++) A[i][i] += 1e-8;
  return solve(A, b);
}

export function core(transfers, players, vals, sampleIds) {
  const KS = new Set(KID), MS = new Set(MIL);
  const day = 864e5, iso = t => new Date(t).toISOString().slice(0, 10);
  const V = new Map();
  for (const r of vals.rows) { if (!V.has(r[0])) V.set(r[0], []); V.get(r[0]).push([r[1], +r[2]]); }
  V.forEach(a => a.sort((x, y) => (x[0] < y[0] ? -1 : 1)));
  const ph = players.h, P = new Map(players.rows.map(r => [r[0], r]));
  const dobI = ph.indexOf("date_of_birth"), posI = ph.indexOf("position");
  // 구단 수준: 매수(매도) 구단이 그 거래일 전에 치른 유료 영입(매각)의 ln(이적료) 중앙값. 2012년부터 센다.
  const byTo = new Map(), byFrom = new Map();
  for (const r of transfers.rows) if (+r[7] > 0 && r[1] >= "2012" && r[1] < "2027") {
    (byTo.get(r[4]) || byTo.set(r[4], []).get(r[4])).push([r[1], Math.log(+r[7])]);
    (byFrom.get(r[3]) || byFrom.set(r[3], []).get(r[3])).push([r[1], Math.log(+r[7])]);
  }
  const prior = (m, id, d) => { const a = (m.get(id) || []).filter(x => x[0] < d).map(x => x[1]).sort((x, y) => x - y); return a.length ? [a.length, a[Math.floor(a.length / 2)]] : [0, null]; };
  const feat = r => {
    const d = r[1], t = Date.parse(d), v = V.get(r[0]) || [], p = P.get(r[0]);
    if (!p || !p[dobI]) return null;
    const age = (t - Date.parse(p[dobI].slice(0, 10))) / (365.25 * day);
    if (!(age > 15 && age < 42)) return null;
    const cut = iso(t - 30 * day), cut12 = iso(t - 365 * day);
    let pre = null, p12 = null, peak = 0;
    for (const x of v) { if (x[0] <= cut) { pre = x; if (x[1] > peak) peak = x[1]; } if (x[0] <= cut12) p12 = x; }
    if (!pre || !(pre[1] > 0)) return null;
    const a = (age - 25) / 5, pos = p[posI], b = prior(byTo, r[4], d)[1], s = prior(byFrom, r[3], d)[1];
    return { y: Math.log(+r[7]), mv: pre[1], year: +d.slice(0, 4),
      x: [1, Math.log(pre[1]) - 13, a, a * a, Math.max(0, 21 - age) / 5, p12 && p12[1] > 0 ? Math.log(pre[1] / p12[1]) : 0, p12 && p12[1] > 0 ? 0 : 1,
        Math.log(pre[1] / peak), Math.min(1095, (t - Date.parse(pre[0])) / day) / 365,
        +(pos === "Goalkeeper"), +(pos === "Defender"), +(pos === "Midfield"), +d.slice(0, 4) - 2022,
        b === null ? 0 : b - 13, +(b === null), s === null ? 0 : s - 13, +(s === null)] };
  };
  const paid = transfers.rows.filter(r => +r[7] > 0 && r[1] >= "2017" && r[1] < "2027");
  // 1) K리그 밖 구단이 판 유료 이적, 직전 시장가 500만 유로 미만: 연도별 X'X, X'y, y'y (기본 사전모형)
  const pool = paid.filter(r => !KS.has(r[3])).map(feat).filter(f => f && f.mv < 5e6);
  const p = FEATURES.length, years = {};
  for (const f of pool) {
    const s = years[f.year] || (years[f.year] = { n: 0, yy: 0, xy: Array(p).fill(0), xx: Array(p * (p + 1) / 2).fill(0) });
    s.n++; s.yy += f.y * f.y;
    for (let i = 0, k = 0; i < p; i++) { s.xy[i] += f.x[i] * f.y; for (let j = i; j < p; j++) s.xx[k++] += f.x[i] * f.x[j]; }
  }
  const r4 = v => +v.toFixed(4);
  for (const s of Object.values(years)) { s.yy = r4(s.yy); s.xy = s.xy.map(r4); s.xx = s.xx.map(r4); }
  // 2) 확장 사전모형: 연도 추세(yr)를 빼고 구단 수준 4개를 더한 16개 변수. 검증 연도마다 그 전 자료만으로 맞춘 계수.
  const cols = [...FEATURES.keys()].filter(i => FEATURES[i] !== "yr").concat(EXT.map((_, i) => p + i)), upto = {};
  for (const v of [2021, 2022, 2023, 2024, 2025, 2026, "all"]) {
    const tr = v === "all" ? pool : pool.filter(f => f.year < v);
    upto[v] = { n: tr.length, coef: ols(tr, cols).map(x => +x.toFixed(5)) };
  }
  const priorExt = { features: FEATURES.filter(n => n !== "yr").concat(EXT), upto };
  // 3) 표본 선수의 군 팀 이력과, 매수·매도 구단의 이전 유료 거래 수준(해당 거래일 이전만)
  const ids = new Set(sampleIds), mil = {}, fmt = ([n, m]) => [n, m === null ? "" : r4(m)];
  for (const r of transfers.rows) if (ids.has(r[0]) && MS.has(r[4])) (mil[r[0]] || (mil[r[0]] = [])).push(r[1]);
  const sample = transfers.rows.filter(r => KS.has(r[3]) && +r[7] > 0 && r[1] >= "2017" && r[1] < "2027")
    .map(r => [r[0], r[1], ...fmt(prior(byTo, r[4], r[1])), ...fmt(prior(byFrom, r[3], r[1])), (mil[r[0]] || []).filter(d => d < r[1]).sort()[0] || ""].join("|"));
  return { features: FEATURES, pool: "non-K sellers, fee>0, 2017-2026, mv_pre30<5e6", n: pool.length, years, sample, priorExt };
}

// 지금 K리그 선수의 시장가 요약(players_tm_now.psv). 기준일 asOf의 30일 전까지 나온 시장가만 쓴다.
export function current(players, vals, asOf = "2027-01-01", season = "2025") {
  const KS = new Set(KID), h = players.h, I = n => h.indexOf(n), day = 864e5, iso = t => new Date(t).toISOString().slice(0, 10);
  const cut = iso(Date.parse(asOf) - 30 * day), cut12 = iso(Date.parse(asOf) - 365 * day), V = new Map();
  for (const r of vals.rows) { if (!V.has(r[0])) V.set(r[0], []); V.get(r[0]).push([r[1], +r[2]]); }
  V.forEach(a => a.sort((x, y) => (x[0] < y[0] ? -1 : 1)));
  const rows = [];
  for (const r of players.rows) {
    if (!KS.has(r[I("current_club_id")]) || r[I("last_season")] !== season || !r[I("date_of_birth")]) continue;
    let pre = null, p12 = null, peak = 0;
    for (const x of V.get(r[0]) || []) { if (x[0] <= cut) { pre = x; if (x[1] > peak) peak = x[1]; } if (x[0] <= cut12) p12 = x; }
    if (!pre || !(pre[1] > 0)) continue;
    rows.push([r[0], r[I("date_of_birth")].slice(0, 10), { Goalkeeper: "G", Defender: "D", Midfield: "M", Attack: "F" }[r[I("position")]] || "?", r[I("current_club_id")],
      pre[1] / 1000, pre[0].slice(2).replace(/-/g, ""), p12 && p12[1] > 0 ? p12[1] / 1000 : "", peak / 1000, r[I("height_in_cm")] || ""]);
  }
  rows.sort((a, b) => a[3] - b[3] || a[0] - b[0]);
  return "id|dob|pos|club_id|mv_k|mv_date|mv12_k|peak_k|height\n" + rows.map(r => r.join("|")).join("\n") + "\n";
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const load = async n => parseCSV(gunzipSync(Buffer.from(await (await fetch(BASE + n + ".csv.gz")).arrayBuffer())).toString("utf8"));
  const [t, p, v] = await Promise.all(["transfers", "players", "player_valuations"].map(load));
  const ids = t.rows.filter(r => KID.includes(r[3]) && +r[7] > 0).map(r => r[0]);
  if (process.argv[2] === "current") process.stdout.write(current(p, v));   // > players_tm_now.psv
  else console.log(JSON.stringify(core(t, p, v, ids)));
}
