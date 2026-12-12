/* 공개 기록 및 추천 기준. 가격 모델과 독립적으로 유지한다. */
(() => {
"use strict";
const db = window.KL;
const season = db.players.filter(p => !p.mergedInto || p.identityReview);
const current = season.filter(p => !p.left && (!p.other || p.currentId === p.id));
const available = current.filter(p => !p.identityReview && !p.est.includes("min") && p.min >= 400);
const excluded = new Set(["xa90","dist","hsr","spr","vmax","acc","rib","prs","ctr","svp","gp90","spg","clm","swp"]);
const group = p => p.role === "GK" ? "gk" : "field";
const definitions = {
  field: db.metrics.filter(([k]) => !excluded.has(k)),
  gk: db.gkMetrics.filter(([k]) => !excluded.has(k))
};
const defaults = p => group(p) === "gk" ? {gk:1,pas:1} : {att:1,pas:1,def:1,sp:0};
const same = (a,b) => a.id === b.id || !!a.other?.some(v => v.id === b.id) ||
  !!(a.currentId && a.currentId === b.currentId);
function measure(p,k) {
  if (!p || excluded.has(k) || !p.mReal?.includes(k) || !Number.isFinite(p.m[k])) return null;
  if (p.identityReview || !p.regular) return null;
  if (p.postseason && k === "ga90") return null;
  if (k === "xg90" || k === "fin") {
    if (!(p.real?.xgMinutes > 0)) return null;
  } else if (p.est.includes("min") && k.endsWith("90")) return null;
  return p.m[k];
}
const groups = {};
for (const [type,defs] of Object.entries(definitions)) {
  const cohort = available.filter(p => group(p) === type);
  const entries = groups[type] = {};
  for (const [k,label,unit,g] of defs) {
    if (["fin","cs","apGk"].includes(k)) continue;
    const values = cohort.map(p => measure(p,k)).filter(Number.isFinite);
    if (values.length < 2) continue;
    const mu = values.reduce((a,b) => a+b,0) / values.length;
    const sd = Math.sqrt(values.reduce((r,v) => r+(v-mu)**2,0)/values.length);
    if (sd > 0) (entries[k==="gkl"?"pas":g] ||= []).push({k,label,unit,sd});
  }
}
function score(a,b,{mode="style",weights=defaults(a)}={}) {
  const fail = reason => ({score:null,reason,changes:[]});
  if (same(a,b)) return fail("같은 선수입니다");
  if (group(a)!==group(b)) return fail("필드 선수와 골키퍼는 별도로 비교합니다");
  if (!a.regular || !b.regular || a.identityReview || b.identityReview) return fail("선수별 기록 확인 중");
  const changes = [];
  let num=0,den=0,total=0;
  for (const [g,items] of Object.entries(groups[group(a)])) {
    const weight = weights[g];
    if (!(weight>0)) continue;
    total+=items.length;
    let sum=0,count=0;
    for (const {k,label,unit,sd} of items) {
      const left=measure(a,k),right=measure(b,k);
      if (left==null || right==null) continue;
      const gap=Math.abs(left-right)/sd;
      changes.push({k,label,unit,left,right,gap});
      sum+=gap*gap;
      count++;
    }
    if (count*2 < items.length) return fail("공통 기록 부족");
    num+=weight*sum/count;
    den+=weight;
  }
  if (!den) return fail("비교할 영역을 선택해 주세요");
  if (changes.length<2 || changes.length<total*.7) return fail("공통 기록 부족");
  let dist=num/den;
  if (mode==="transfer") {
    const level=(2*((a.q-b.q)/.25)**2+((Math.log1p(a.pv)-Math.log1p(b.pv))/.6)**2)/3;
    const weight=group(a)==="gk"?3/16:3/52;
    dist=dist*(1-weight)+level*weight;
  }
  const matches=changes.filter(c=>(c.left||c.right)&&c.gap<=.5)
    .sort((a,b)=>a.gap-b.gap).slice(0,2);
  return {matches,score:100*Math.exp(-.4*dist),common:changes.length,total,changes:changes.sort((a,b)=>b.gap-a.gap).slice(0,3)};
}
function recommend(a,opts={}) {
  const {mode="style",lg="all",maxAge,maxPv}=opts;
  const matches=[];
  for (const p of available) {
    if (same(a,p) || group(a)!==group(p) || (lg!=="all" && p.league!==lg)) continue;
    if (mode==="transfer" && (a.role!==p.role || a.team===p.team)) continue;
    if ((maxPv && p.pv>maxPv) || (maxAge && (p.ageYears==null || p.ageYears>maxAge))) continue;
    const result=score(a,p,opts);
    if (result.score!=null) matches.push({p,...result});
  }
  return matches.sort((x,y) => y.score-x.score || (x.p.id < y.p.id ? -1 : 1));
}
window.KLStats={season,current,available,definitions,measure,defaults,group,same,score,recommend};
})();
