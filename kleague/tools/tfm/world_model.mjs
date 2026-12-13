// TFM-X 전 세계판: K리그 구단이 끼지 않은 전 세계 유료 이적으로 맞춘 이적료 모델.
// 실행: node kleague/tools/tfm/world_model.mjs            (Node 22+, 외부 패키지 없음. world_model.json·global_k_predictions.psv를 쓴다)
//       node kleague/tools/tfm/world_model.mjs --dir <폴더>  (transfers.csv.gz 등 5개 파일을 내려받아 둔 폴더에서 읽는다)
//       --gbm 을 붙이면 비선형 비교(히스토그램 그래디언트 부스팅)도 돌린다.
// 자료: https://github.com/dcaribou/transfermarkt-datasets (transfers, players, player_valuations, clubs, appearances)
// world()는 순수 함수라 브라우저 콘솔에서도 그대로 돈다(2026-12-14 수치는 그렇게 계산해 옮겨 적었다).
import { gunzipSync } from "node:zlib";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { parseCSV, KID } from "./global_stats.mjs";

const BASE = "https://pub-e682421888d945d684bcae8890b0ec20.r2.dev/data/";

// 변수 이름. 값이 없으면 0으로 두고 *_na 표시를 켠다. 모두 이적일 전에 알 수 있는 값만 쓴다.
export const NAMES = ["one", "lmv", "lmv2", "a", "a2", "youth", "old", "mom", "mom_na", "mom24", "mom24_na", "dd", "stale", "lnval",
  "gk", "cb", "fb", "dm", "cm", "am", "wg", "ht", "ht_na", "left", "min12", "min12sq", "min6", "ga90", "ga90_att", "app_na", "min24",
  "buy", "buy_na", "lbuyn", "buyprem", "buymax", "sell", "sell_na", "lselln", "sellprem", "blg", "blg_na", "blgprem", "slg", "slg_na", "slgprem",
  "samelg", "xborder", "winter", "yr", "heat", "natprem", "lpf", "pf_na", "pf_yrs", "tenure", "tenure_na", "npaid", "wasloan", "flip",
  "dmt", "mvt_na", "lmv_a", "lmv_buy", "lmv_sell", "lmv_min", "backloan"];
// 최종 식의 변수. 연도 추세(yr)와 전년도 시장 과열(heat)은 시간순 검증에서 오차를 키워서 뺐다.
// STRICT는 이적일 기준 최신 시장가(dmt)를 빼고 30일 전 시장가만 쓴 판.
export const STRICT = NAMES.filter(n => !["yr", "heat", "dmt", "mvt_na"].includes(n));
export const FINAL = [...STRICT, "dmt", "mvt_na"];
export const OPT = { lam: 10, half: 3, huber: 0.7, iters: 4 };   // 능형 벌점, 최근 가중 반감기(년), 후버 한계, 반복 횟수
export const VAL_YEARS = [2021, 2022, 2023, 2024, 2025, 2026];

