/* Run with node tools/test_records.cjs from kleague/. */
"use strict";
const assert = require("node:assert/strict");
global.window = global;
require("../js/data.js");
require("../js/records.js");
const {players,teams} = window.KL;
const {season,current,available,definitions,measure,score,recommend,same} = window.KLStats;
const byId = new Map(players.map(p=>[p.id,p]));
const named = name=>season.find(p=>p.ko===name);
assert.deepEqual([players.length,season.length,current.length,available.length],[847,821,807,662]);
assert.equal(season.filter(p=>p.regular).length,820);
assert.equal(season.filter(p=>p.postseason).length,65);
assert.equal(season.reduce((s,p)=>s+(p.postseason?.apps||0),0),92);
assert.equal(named("이호재").regular.g,8);
assert.deepEqual(named("세라핌").regular,{apps:32,g:11,a:12});
assert.deepEqual(named("세라핌").postseason,{apps:2,g:1,a:1,matchIds:[274,275]});
const luis=byId.get("SSB-luis-mina");
assert.deepEqual([luis.clubMin,luis.club.g,luis.min,luis.regular.g],[870,7,2975,17]);
assert.deepEqual(luis.split.map(s=>s.regular.apps),[21,10]);
assert.deepEqual(season.filter(p=>p.ko==="김민우").map(p=>p.regular.a),[6,2]);
assert.equal(teams.filter(t=>t.pay!=null).length,25);
assert.equal(teams.find(t=>t.id==="GMP").att,2165);
for (const t of teams) {
  assert.equal(new Set(t.xi.map(x=>x.pid)).size,11);
  assert(t.xi.every(x=>byId.get(x.pid).team===t.id && current.includes(byId.get(x.pid))));
  assert.equal(t.p,t.w+t.d+t.l);
  assert.equal(t.pts,t.w*3+t.d);
}
for (const p of season) {
  if (p.postseason && p.role==="GK") assert.equal(measure(p,"ga90"),null);
  if (!p.real.xgMinutes) assert.equal(measure(p,"xg90"),null);
  if (!(p.real.xg>=1)) assert.equal(measure(p,"fin"),null);
  for (const k of ["dist","spr","xa90","spg","gp90","svp","clm","swp"]) assert.equal(measure(p,k),null);
  for (const item of p.other||[]) {
    const sibling=byId.get(item.id);
    assert(same(p,sibling));
    assert.equal(score(p,sibling).score,null);
    assert(!available.includes(p)||!available.includes(sibling));
  }
}
assert.equal(definitions.field.length,40);
const lee=named("이동경");
assert.deepEqual([lee.regular.g,lee.regular.a,lee.real.xgMinutes,measure(lee,"xg90"),lee.pv],[13,13,2881,.29,75.2]);
assert.equal(score(lee,named("구성윤")).score,null);
assert.equal(score(lee,{...named("정승원"),mReal:[]}).score,null);
assert.equal(recommend(lee,{mode:"transfer",weights:{att:0,pas:0,def:0,sp:0}}).length,0);
for (const mode of ["style","transfer"]) {
  const list=recommend(lee,{mode});
  if(mode==="transfer")assert(list.every(r=>r.p.role===lee.role&&r.p.team!==lee.team));
  for(const name of ["정승원","발디비아","루안"]) {
    const p=named(name);
    const a=score(lee,p,{mode}),b=score(p,lee,{mode});
    assert.equal(a.score,b.score);
    assert.equal(a.changes.length,3);
    if(mode==="style")assert.equal(a.score,score(lee,{...p,pv:0,q:1},{mode}).score);
    const hit=list.find(x=>x.p===p);
    if(hit)assert.equal(hit.score,a.score);
  }
}
assert(!recommend(named("구성윤")).some(x=>x.p.role!=="GK"||x.score==null));
console.log("PASS · season records, club minutes, PO, scoring, identity and missing data");
