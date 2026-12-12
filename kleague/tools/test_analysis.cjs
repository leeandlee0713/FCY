/* Run with node tools/test_analysis.cjs. Validates the shipped data and fee calculation. */
"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
global.window=global;
for(const file of ["data","records","market","fees"])require("../js/"+file+".js");
const {teams,players}=KL;
const byId=new Map(players.map(p=>[p.id,p]));
const seen=new Set();
let changed=0;
for(const t of teams){
  const {games,uses,samples,note,seq}=t.lineup;
  assert.equal(t.p,games);
  assert(uses>0&&uses<=games&&note.length>0&&Number.isInteger(seq));
  for(const x of samples){
    assert(teams.find(a=>a.id===x.opp&&a.league===t.league&&a!==t));
    assert(x.game>0&&x.game<=(games===38?228:272));
    assert(x.same>=0&&x.same<=11);
  }
  for(const xi of [t.estimatedXi,t.xi]){
    assert.equal(xi.length,11);
    assert.equal(new Set(xi.map(x=>x.pid)).size,11);
    assert(xi.every(x=>x.at>0&&x.starts>=x.at&&x.starts<=games&&x.recent<=6));
    assert(xi.every(x=>byId.get(x.pid).team===t.id&&KLStats.current.includes(byId.get(x.pid))));
    assert.equal(xi[0].slot,"GK");
    assert.equal(xi.filter(x=>x.slot==="GK").length,1);
    if(t.id==="SEO"){
      assert.equal(xi.find(x=>x.slot==="LB").pid,"SEO-kim-jin-su");
      assert.equal(xi.find(x=>x.slot==="RB").pid,"SEO-choi-jun");
    }
    if(t.id==="HWS"&&xi===t.estimatedXi)assert.equal(byId.get(xi.find(x=>x.slot==="RW").pid).ko,"플라나");
  }
  changed+=+t.xi.some(x=>!t.estimatedXi.some(y=>x.pid===y.pid));
}
assert.notEqual(byId.get("YGN-김민우").officialId,byId.get("SSB-김민우").officialId);
const data=fs.readFileSync(path.join(__dirname,"kpv","observations.csv"),"utf8").trim().split(/\r?\n/).slice(1).map(line=>line.split(","));
assert.equal(data.length,KLMarket.total);
const sample=data.filter(([date])=>date>="2025");
assert.equal(sample.length,KLMarket.test.n);
const errors=[],percent=[];
for(const [date,id,club,league,foreign,age,apps,goals,assists,eur] of sample){
  const {value,factors}=KLFees.estimate({age:+age,apps:+apps,goals:+goals,assists:+assists,k2:league==="2"},+foreign);
  const real=+eur*1600/1e8;
  const check=KLMarket.examples.find(x=>x.id===+id&&x.date===date);
  assert.equal(real,check.actual);
  assert.equal(+value.toFixed(2),check.est);
  assert(Math.abs(factors.reduce((a,b)=>a*b,1)-value)<1e-8);
  errors.push(Math.abs(value-real));
  percent.push(Math.abs(value-real)/real*100);
  seen.add(id);
}
assert.equal(+((errors.reduce((a,b)=>a+b,0))/errors.length).toFixed(2),KLMarket.test.mae);
assert.equal(+percent.sort((a,b)=>a-b)[Math.floor(percent.length/2)].toFixed(1),KLMarket.test.medianPct);
assert.equal(percent.filter(x=>x<=20).length,KLMarket.test.within20);
assert.equal(KLMarket.fit,data.filter(([d,id])=>d<"2025"&&!seen.has(id)).length);
assert(KLMarket.test.mae<KLMarket.byRoute.mae&&KLMarket.test.mae<KLMarket.baseline.mae);
let count=0;
for(const p of KLStats.current){
  const result=KLFees.player(p);
  if(!result){assert(p.identityReview||!p.club?.apps||p.ageYears==null);continue;}
  assert.equal(result.inputs.apps,p.club.apps);
  assert.equal(result.inputs.goals,p.club.g);
  assert.equal(result.inputs.assists,p.club.a);
  assert(result.values.every(v=>Number.isFinite(v.value)&&v.value>0));
  count++;
}
console.log(`PASS · ${2*teams.length} lineups · ${changed} different squads · ${count} fee estimates · ${sample.length} test deals`);