// 출전 기록(appearances.csv)을 선수별·월별 [분, 득점, 도움, 경기]로 줄인다.
export function monthly(text) {
  const out = new Map(); let i = text.indexOf("\n");
  const h = text.slice(0, i).replace(/"/g, "").replace(/\r/g, "").split(",");
  const iP = h.indexOf("player_id"), iD = h.indexOf("date"), iG = h.indexOf("goals"), iA = h.indexOf("assists"), iM = h.indexOf("minutes_played");
  while (i < text.length) {
    let j = text.indexOf("\n", i + 1); if (j < 0) j = text.length;
    const c = text.slice(i + 1, j).replace(/"/g, "").split(","); i = j;
    if (c.length < h.length) continue;
    const id = c[iP], mon = c[iD].slice(0, 7);
    let m = out.get(id); if (!m) out.set(id, m = {});
    const e = m[mon] || (m[mon] = [0, 0, 0, 0]);
    e[0] += +c[iM] || 0; e[1] += +c[iG] || 0; e[2] += +c[iA] || 0; e[3]++;
  }
  return out;
}

// 유료 이적마다 변수 벡터를 만든다. rows = K리그 구단이 끼지 않은 거래, krows = 낀 거래(적합에는 쓰지 않는다).
// 구단·리그·국적 수준은 그 거래일보다 앞선 비K리그 유료 이적만으로 센다(같은 날 거래끼리도 서로 보지 않는다).
export function build(T0, players, vals, clubs, apps, opt = {}) {
  const cut = opt.cut ?? 30, minYear = opt.minYear ?? 2013, win = 5 * 365;
  const N = NAMES, ix = Object.fromEntries(N.map((n, i) => [n, i]));
  const day = s => Date.parse(s.slice(0, 10) + "T00:00:00Z") / 864e5;
  const iso = n => new Date(n * 864e5).toISOString().slice(0, 10);
  const clip = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const pH = players.h, iDob = pH.indexOf("date_of_birth"), iSub = pH.indexOf("sub_position"), iPos = pH.indexOf("position"), iFoot = pH.indexOf("foot"),
    iHt = pH.indexOf("height_in_cm"), iNat = pH.indexOf("country_of_citizenship");
  const KS = new Set(KID), P = new Map(players.rows.map(r => [r[0], r]));
  const V = new Map();
  for (const r of vals.rows) { if (!V.has(r[0])) V.set(r[0], []); V.get(r[0]).push([r[1], +r[2]]); }
  V.forEach(a => a.sort((x, y) => (x[0] < y[0] ? -1 : 1)));
  const clubLg = new Map(clubs.rows.map(r => [r[0], r[clubs.h.indexOf("domestic_competition_id")]]));
  const T = T0.rows.filter(r => r[1] && r[1] <= "2026-12-31" && r[1] >= "1995")
    .map(r => ({ id: r[0], d: r[1].slice(0, 10), from: r[3], to: r[4], fee: +r[7] || 0, mvt: +r[8] || 0 })).sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0));
  const clubBuy = new Map(), clubSell = new Map(), lgBuy = new Map(), lgSell = new Map(), natAgg = new Map(), yrAgg = new Map(), hist = new Map();
  const push = (m, k, v) => { let a = m.get(k); if (!a) m.set(k, a = []); a.push(v); };
  const addY = (m, k, y, lf, pr) => { let a = m.get(k); if (!a) m.set(k, a = new Map()); let b = a.get(y); if (!b) a.set(y, b = [0, 0, 0, 0]); b[0]++; b[1] += lf; if (pr === pr) { b[2]++; b[3] += pr; } };
  const sumY = (m, k, y, span) => { const a = m.get(k); const o = [0, 0, 0, 0]; if (a) for (let v = y - span; v < y; v++) { const b = a.get(v); if (b) for (let i = 0; i < 4; i++) o[i] += b[i]; } return o; };
  // 구단의 최근 5년 유료 거래: 건수, ln(이적료) 중앙값·최댓값, 시장가 대비 웃돈(5건 축소)
  const cstat = (arr, dn) => { const fs = []; let ps = 0, pn = 0; if (arr) for (const e of arr) if (e[0] >= dn - win) { fs.push(e[1]); if (e[2] === e[2]) { ps += e[2]; pn++; } } fs.sort((a, b) => a - b); return { n: fs.length, med: fs.length ? fs[fs.length >> 1] : null, max: fs.length ? fs[fs.length - 1] : null, prem: ps / (pn + 5) }; };
  const mvAt = (id, dstr) => { const a = V.get(id); if (!a) return null; let last = null, peak = 0, n = 0; for (const e of a) { if (e[0] > dstr) break; if (e[1] > 0) { last = e; n++; if (e[1] > peak) peak = e[1]; } } return last ? { mv: last[1], date: last[0], peak, n } : null; };
  const rows = [], krows = []; let i = 0; const stats = { paid: 0, noDob: 0, noMv: 0 };
  while (i < T.length) {
    let j = i; while (j < T.length && T[j].d === T[i].d) j++;
    const d = T[i].d, dn = day(d), year = +d.slice(0, 4), mon = +d.slice(5, 7);
    const pend = [];
    for (let q = i; q < j; q++) {
      const t = T[q]; const isK = KS.has(t.from) || KS.has(t.to);
      let lf = null, prem = NaN;
      if (t.fee > 0) {
        lf = Math.log(t.fee); const p = P.get(t.id); const v0 = mvAt(t.id, iso(dn - cut));
        if (v0) prem = clip(lf - Math.log(v0.mv), -3, 3);
        if (year >= minYear) {
          stats.paid++;
          if (!p || !p[iDob]) stats.noDob++; else if (!v0) stats.noMv++; else {
            const x = new Float64Array(N.length); const S = (k, v) => { x[ix[k]] = v; };
            const age = (dn - day(p[iDob])) / 365.25, lmv = Math.log(v0.mv) - 13, a = (age - 25) / 5;
            S("one", 1); S("lmv", lmv); S("lmv2", lmv * lmv); S("a", a); S("a2", a * a); S("youth", Math.max(0, (21 - age) / 5)); S("old", Math.max(0, (age - 30) / 5));
            const v12 = mvAt(t.id, iso(dn - cut - 365)), v24 = mvAt(t.id, iso(dn - cut - 730));
            if (v12) S("mom", clip(Math.log(v0.mv / v12.mv), -2, 2)); else S("mom_na", 1);
            if (v24) S("mom24", clip(Math.log(v0.mv / v24.mv), -3, 3)); else S("mom24_na", 1);
            S("dd", clip(Math.log(v0.peak / v0.mv), 0, 4)); S("stale", clip((dn - day(v0.date)) / 365, 0, 3)); S("lnval", Math.log(v0.n));
            const sub = p[iSub] || "", pos = p[iPos] || "";
            const g = pos === "Goalkeeper" ? "gk" : sub === "Centre-Back" ? "cb" : (sub === "Left-Back" || sub === "Right-Back") ? "fb" : sub === "Defensive Midfield" ? "dm"
              : sub === "Central Midfield" ? "cm" : sub === "Attacking Midfield" ? "am"
              : (sub === "Left Winger" || sub === "Right Winger" || sub === "Left Midfield" || sub === "Right Midfield") ? "wg" : pos === "Defender" ? "cb" : pos === "Midfield" ? "cm" : "st";
            if (g !== "st") S(g, 1);
            const h = +p[iHt]; if (h > 150) S("ht", (h - 182) / 10); else S("ht_na", 1); if (p[iFoot] === "left") S("left", 1);
            // 이적한 달을 뺀 직전 12개월·그 전 12개월의 출전(자료가 다루는 대회만)
            const am = apps.get(t.id); let m12 = 0, m6 = 0, m24 = 0, ga = 0;
            if (am) { let yy = year, mm = mon; for (let k = 1; k <= 24; k++) { mm--; if (mm < 1) { mm = 12; yy--; } const e = am[yy + "-" + (mm < 10 ? "0" : "") + mm]; if (e) { if (k <= 12) { m12 += e[0]; ga += e[1] + e[2]; if (k <= 6) m6 += e[0]; } else m24 += e[0]; } } }
            if (m12 + m24 === 0) S("app_na", 1); else { S("min12", Math.min(5, m12 / 1000)); S("min12sq", Math.min(5, m12 / 1000) ** 2); S("min6", m6 / 1000); S("min24", Math.min(5, m24 / 1000)); const r = ga * 90 / (m12 + 450); S("ga90", r); if (g === "st" || g === "wg" || g === "am") S("ga90_att", r); }
            const cb = cstat(clubBuy.get(t.to), dn), cs = cstat(clubSell.get(t.from), dn);
            if (cb.n) { S("buy", cb.med - 13); S("buymax", cb.max - 13); } else S("buy_na", 1); S("lbuyn", Math.log(1 + cb.n)); S("buyprem", cb.prem);
            if (cs.n) S("sell", cs.med - 13); else S("sell_na", 1); S("lselln", Math.log(1 + cs.n)); S("sellprem", cs.prem);
            // 리그 수준: 직전 3개 연도에 그 리그 구단이 치른 유료 영입(매각)의 평균 ln(이적료)와 웃돈
            const bl = clubLg.get(t.to) || "", sl = clubLg.get(t.from) || "";
            const lb = bl ? sumY(lgBuy, bl, year, 3) : [0, 0, 0, 0], ls = sl ? sumY(lgSell, sl, year, 3) : [0, 0, 0, 0];
            if (lb[0] >= 10) { S("blg", lb[1] / lb[0] - 13); S("blgprem", lb[3] / (lb[2] + 20)); } else S("blg_na", 1);
            if (ls[0] >= 10) { S("slg", ls[1] / ls[0] - 13); S("slgprem", ls[3] / (ls[2] + 20)); } else S("slg_na", 1);
            if (bl && sl) S(bl === sl ? "samelg" : "xborder", 1);
            if (mon <= 3 || mon >= 11) S("winter", 1); S("yr", year - 2022);
            const ya = yrAgg.get(year - 1); if (ya && ya[2]) S("heat", ya[3] / ya[2]);
            const nat = p[iNat] || ""; if (nat) { const na = sumY(natAgg, nat, year, 5); S("natprem", na[3] / (na[2] + 20)); }
            // 선수 이력: 직전 유료 이적료, 매도 구단 재직 기간, 임대 후 완전 영입, 임대 복귀 직후
            const hs = hist.get(t.id) || []; let pf = null, np = 0, ten = null, last = null, wl = 0;
            for (const e of hs) { if (e.fee > 0) { pf = e; np++; if (e.to !== t.from) ten = null; } if (e.to === t.from) { if (!ten) ten = e; last = e; } if (e.to === t.to && dn - e.dn <= 730) wl = 1; }
            if (pf) { S("lpf", Math.log(pf.fee) - 13); S("pf_yrs", Math.min(8, (dn - pf.dn) / 365)); } else S("pf_na", 1);
            if (ten) { S("tenure", Math.min(6, (dn - ten.dn) / 365)); if (dn - ten.dn <= 400) S("flip", 1); if (last !== ten && dn - last.dn <= 400) S("backloan", 1); } else S("tenure_na", 1);
            S("npaid", Math.min(5, np)); S("wasloan", wl);
            if (t.mvt > 0) S("dmt", clip(Math.log(t.mvt / v0.mv), -1.5, 1.5)); else S("mvt_na", 1);
            S("lmv_a", lmv * a); S("lmv_buy", lmv * x[ix.buy]); S("lmv_sell", lmv * x[ix.sell]); S("lmv_min", lmv * x[ix.min12]);
            (isK ? krows : rows).push({ y: lf, year, id: t.id, date: d, mv: v0.mv, mvt: t.mvt, k: isK, from: t.from, to: t.to, age: +age.toFixed(2), g, x });
          }
        }
      }
      pend.push([t, isK, lf, prem]);
    }
    for (const [t, isK, lf, prem] of pend) {
      push(hist, t.id, { dn, from: t.from, to: t.to, fee: t.fee });
      if (lf !== null && !isK) {
        push(clubBuy, t.to, [dn, lf, prem]); push(clubSell, t.from, [dn, lf, prem]);
        const bl = clubLg.get(t.to), sl = clubLg.get(t.from); if (bl) addY(lgBuy, bl, year, lf, prem); if (sl) addY(lgSell, sl, year, lf, prem);
        const p = P.get(t.id); if (p && p[iNat]) addY(natAgg, p[iNat], year, lf, prem);
        let b = yrAgg.get(year); if (!b) yrAgg.set(year, b = [0, 0, 0, 0]); b[0]++; b[1] += lf; if (prem === prem) { b[2]++; b[3] += prem; }
      }
    }
    i = j;
  }
  return { rows, krows, stats };
}

