/* Mirrors tools/kpv/fit.py. Currency is 100 million KRW, at 1,600 KRW/EUR.
 * Only official regular-season figures at the selling club are comparable. */
(() => {
  const {coef}=window.KLMarket;
  function estimate({age,apps,goals,assists,k2},abroad){
    const z=(age-25)/5;
    const features=[1,+abroad,z,(apps-20)/10,+k2,Math.log1p(goals+assists),Math.max(0,-z)];
    const log=features.map((x,i)=>x*coef[i]);
    return {
      value:Math.exp(log.reduce((s,v)=>s+v,0)),
      factors:[log[0],log[1],log[2]+log[6],log[3],log[4],log[5]].map(Math.exp)
    };
  }
  function player(p){
    if(!p||p.identityReview||!p.club?.apps||!Number.isFinite(p.ageYears))return null;
    const age=2026-Number(p.born.slice(0,4));
    const {apps,g:goals,a:assists}=p.club;
    if(![age,apps,goals,assists].every(Number.isFinite))return null;
    const inputs={age,apps,goals,assists,k2:p.league==="K2"};
    return {p,inputs,values:[estimate(inputs,false),estimate(inputs,true)]};
  }
  window.KLFees={player,estimate};
})();
