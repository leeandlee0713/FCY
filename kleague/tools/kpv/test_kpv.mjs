// KPV 검증: node --experimental-strip-types kleague/tools/kpv/test_kpv.mjs
// 1) 브라우저용 js/kpv-engine.js가 원본 kpvEngine.ts와 모든 선수·모든 시장에서 같은 값을 내는지
// 2) 사이트 DB → KPV 입력 매핑(app.js kpvInput)이 규칙대로 채워지는지
// 3) 필터·정렬이 조건대로 동작하는지
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import assert from "node:assert/strict";
import * as TS from "./kpvEngine.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "../..");
const w = {};
new Function("window", readFileSync(join(root, "js/data.js"), "utf8") + readFileSync(join(root, "js/kpv-engine.js"), "utf8") + readFileSync(join(root, "js/kpv-supplement.js"), "utf8"))(w);
const D = w.KL, KE = w.KPV, SUP = w.KPV_SUP;

// app.js의 kpvInput과 같은 규칙(화면 코드에서 잘라 와 실행)
const app = readFileSync(join(root, "js/app.js"), "utf8");
const start = app.indexOf("const KE = window.KPV;"), end = app.indexOf("let KIN = null;");
const T = Object.fromEntries(D.teams.map(t => [t.id, t]));
const kpvInput = new Function("window", "T", app.slice(start, end) + "\nreturn kpvInput;")(w, T);
const LIVE = D.players.filter(p => !p.left);
const inputs = LIVE.map(kpvInput);

let n = 0;
for (const i of inputs) {
  for (const tier of ["big", "mid", "k2"]) { assert.deepEqual(KE.calculateKpvDomestic(i, tier), TS.calculateKpvDomestic(i, tier)); n++; }
  for (const m of ["big5", "eu_mid", "me", "j1", "csl_new", "j2"]) { assert.deepEqual(KE.calculateKpvOverseas(i, m), TS.calculateKpvOverseas(i, m)); n++; }
  assert.equal(i.perfScore, TS.estimatePerfScore({ position: i.position, minutes: i.minutes, goals: i.p.g, assists: i.p.a, cleanSheets: i.cleanSheets, avgRating: i.p.q, awardTier: i.awardTier }));
}
console.log(`엔진 일치: ${inputs.length}명 × 9개 시장 = ${n}건 모두 원본 TS와 같음`);

// 매핑 규칙
const by = (team, ko) => inputs.find(i => i.team === team && i.name === ko);
assert.ok(inputs.every(i => ["FW", "WG", "AM", "CM", "DM", "FB", "CB", "GK"].includes(i.position)));
assert.ok(inputs.every(i => i.contractYears === 1.5 && i.isContractEstimated), "계약 공개 자료가 없으면 1.5년 + 추정");
assert.ok(inputs.filter(i => i.p.nat !== "KOR").every(i => i.militaryStatus === "foreign" && !i.isMilitaryEstimated));
assert.equal(by("GWN", "이기혁").militaryStatus, "exempt");
assert.equal(by("GWN", "이기혁").intlLevel, "nt");
assert.equal(by("GWJ", "박태준").militaryStatus, "done"); // 시즌 중 김천 전역
assert.ok(inputs.filter(i => i.team === "GIM").every(i => i.militaryStatus === "done" && !i.isMilitaryEstimated));
assert.equal(by("ULS", "이동경").awardTier, "mvp_or_topscorer");
for (const k of ["military", "intl", "awards"]) for (const [t, ko] of SUP[k]) assert.ok(by(t, ko), `보완표 ${k} ${t} ${ko}가 DB에 없음`);
const est = inputs.filter(i => i.isMilitaryEstimated);
assert.ok(est.every(i => i.militaryStatus === (i.age >= 28 ? "done" : "unmil")));
console.log(`매핑: ${inputs.length}명, 병역 확인 ${inputs.length - est.length}명 · 추정 ${est.length}명, A대표 ${inputs.filter(i => i.intlLevel === "nt").length}명 · 연령별 ${inputs.filter(i => i.intlLevel === "u23").length}명`);

// 필터·정렬
const rows = inputs.map(i => ({ ...i, kpv: KE.calculateKpvDomestic(i, "big") }));
const f = (s) => KE.filterAndSortPlayers(rows, s);
assert.ok(f({ maxAge: 22 }).every(r => r.age <= 22));
assert.ok(f({ minAge: 23, maxAge: 25 }).every(r => r.age >= 23 && r.age <= 25));
assert.ok(f({ positions: ["FW", "WG"] }).every(r => ["FW", "WG"].includes(r.position)));
assert.ok(f({ leagues: ["k2"] }).every(r => r.league === "k2"));
assert.ok(f({ clubs: ["FC서울"] }).every(r => r.club === "FC서울") && f({ clubs: ["FC서울"] }).length > 0);
assert.ok(f({ militaryStatuses: ["unmil"] }).every(r => r.militaryStatus === "unmil"));
assert.ok(f({ minValueKrw: 10 }).every(r => r.kpv.valueKrw >= 10));
assert.equal(f({ onlyExpiringContract: true }).length, 0);
assert.equal(f({ onlyWithBuyout: true }).length, 0);
assert.ok(f({ search: "울산" }).every(r => r.club.includes("울산") || r.name.includes("울산")));
const s1 = f({ sortBy: "value_desc" }); assert.ok(s1.every((r, k) => !k || s1[k - 1].kpv.valueKrw >= r.kpv.valueKrw));
const s2 = f({ sortBy: "age_asc" }); assert.ok(s2.every((r, k) => !k || s2[k - 1].age <= r.age));
console.log("필터·정렬: 통과");

const top = (rs) => rs.slice(0, 5).map(r => `${r.name}(${r.club}) ${r.kpv.valueKrw}억`).join(", ");
console.log("KPV-D 빅클럽 상위:", top(s1));
console.log("KPV-G 유럽 중소 상위:", top(KE.filterAndSortPlayers(inputs.map(i => ({ ...i, kpv: KE.calculateKpvOverseas(i, "eu_mid") })), {})));
console.log("U-22 KPV-G 빅5 상위:", top(KE.filterAndSortPlayers(inputs.map(i => ({ ...i, kpv: KE.calculateKpvOverseas(i, "big5") })), { maxAge: 22 })));