export function solve(A, b) {
  const n = b.length, M = A.map((r, i) => [...r, b[i]]);
  for (let i = 0; i < n; i++) {
    let m = i; for (let k = i + 1; k < n; k++) if (Math.abs(M[k][i]) > Math.abs(M[m][i])) m = k;
    [M[i], M[m]] = [M[m], M[i]];
    const z = M[i][i]; for (let j = i; j <= n; j++) M[i][j] /= z;
    for (let k = 0; k < n; k++) if (k !== i) { const f = M[k][i]; if (f) for (let j = i; j <= n; j++) M[k][j] -= f * M[i][j]; }
  }
  return M.map(r => r[n]);
}
// 가중 능형 회귀(절편에는 벌점 없음)
function wfit(rows, cols, lam, w) {
  const p = cols.length, A = Array.from({ length: p }, () => new Float64Array(p)), b = new Float64Array(p);
  for (let r = 0; r < rows.length; r++) { const f = rows[r], x = f.x, wr = w ? w[r] : 1; if (!wr) continue; for (let i = 0; i < p; i++) { const xi = x[cols[i]] * wr; if (!xi) continue; b[i] += xi * f.y; const Ai = A[i]; for (let j = 0; j < p; j++) Ai[j] += xi * x[cols[j]]; } }
  for (let i = 1; i < p; i++) A[i][i] += lam; A[0][0] += 1e-9; return solve(A.map(r => [...r]), [...b]);
}
// 최근 거래에 가중(반감기 half년)하고 후버 손실로 반복 재가중한 능형 회귀. 돌려주는 함수에 coef가 붙는다.
export function rfit(rows, names, o = OPT) {
  const cols = names.map(n => NAMES.indexOf(n)); const { lam = 10, half = 0, huber = 0, iters = 4 } = o; const ymax = Math.max(...rows.map(r => r.year));
  const w0 = rows.map(r => (half ? Math.pow(0.5, (ymax - r.year) / half) : 1)); let c = wfit(rows, cols, lam, w0);
  const pr = (c, f) => { let s = 0; for (let i = 0; i < cols.length; i++) s += f.x[cols[i]] * c[i]; return s; };
  if (huber) for (let it = 0; it < iters; it++) { const w = rows.map((f, i) => { const e = Math.abs(f.y - pr(c, f)); return w0[i] * (e <= huber ? 1 : huber / e); }); c = wfit(rows, cols, lam, w); }
  const f = r => pr(c, r); f.coef = c; return f;
}

