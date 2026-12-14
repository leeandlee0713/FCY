// 원본 KPV 엔진(tools/kpv/kpvEngine.ts, 수정 없음)을 과거 이적 거래에 적용한다.
// 입력은 fit2.py가 표준 입력으로 넘기는 JSON 배열, 출력은 kpv_hist.psv.
// 실행: python3 tools/tfm/fit2.py --kpv   (안에서 node --experimental-strip-types tools/tfm/kpv_hist.mjs 를 부른다)
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import * as KE from "../kpv/kpvEngine.ts";

const here = dirname(fileURLToPath(import.meta.url));
const rows = JSON.parse(readFileSync(0, "utf8"));
const out = ["id|date|track|market|position|age|minutes|perfScore|mil|kpvKrw|kpvEur"];
for (const r of rows) {
  const perfScore = KE.estimatePerfScore({ position: r.position, minutes: r.minutes, goals: r.goals, assists: r.assists, cleanSheets: 0, awardTier: "none" });
  const p = { id: r.id, name: r.name, club: "", league: r.league, age: r.age, position: r.position, minutes: r.minutes, perfScore,
    contractYears: 1.5, militaryStatus: r.mil, intlLevel: "none", buyoutKrw: null, isDistress: false, isContractEstimated: true };
  const res = r.market === "dom" ? KE.calculateKpvDomestic(p, "big") : KE.calculateKpvOverseas(p, r.market);
  out.push([r.id, r.date, res.track, r.market, r.position, r.age, r.minutes, perfScore, r.mil, res.valueKrw, Math.round(res.valueKrw * 1e8 / 1600)].join("|"));
}
writeFileSync(join(here, "kpv_hist.psv"), out.join("\n") + "\n");
console.log(`KPV ${rows.length}건 계산`);
