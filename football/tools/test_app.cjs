// 화면 집계 규칙 테스트: 시즌 중 이적 합산, 부분합, 0분 교체, 계산 표시. node football/tools/test_app.cjs
const fs = require("fs");
const path = require("path");
const src = fs.readFileSync(path.join(__dirname, "../js/app.js"), "utf8");
// app.js 안의 playerSeasonRows만 떼어 평가한다
const body = src.slice(src.indexOf("  function playerSeasonRows"), src.indexOf("  /* 선수: 최근 1~5시즌 */"));
const F = { minutes: 4, starts: 5, subs: 6, apps: 7 };
const playerSeasonRows = new Function("F", body + "; return playerSeasonRows;")(F);
const D = {
  players: { a: ["A", null], b: ["B", null], z: ["Z", null] },
  rows: [
    ["a", 0, "X", true, 900, 10, 2, 12, null, null, null],
    ["a", 0, "Y", true, 400, 4, 3, 7, null, null, null],
    ["b", 0, "X", true, null, 5, 1, 6, { minutes: "partial" }, null, { minutes: 455 }],
    ["b", 0, "Y", true, 200, 2, 0, 2, null, null, null],
    ["z", 0, "X", true, 0, 0, 1, 1, null, null, null],
    ["a", 1, "X", true, 90, 1, 0, 1, null, null, null],
  ],
};
const r = Object.fromEntries(playerSeasonRows(D, 0).map((x) => [x.pid, x]));
const eq = (a, b, m) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(m + ": " + JSON.stringify(a) + " ≠ " + JSON.stringify(b)); };
eq([r.a.minutes, r.a.starts, r.a.subs, r.a.apps, r.a.clubs], [1300, 14, 5, 19, ["X", "Y"]], "이적 합산");
eq([r.b.minutes, r.b.na.minutes, r.b.part.minutes, r.b.starts], [null, "partial", 655, 7], "부분합");
eq([r.z.minutes, r.z.subs, r.z.apps], [0, 1, 1], "0분 교체");
eq(Object.keys(r).length, 3, "시즌 분리");
console.log("ok: 화면 집계 규칙 4건 통과");