// 비선형 비교용 히스토그램 그래디언트 부스팅
export function gbm(rows, names, o = {}) {
  const cols = names.map(n => NAMES.indexOf(n)); const { trees = 400, depth = 5, lr = 0.05, minLeaf = 20, bins = 32, sub = 0.8, l2 = 1, seed = 1 } = o; const n = rows.length, p = cols.length;
  let s = seed; const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
  const thr = cols.map(c => { const v = Float64Array.from(rows, r => r.x[c]).sort(); const t = []; for (let b = 1; b < bins; b++) { const q = v[Math.floor(n * b / bins)]; if (!t.length || q > t[t.length - 1]) t.push(q); } return t; });
  const binOf = (j, val) => { const t = thr[j]; let lo = 0, hi = t.length; while (lo < hi) { const m = (lo + hi) >> 1; if (val > t[m]) lo = m + 1; else hi = m; } return lo; };
  const Bn = cols.map((c, j) => Uint8Array.from(rows, r => binOf(j, r.x[c])));
  const y = Float64Array.from(rows, r => r.y); let base = 0; for (const v of y) base += v; base /= n; const F = new Float64Array(n).fill(base); const T = [];
  for (let t = 0; t < trees; t++) {
    const g = new Float64Array(n); for (let i = 0; i < n; i++) g[i] = y[i] - F[i];
    const idx = []; for (let i = 0; i < n; i++) if (rnd() < sub) idx.push(i);
    const grow = (ixs, d) => {
      let G = 0; for (const i of ixs) G += g[i]; const N = ixs.length; const node = { v: lr * G / (N + l2) };
      if (d >= depth || N < 2 * minLeaf) return node; let best = 0, bj = -1, bb = -1; const parent = G * G / (N + l2);
      for (let j = 0; j < p; j++) { const nb = thr[j].length + 1; if (nb < 2) continue; const hs = new Float64Array(nb), hc = new Int32Array(nb), Bj = Bn[j]; for (const i of ixs) { const b = Bj[i]; hs[b] += g[i]; hc[b]++; }
        let gl = 0, nl = 0; for (let b = 0; b < nb - 1; b++) { gl += hs[b]; nl += hc[b]; const nr = N - nl; if (nl < minLeaf || nr < minLeaf) continue; const gain = gl * gl / (nl + l2) + (G - gl) * (G - gl) / (nr + l2) - parent; if (gain > best) { best = gain; bj = j; bb = b; } } }
      if (bj < 0) return node; const L = [], R = [], Bj = Bn[bj]; for (const i of ixs) (Bj[i] <= bb ? L : R).push(i); node.j = bj; node.b = bb; node.l = grow(L, d + 1); node.r = grow(R, d + 1); return node;
    };
    const root = grow(idx, 0); T.push(root); for (let i = 0; i < n; i++) { let nd = root; while (nd.j !== undefined) nd = Bn[nd.j][i] <= nd.b ? nd.l : nd.r; F[i] += nd.v; }
  }
  return f => { let v = base; for (const root of T) { let nd = root; while (nd.j !== undefined) nd = binOf(nd.j, f.x[cols[nd.j]]) <= nd.b ? nd.l : nd.r; v += nd.v; } return v; };
}

