// Run with node kleague/tools/test_reviews.cjs after refreshing the 2026 extracts.
"use strict";
const assert=require("node:assert/strict");
global.window={};
for(const file of ["data","review-data","review-stats","review-clubs"]) require("../js/"+file+".js");
const {clubs, matches, sum, record}=window.KLSeason;
const regular=matches.filter(m=>m.regular);
const essays=window.KLClubEssays;
assert.equal(regular.length,500);
assert.equal(matches.length,505);
assert.equal(new Set(matches.map(m=>m.league+"_"+m.game)).size,505);
assert.equal(new Set(Object.values(essays).map(row=>row[1])).size,29);
assert.deepEqual(Object.keys(clubs).sort(),Object.keys(essays).sort());
for(const [id,c] of Object.entries(clubs)){
  const t=c.team;
  assert.equal(essays[id].length,7);
  assert(c.rows.some(r=>r.m.game===essays[id][0]),id);
  assert(t.lineup.seq);
  assert.equal(c.rows.length,t.p);
  assert.equal(Math.round(c.crowd/c.home.games),t.att);
  const players=window.KL.players.filter(p=>p.team===id&&p.club&&!p.identityReview);
  const totals=new Map();
  for(const r of c.rows)for(const g of r.m.goals){
    if(g.side===r.side&&g.kind!=="o") totals.set(g.name,1+(totals.get(g.name)||0));
  }
  assert.equal(Math.max(...totals.values()),Math.max(...players.map(p=>p.club.g)),id+" top scorer");

  for(const field of ["gf","ga","pts","w","d","l"]){
    assert.equal(record(c.rows)[field],t[field],id+" "+field);
    assert.equal(sum(c.quarters,q=>q[field]),t[field]);
  }
  assert.equal(sum(c.bins,b=>b[0]),t.gf);
  assert.equal(sum(c.bins,b=>b[1]),t.ga);
  assert.equal(c.first.games+c.behind.games+c.draw0,t.p);
  assert.equal(c.rows.filter(r=>r.m.forms[r.side]===t.form.split("-").join("")).length,t.lineup.uses);
  assert(c.rows.every(r=>r.m.regular&&[r.m.home,r.m.away][r.side]===id));
}
for(const [l,total,goals,attendance,late,subs,form,count,losses] of [
  [1,228,582,1935689,32,115,"442",216,[4,19]],
  [2,272,744,1207701,46,161,"343",191,[18,17]]
]){
  const rows=regular.filter(m=>m.league===l);
  const cs=Object.values(clubs).filter(c=>c.team.league==="K"+l);
  assert.equal(rows.length,total);
  assert.equal(sum(rows,m=>m.goals.length),goals);
  assert.equal(sum(rows,m=>m.crowd),attendance);
  assert.equal(sum(cs,c=>c.subs),subs);
  assert.equal(rows.flatMap(m=>m.forms).filter(f=>f===form).length,count);
  assert.equal(sum(cs,c=>c.rows.filter(r=>r.added!==0).length),late*2);
  for(const i of [0,1]){
    const half=rows.slice(i*total/2,(i+1)*total/2);
    assert.equal(half.filter(m=>m.goals.length&&m.scores[m.goals[0].side]<m.scores[1-m.goals[0].side]).length,losses[i]);
  }
}
assert.equal(regular.flatMap(m=>m.goals).filter(g=>g.half===2&&g.minute>=45).length,148);
assert.equal(clubs.GMP.late,8);
assert.equal(clubs.DJN.added,8);
assert.equal(clubs.GIM.first.d+clubs.GIM.behind.d+clubs.GIM.draw0,20);
assert.equal(clubs.SEO.first.l,0);
assert.deepEqual(matches.filter(m=>!m.regular).map(m=>m.scores),[[1,1],[1,1],[0,2],[1,1],[2,1]]);
assert.deepEqual(matches.at(-1).goals.map(g=>g.clock),["61분","90+2분","연장 전반 3분"]);
assert(regular.some(m=>m.goals.some(g=>g.clock==="45+2분"&&g.bin===2)));
assert(regular.every(m=>!m.video||/^[A-Za-z0-9_-]{11}$/.test(m.video)));
console.log("PASS · 29 reviews · 500 league matches · 5 playoff matches · 78 late changes");
