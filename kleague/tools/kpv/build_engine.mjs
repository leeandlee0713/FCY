// kpvEngine.ts(원본, 수식·계수 수정 금지)를 브라우저용 js/kpv-engine.js로 옮긴다.
// 타입만 지우고 로직은 한 글자도 바꾸지 않는다: node kleague/tools/kpv/build_engine.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const ts = readFileSync(join(here, "kpvEngine.ts"), "utf8");
const js = stripTypeScriptTypes(ts, { mode: "strip" })
  .replace(/^export /gm, "")
  .split("\n").map(l => l.trimEnd()).join("\n")
  .replace(/(\S) {2,}([=;,)])/g, "$1 $2")
  .replace(/\n{3,}/g, "\n\n");
const out = `// 자동 생성 파일: kleague/tools/kpv/build_engine.mjs 가 tools/kpv/kpvEngine.ts 에서 타입만 지워 만든다. 직접 고치지 않는다.
(() => {
"use strict";
${js.trim()}

window.KPV = { estimatePerfScore, calculateKpvDomestic, calculateKpvOverseas, filterAndSortPlayers, EUR_TO_KRW_EOK, POS_DOM, POS_OVERSEAS, BUYER_OVERSEAS };
})();
`;
writeFileSync(join(here, "../../js/kpv-engine.js"), out);
console.log("wrote js/kpv-engine.js", out.length, "bytes");