const r4 = v => +v.toFixed(4);
export function metrics(e, y, base) {
  const n = e.length, ab = e.map(Math.abs), r = e.map(x => Math.abs(Math.exp(x) - 1)).sort((a, b) => a - b); const sse = e.reduce((s, x) => s + x * x, 0); let sst = 0; for (let i = 0; i < n; i++) sst += (y[i] - base[i]) ** 2;
  return { n, logMAE: r4(ab.reduce((s, x) => s + x, 0) / n), RMSLE: r4(Math.sqrt(sse / n)), MdAPE: +(100 * r[n >> 1]).toFixed(1), within20: +(100 * r.filter(x => x <= 0.2).length / n).toFixed(1),
    within50: +(100 * r.filter(x => x <= 0.5).length / n).toFixed(1), factor2: +(100 * ab.filter(x => x <= Math.LN2).length / n).toFixed(1), R2oos: r4(1 - sse / sst), bias: r4(e.reduce((s, x) => s + x, 0) / n) };
}
const rank = a => { const o = a.map((v, i) => [v, i]).sort((x, z) => x[0] - z[0]); const r = new Float64Array(a.length); let i = 0; while (i < o.length) { let j = i; while (j < o.length && o[j][0] === o[i][0]) j++; for (let k = i; k < j; k++) r[o[k][1]] = (i + j - 1) / 2; i = j; } return r; };
const spearman = (p, y) => { const a = rank(p), b = rank(y), n = p.length; let ma = 0, mb = 0; for (let i = 0; i < n; i++) { ma += a[i]; mb += b[i]; } ma /= n; mb /= n; let sab = 0, sa = 0, sb = 0; for (let i = 0; i < n; i++) { sab += (a[i] - ma) * (b[i] - mb); sa += (a[i] - ma) ** 2; sb += (b[i] - mb) ** 2; } return r4(sab / Math.sqrt(sa * sb)); };
// 윌콕슨 부호순위 검정의 정규 근사 z (|오차| 차이, 음수면 앞의 것이 낫다)
const wilcoxonZ = (e1, e2) => { const d = e1.map((x, i) => Math.abs(x) - Math.abs(e2[i])).filter(v => v !== 0); const r = rank(d.map(Math.abs)); let W = 0; d.forEach((v, i) => { if (v > 0) W += r[i] + 1; }); const m = d.length; return +((W - m * (m + 1) / 4) / Math.sqrt(m * (m + 1) * (2 * m + 1) / 24)).toFixed(2); };

// 시간순 검증(검증 연도 v의 거래를 v 이전 거래만으로 추정)과 전체 자료 최종 적합
export function world(G, opt = {}) {
  const fits = {}, strictFits = {}; const e = [], es = [], eg = [], y = [], base = [], who = [];
  for (const v of VAL_YEARS) {
    const tr = G.rows.filter(r => r.year < v); const f = fits[v] = rfit(tr, FINAL), fs = strictFits[v] = rfit(tr, STRICT); const mu = tr.reduce((s, r) => s + r.y, 0) / tr.length;
    const gb = opt.gbm ? gbm(tr, STRICT.filter(n => !["one", "lmv2", "a2", "min12sq", "lmv_a", "lmv_buy", "lmv_sell", "lmv_min"].includes(n))) : null;
    for (const r of G.rows) if (r.year === v) { e.push(f(r) - r.y); es.push(fs(r) - r.y); if (gb) eg.push(gb(r) - r.y); y.push(r.y); base.push(mu); who.push(r); }
  }
  const n = e.length, all = e.map((_, i) => i), ab = e.map(Math.abs);
  const eMV = who.map(w => Math.log(w.mv) - w.y), eMVT = who.map(w => Math.log(w.mvt || w.mv) - w.y);
  const met = ee => ({ ...metrics(ee, y, base), spearman: spearman(who.map((w, i) => w.y + ee[i]), y) });
  // 선수 단위 군집 부트스트랩
  let s = 20261214; const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; const byP = new Map(); who.forEach((w, i) => { let a = byP.get(w.id); if (!a) byP.set(w.id, a = []); a.push(i); }); const cl = [...byP.values()];
  const boot = (fn, Bn = 1000) => { const v = []; for (let b = 0; b < Bn; b++) { const ixs = []; for (let k = 0; k < cl.length; k++) for (const i of cl[Math.floor(rnd() * cl.length)]) ixs.push(i); v.push(fn(ixs)); } v.sort((a, b) => a - b); return [r4(v[Math.floor(Bn * 0.025)]), r4(v[Math.floor(Bn * 0.975)])]; };
  const mae = ee => ixs => ixs.reduce((t, i) => t + Math.abs(ee[i]), 0) / ixs.length; const mdape = ee => ixs => { const a = ixs.map(i => Math.abs(Math.exp(ee[i]) - 1)).sort((p, q) => p - q); return 100 * a[a.length >> 1]; };
  const r2 = ee => ixs => { let se = 0, st = 0; for (const i of ixs) { se += ee[i] ** 2; st += (y[i] - base[i]) ** 2; } return 1 - se / st; }; const dmae = (e1, e2) => ixs => ixs.reduce((t, i) => t + Math.abs(e1[i]) - Math.abs(e2[i]), 0) / ixs.length;
  const pair = (e1, e2) => ({ diffLogMAE: r4(dmae(e1, e2)(all)), ci: boot(dmae(e1, e2)), wilcoxonZ: wilcoxonZ(e1, e2) });
  const q = (arr, p) => { const a = [...arr].sort((x, z) => x - z); return a[Math.min(a.length - 1, Math.ceil((a.length + 1) * p) - 1)]; };
  // 등각 예측구간: 검증 연도 v의 구간 폭은 그 전 검증 연도들의 표본 밖 잔차 분위수
  let c80 = 0, c90 = 0, nn = 0; for (const v of VAL_YEARS.slice(1)) { const cal = ab.filter((_, i) => who[i].year < v), q80 = q(cal, 0.8), q90 = q(cal, 0.9); ab.forEach((x, i) => { if (who[i].year === v) { nn++; if (x <= q80) c80++; if (x <= q90) c90++; } }); }
  const bands = [["<0.5M", 0, 5e5], ["0.5-2M", 5e5, 2e6], ["2-10M", 2e6, 1e7], [">=10M", 1e7, 1e12]].map(([nm, lo, hi]) => { const ixs = all.filter(i => who[i].mv >= lo && who[i].mv < hi), a = ixs.map(i => ab[i]); return { band: nm, n: ixs.length, logMAE: r4(mae(e)(ixs)), MdAPE: +mdape(e)(ixs).toFixed(1), q80: r4(q(a, 0.8)), q90: r4(q(a, 0.9)), tmValueLogMAE: r4(mae(eMVT)(ixs)) }; });
  const years = VAL_YEARS.map(v => { const ixs = all.filter(i => who[i].year === v); return { year: v, n: ixs.length, train: G.rows.filter(r => r.year < v).length, logMAE: r4(mae(e)(ixs)), MdAPE: +mdape(e)(ixs).toFixed(1), bias: r4(ixs.reduce((t, i) => t + e[i], 0) / ixs.length) }; });
  const fin = rfit(G.rows, FINAL);
  const out = { n: G.rows.length, nVal: n, players: cl.length, valYears: [VAL_YEARS[0], VAL_YEARS[VAL_YEARS.length - 1]], opt: OPT, features: FINAL, coef: fin.coef.map(v => +v.toFixed(5)),
    forward: { final: met(e), strict30: met(es), tmValue30: met(eMV), tmValueAtTransfer: met(eMVT), mean: metrics(base.map((b, i) => b - y[i]), y, base) },
    ci: { logMAE: boot(mae(e)), MdAPE: boot(mdape(e)), R2oos: boot(r2(e)), strictLogMAE: boot(mae(es)) },
    paired: { final_vs_tmValueAtTransfer: pair(e, eMVT), final_vs_strict30: pair(e, es) },
    conformal: { n: nn, nominal80: +(100 * c80 / nn).toFixed(1), nominal90: +(100 * c90 / nn).toFixed(1), q50: r4(q(ab, 0.5)), q80: r4(q(ab, 0.8)), q90: r4(q(ab, 0.9)) }, bands, years };
  if (opt.gbm) { out.forward.boosting = met(eg); out.forward.blend = met(e.map((x, i) => (x + eg[i]) / 2)); out.paired.final_vs_boosting = pair(e, eg); }
  // K리그 구단이 낀 거래에 적용(적합에는 쓰지 않았다): 그 거래 연도 이전 자료로 맞춘 식의 추정
  const ks = G.krows.filter(r => r.year >= 2016).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.id < b.id ? -1 : 1)); const kf = {}, kfs = {};
  const kLines = ks.map(r => { if (!kf[r.year]) { const tr = G.rows.filter(q => q.year < r.year); kf[r.year] = rfit(tr, FINAL); kfs[r.year] = rfit(tr, STRICT); } return [r.id, r.date, r.from, r.to, r.y.toFixed(4), kf[r.year](r).toFixed(4), kfs[r.year](r).toFixed(4), r.mv, r.mvt, fin(r).toFixed(4)].join("|"); });
  return { out, kpsv: "id|date|from|to|lnfee|pred_fwd|pred_strict|mv30|mvt|pred_all\n" + kLines.join("\n") + "\n" };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const here = dirname(fileURLToPath(import.meta.url)); const di = process.argv.indexOf("--dir");
  const text = async n => gunzipSync(di > 0 ? readFileSync(join(process.argv[di + 1], n + ".csv.gz")) : Buffer.from(await (await fetch(BASE + n + ".csv.gz")).arrayBuffer())).toString("utf8");
  const [t, p, v, c] = await Promise.all(["transfers", "players", "player_valuations", "clubs"].map(async n => parseCSV(await text(n))));
  const G = build(t, p, v, c, monthly(await text("appearances")));
  const { out, kpsv } = world(G, { gbm: process.argv.includes("--gbm") });
  const prev = JSON.parse(readFileSync(join(here, "world_model.json"), "utf8"));
  writeFileSync(join(here, "world_model.json"), JSON.stringify({ asOf: new Date().toISOString().slice(0, 10), source: prev.source, pool: prev.pool, stats: G.stats, ...out }, null, 1) + "\n");
  writeFileSync(join(here, "global_k_predictions.psv"), kpsv);
  console.log(JSON.stringify(out.forward.final), "coef", out.coef.length);
}
