"use strict";
/* 2026 season book. Deep links use the app's native hash navigation and back stack. */
window.KLReview = function({view,tab,path,T,LG,kits,season,esc,tHref,pHref,theme,fmt,jumpButton,previousStories}) {
const {clubs,matches,sum,record}=window.KLSeason;
const fan=tab==="fan", mine=fan&&path[0]==="team";
const key=mine?path[1]:path[0];
const lg=key==="k2"?LG.k2:LG.k1;
const club=mine&&lg.key===key&&lg.teams.find(t=>t.id===path[2]);
const all=matches.filter(m=>m.regular);
const game=(league,id)=>matches.find(m=>m.league===league&&m.game===id);
const n=fmt.n;
const signed=x=>x>0?"+"+x:String(x).replace("-","−");
const base="#/insight",teamRoot=base+"/fan/team";
const teamLink=t=>teamRoot+"/"+t.league.toLowerCase()+"/"+t.id;
const external=(url,label)=>`<a class="rv-ext" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)} ↗</a>`;
const official="https://www.kleague.com";
const news=(id,label)=>external(`${official}/news_view.do?seq=${id}&category=league&orderBy=seq&viewOption=album&page=1`,label);
const matchLink=(m,label="경기 기록")=>external(`${official}/match.do?year=2026&leagueId=${m.league}&gameId=${m.game}&meetSeq=${m.league}&startTabNum=1`,label);
const rules=external(official+"/about/competition.do","2026 대회요강");
const name=id=>T[id].short;
const stripe=id=>`<i class="rv-stripe" aria-hidden="true" style="--a:${kits[id][0]};--b:${kits[id][1]}"></i>`;
const team=id=>`<a href="${teamLink(T[id])}" class="rv-team">${stripe(id)}${name(id)}</a>`;
const formatForm=s=>s.split("").join("-");
const current=on=>on?' aria-current="page"':"";
const entry=(href,label,on)=>`<a href="${href}"${current(on)}>${label}</a>`;
const nav=(label,items,cls="")=>`<nav class="rv-nav ${cls}" aria-label="${label}">${items.map(a=>entry(...a)).join("")}</nav>`;
const note=txt=>`<p class="rv-note">${txt}</p>`;
const copy=txt=>`<p class="rv-copy">${txt}</p>`;
const jump=(links)=>`<nav aria-label="글 목차" class="rv-jump">${links.map(([id,label])=>jumpButton(id,label)).join("")}</nav>`;
const section=(id,index,topic,title,content)=>`<section class="rv-section" id="${id}">
    <header><div class="rv-label">${index}　${topic}</div><h2>${title}</h2></header>${content}</section>`;
const duo=(a,b)=>`<div class="rv-duo"><div>${a}</div><div>${b}</div></div>`;
const fold=(title,body)=>`<details class="rv-fold"><summary>${title}</summary><div>${body}</div></details>`;
const mini=(label,txt)=>`<div class="rv-mini"><h3>${label}</h3>${txt}</div>`;
const hero=(tag,heading,intro,graphic,foot="")=>`<header class="rv-hero">
    <div><div class="rv-label">${tag}</div><h1>${heading}</h1>${copy(intro)}${foot}</div>${graphic}</header>`;
const chip=(label,value)=>`<div><dt>${label}</dt><dd>${value}</dd></div>`;
const factStrip=items=>`<dl class="rv-facts">${items.map(item=>chip(...item)).join("")}</dl>`;
const grid=(cols,rows,label)=>`<table class="rv-table" aria-label="${label}"><thead><tr>${cols.map(s=>`<th scope="col">${s}</th>`).join("")}</tr></thead><tbody>${rows.map(([first,...cells])=>`<tr><th scope="row">${first}</th>${cells.map(c=>`<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
const wdl=x=>`${x.w}승 ${x.d}무 ${x.l}패`;
const stage=m=>m.regular?`${m.round}라운드`:m.league===3?`승강전 ${m.game}차전`:m.game===275?"플레이오프":"준플레이오프";
const leagueNav=mine=>nav("리그 선택",Object.values(LG).map(l=>[(mine?teamRoot:base+"/tsg")+"/"+l.key,l.name,mine?l.key===key:l.key===lg.key]),"rv-leagues");

function timeline(m) {
  const pair=[m.home,m.away];
  return `<figure class="rv-match">
    <figcaption><span>${m.date}　${stage(m)}</span>${matchLink(m)}</figcaption>
    <div class="rv-score">${team(m.home)}<b>${m.scores.join(" – ")}</b>${team(m.away)}</div>
    <ol class="rv-events">${m.goals.map(g=>`<li>
      <time>${g.clock}</time><b>${g.score}</b><span>${stripe(pair[g.side])}${name(pair[g.side])}　${esc(g.name.trim())}${g.kind==="o"?" (자책골)":g.kind==="s"?" (교체)":""}</span></li>`).join("")||"<li>득점 없이 종료</li>"}</ol>
    ${m.video?external("https://www.youtube.com/watch?v="+m.video,"경기 하이라이트"):""}
  </figure>`;
}
function postscript(id) {
  const subset=matches.filter(m=>!m.regular&&(!id||[m.home,m.away].includes(id)));
  if(!subset.length) return "";
  const last=game(3,2);
  return `<div class="rv-post">${subset.map(m=>`<div><span>${stage(m)}</span><strong>${name(m.home)}　${m.scores.join("–")}　${name(m.away)}</strong>${matchLink(m,m.date+" 기록")}</div>`).join("")}</div>
    ${subset.includes(last)?copy("1차전 1–1. 2차전에서는 서울 이랜드 서진석이 먼저 넣었다. 광주는 후반 추가시간 2분 반 흐룬스벤의 동점골로 연장전에 들어갔다. 연장 전반 3분 아이데일이 골을 넣으며 합계 3–2로 광주가 잔류했다."):""}
    ${note(news(96926,"진출 규정과 대진")+"　"+rules)}`;
}
function methods(extra="") {
  return fold("기록 범위와 계산법",`
    ${copy("연맹 경기센터에서 K리그1 228경기(파이널 라운드 포함)와 K리그2 정규 272경기의 득점 순서, 선발 진형, 관중을 대조했다. 경기당 두 팀의 선발을 한 번씩 센다. 영상은 경기센터에 수록된 링크 중 날짜와 홈·원정 팀을 확인한 하이라이트, 본문에서 분석한 득점 장면으로 연결했다. 12월 2~12일의 플레이오프·승강전 다섯 경기는 따로 표시했다.")}
    ${copy("득점 시각은 전·후반 각각의 경과 분이다. 15분씩 나눌 때 전반 추가시간은 전반 마지막 칸, 후반 추가시간은 후반 마지막 칸에 넣었다. 교체 득점에 상대 자책골은 포함하지 않았다. 관중은 매 경기 발표 숫자의 합으로, 같은 사람이 여러 번 관람할 수 있다.")}
    ${copy("승점 변화는 해당 시각 직전의 점수로 계산한 승점과 최종 승점의 차이다. 경기 중 여러 번 앞서거나 뒤져도 되찾은 승점과 놓친 승점은 각각 한 번만 계산한다. 상대와 일정이 달라질 수 있어 가상의 최종 순위로 환산하지 않았다.")}
    ${extra}${note(`2026.12.12 경기까지　${rules}　<a href="#/sources">사이트 데이터 출처 →</a>`)}`);
}
function bar(label,value,max,text,alt=false){
  return `<div class="rv-bar${alt?" alt":""}"><span>${label}</span><i aria-hidden="true"><i style="width:${Math.abs(value)/max*100}%"></i></i><b>${text}</b></div>`;
}

// Schematic only. The three choices point to corresponding numbered passages of play.
function diagram(k1) {
  const plan=k1?[
    ["풀백이 안쪽을 본다","왼쪽 풀백이 공을 잡는다. 측면 동료가 안으로 들어가 상대 수비를 데려간다."],
    ["바깥 길을 연다","공을 안쪽으로 건넨 풀백이 오버래핑한다. 상대가 따라오면 안쪽 선수가 돌아설 수 있다."],
    ["늦게 들어온 한 명","골문 옆에서 뒤로 내주는 컷백을 노린다. 가까운 공격수가 수비를 끌고 두 번째 선수가 뒤에서 들어온다."]]:
    [["한쪽으로 유인한다","왼쪽 수비가 윙백에게 주기 전에 한 번 멈춘다. 상대가 이쪽으로 몰리면 반대쪽에 공간이 생긴다."],
    ["중앙을 거쳐 반대로","가운데 수비가 공을 받아 반대편으로 돌린다. 오른쪽 윙백은 안쪽으로 서두르지 않고 옆줄 가까이 남는다."],
    ["두 명이 한 명을 상대한다","윙백이 바깥에 서고 공격수는 하프스페이스로 뛴다. 상대 풀백이 한쪽을 따라가면 다른 길로 보낸다."]];
  // One frame per decision. Both units shift as a pass changes the point of attack.
  const attack=k1?[
    [[68,53],[55,107],[53,159],[56,210],[131,34],[128,120],[127,164],[149,211],[220,88],[218,158]],
    [[94,29],[69,108],[67,162],[83,203],[139,73],[133,121],[135,164],[162,204],[225,89],[216,157]],
    [[306,40],[120,100],[118,156],[150,185],[198,75],[178,121],[187,157],[249,191],[267,85],[236,153]]
  ]:[
    [[55,63],[46,130],[55,196],[140,32],[122,103],[122,153],[168,224],[217,59],[248,121],[206,172]],
    [[62,63],[46,130],[55,196],[140,32],[120,96],[122,146],[168,224],[217,59],[248,121],[206,172]],
    [[78,62],[67,130],[88,192],[153,52],[145,98],[138,163],[168,224],[232,60],[251,111],[206,169]]
  ];
  const defense=k1?[
    [[243,51],[268,103],[267,151],[260,207],[175,50],[186,111],[185,149],[189,199],[95,114],[96,155]],
    [[244,59],[267,103],[268,154],[259,206],[163,78],[185,108],[183,149],[186,194],[103,108],[107,154]],
    [[285,65],[297,105],[288,155],[271,189],[219,73],[239,105],[206,138],[206,201],[151,105],[143,156]]
  ]:[
    [[257,57],[261,99],[262,133],[254,191],[171,53],[179,89],[174,130],[161,168],[92,61],[92,106]],
    [[248,45],[254,86],[254,127],[251,182],[164,43],[174,80],[165,115],[158,156],[107,62],[97,102]],
    [[259,56],[266,95],[260,134],[252,193],[181,66],[187,101],[180,138],[170,171],[107,85],[98,126]]
  ];
  const paths=k1?[
    ["M80 56 L126 71",["M132 45 L137 62"],[99,87],0],
    ["M151 68 Q211 24 278 37",["M105 27 Q185 12 265 27"],[210,64],4],
    ["M307 51 L267 124",["M278 87 L316 94","M244 148 L257 132"],[318,139],0]]:
    [["M66 59 L128 35",["M163 47 L151 38"],[88,27],0],
     ["M130 38 L52 119 M48 142 L53 185 M67 199 L154 221",["M97 92 L81 70"],[80,167],3],
     ["M177 216 L239 158",["M179 225 L256 224","M217 165 L245 153"],[220,214],6]];
  const colors=["#d9cfff","#a9f6cb","#f9cc75"];
  const shirt=([x,y],side)=>`<circle cx="${x}" cy="${y}" r="7.2" fill="${side?"#161821":"#dfd6ff"}" stroke="${side?"#8992a5":"#141420"}" stroke-width="2"/>`;
  const frames=paths.map(([ball,runs,[x,y],holder],i)=>{
    const [cx,cy]=attack[i][holder];
    return `<g class="rv-path rv-step${i}">
      ${defense[i].map(p=>shirt(p,true)).join("")}${attack[i].map(p=>shirt(p,false)).join("")}
      <circle cx="${cx}" cy="${cy}" r="10.5" fill="none" stroke="${colors[i]}" stroke-width="1.8"/>
      <g stroke="${colors[i]}" fill="none" stroke-width="2.5" marker-end="url(#rv-tip${i})">
        ${ball.split(/ (?=M)/).map(d=>`<path d="${d}"/>`).join("")}
        ${runs.map(d=>`<path stroke-dasharray="4 4" d="${d}"/>`).join("")}
      </g>
      <circle cx="${x}" cy="${y}" r="10" fill="${colors[i]}"/><text x="${x}" y="${y+4.7}" fill="#111" text-anchor="middle" font-size="14" font-weight="800">${i+1}</text>
    </g>`;
  }).join("");
  return `<figure class="rv-board" data-phase="0">
    <figcaption>전술 모식도　·　공격 방향 →<span>${k1?"4-4-2":"3-4-3"}</span></figcaption>
    <svg viewBox="0 0 360 260" role="img" aria-label="${k1?"왼쪽에서 바깥으로 돌아 뒤따라온 동료에게 내주는 세 단계":"왼쪽으로 수비를 모아 오른쪽에서 두 명이 한 명을 상대하는 세 단계"}">
    <defs>${colors.map((c,i)=>`<marker id="rv-tip${i}" markerWidth="5" markerHeight="5" refX="4" refY="2.5" orient="auto"><path d="M0 0L5 2.5L0 5Z" fill="${c}"/></marker>`).join("")}</defs>
    <g fill="none" stroke="#47495a" stroke-width="1.2"><path d="M8 8H352V252H8Z M180 8V252 M8 60H69V200H8 M352 60H291V200H352 M8 100H30V160H8 M352 100H330V160H352 M69 104Q93 130 69 156 M291 104Q267 130 291 156"/><circle cx="180" cy="130" r="34"/></g>
    <path fill="#a9f6cb" opacity=".09" d="${k1?"M182 9H351V61H182Z":"M180 149H351V251H180Z"}"/>
    ${frames}
    </svg>
    ${note("● 공격　○ 수비　◎ 공 소유　━ 패스　┄ 이동")}
    <div class="rv-steps" aria-label="전개 단계">${plan.map((p,i)=>`<button type="button" data-phase-btn="${i}" aria-pressed="${i===0}" style="--step:${colors[i]}">${i+1}단계</button>`).join("")}</div>
    <div aria-live="polite">${plan.map(([title,desc],i)=>`<div class="rv-phase" ${i?"hidden":""}><b>${title}</b>${copy(desc)}</div>`).join("")}</div></figure>`;
}
function forms(l,k1) {
  const counts={};
  const rows=all.filter(m=>m.league===l);
  for(const m of rows) for(const f of m.forms) counts[f]=(counts[f]||0)+1;
  const top=Object.entries(counts).sort((a,b)=>b[1]-a[1]).slice(0,4),total=rows.length*2;
  const selected=Object.values(clubs).flatMap(c=>c.rows).filter(r=>r.m.league===l&&r.m.forms[r.side]===top[0][0]);
  const results=record(selected);
  return mini("가장 자주 꺼낸 선발 진형",top.map(([f,v],i)=>bar(formatForm(f),v,total,n(v)+"회",i!==0)).join("")+
    note(`총 ${total}개 선발 중 상위 네 가지 · ${formatForm(top[0][0])} ${n(results.games/total*100,1)}%`)+
    copy(`${new Set(selected.map(r=>r.side?r.m.away:r.m.home)).size}팀이 이 모양으로 출발한 날의 합계는 ${wdl(results)}였다. ${k1?"서울과 인천 두 팀이 76회로 전체 4-4-2의 3분의 1을 넘는다.":"3-4-3으로 거둔 승리와 패배는 한 경기 차이다."} 선수 구성과 상대가 달라 진형만으로 승패를 설명하기는 어렵다.`));
}
function comparison(t1,t2){
  const metrics=[["점유율",t=>t.poss,2,"%"],["공격지역 패스 비중",t=>t.gm.tilt,1,"%"],
    ["패스 100회당 슈팅",t=>t.gm.shotpass,2,"개"],["박스 안 슈팅 비중",t=>t.gm.box,1,"%"],["90분당 np-xG",t=>t.xg90,2,""]];
  return mini("같은 기간, 다른 공격",grid(["팀 지표",team(t1.id),team(t2.id)],
    metrics.map(([label,get,d,u])=>[label,...[t1,t2].map(t=>n(get(t),d)+u)]),"두 팀의 공격 과정 비교")+
    note(`두 팀 각각 ${t1.p}경기 · 페널티킥을 뺀 기대득점 기준`));
}

function shift(l){
  const k1=l===1;
  const rows=all.filter(m=>m.league===l);
  const halves=[rows.slice(0,rows.length/2),rows.slice(rows.length/2)];
  const samples=halves.map(set=>{
    const ahead=set.filter(m=>m.goals.length).map(m=>clubs[m.goals[0].side?m.away:m.home].rows.find(r=>r.m===m));
    const f=code=>sum(set,m=>m.forms.filter(x=>x===code).length);
    return {f,first:record(ahead),goals:sum(set,m=>m.goals.length),count:set.length,dates:`${set[0].date}–${set.at(-1).date}`};
  });
  const line=(name,get)=>[name,...samples.map(get)];
  return section("rv-shift","02","시즌의 변화",k1?"첫 골을 넣고도 진 경기, 4번에서 19번으로":"3-4-3이 늘어날 때 두 팀의 공격은 엇갈렸다",
    duo(mini("일정을 절반으로 나누면",grid(["비교",...samples.map(s=>s.dates)],[
      line("전체 골",s=>s.goals+"골"),line("4-4-2",s=>s.f("442")+"회"),line("3-4-3",s=>s.f("343")+"회"),
      line("선제골 후 승리",s=>s.first.w+"승"),line("선제골 후 패배",s=>s.first.l+"패")
    ],"시즌 전후반 비교")+note(`기간마다 ${samples[0].count}경기, 선발 진형 ${samples[0].count*2}개. 0–0은 선제골 통계에서 제외했다.`)),
    `<div class="rv-reading"><h3>${k1?"선제골 이후 달라진 승부":"같은 선택을 한 부산과 성남"}</h3>
      ${copy(k1?"첫 골이 나온 경기에서 앞선 팀이 끝내 이긴 비율은 70.6%에서 57.3%로 내려갔다. 같은 기간 역전패는 네 배 넘게 늘었다. 앞선 뒤의 경기 운영을 점검할 이유다.":
        "부산과 성남 모두 첫 16경기에서 3-4-3으로 출발한 적이 없다. 다음 16경기에는 나란히 여덟 번 썼다. 그런데 부산의 득점은 35골에서 12골로 줄고, 성남은 16골에서 23골로 늘었다.")}
      ${copy(k1?"대전은 첫 19경기에서 4-2-3-1로 세 번, 다음 19경기에서는 13번 출발했다. 같은 기간 득점은 21골에서 41골로 늘었다. 상대와 선수 기용도 변했으므로 이 숫자만으로 진형 변경이 득점을 늘렸다고 판단할 수는 없다.":
        "윙백이 올라갈 때 공격수도 옆줄에 남으면 같은 길을 두 명이 쓰게 된다. 두 팀의 경기를 다시 본다면 윙백에게 패스가 가기 직전, 안쪽으로 움직인 공격수가 있었는지 먼저 기록하겠다.")}
    </div>`));
}

function technical(){
  const k1=lg.key==="k1", l=k1?1:2;
  const fixture=game(l,k1?226:257);
  const rows=all.filter(m=>m.league===l);
  const cs=lg.teams.map(t=>clubs[t.id]);
  const lead=k1?"점유율은 닮았다. 다음 패스가 달랐다.":"3-4-3으로 나선 191번, 누가 길을 넓혔나";
  const intro=k1?
    "서울과 김천의 점유율 차이는 0.06%포인트. 둘 다 4-4-2를 가장 자주 썼다. 서울은 68골, 김천은 41골이었다. 공을 쥔 다음 어디까지 보냈는지부터 살펴봤다.":
    "K리그2에서 가장 많이 쓴 선발 진형은 3-4-3이다. 양쪽 윙백이 올라가면 앞에 다섯 명, 내려서면 뒤에 다섯 명이 된다. 같은 숫자 안에서 공격할 공간이 어떻게 생기는지 살펴봤다.";
  const text=k1?[
    "서울의 공격지역 패스 비중은 20.9%였다. 김천보다 4.0%포인트 높다. 골문 앞 큰 네모에서 슛을 한 비중도 5.6%포인트 높았다. 패스를 오래 이어 가는 시간은 비슷했어도 마지막으로 공을 다루는 위치는 달랐다.",
    "서울은 김진수와 최준이 양쪽 수비로 27번 함께 선발 출전했다. 김천도 김태환처럼 전진하는 풀백을 썼다. 차이를 확인하려면 풀백이 올라선 다음 공을 안으로 돌려줄 동료와 뒷공간을 지킬 동료가 동시에 있었는지 봐야 한다.",
    "강원은 공격지역 패스 비중이 25.3%로 서울보다 높았다. 그런데 박스 안 슈팅 비중은 54.6%였다. 상대 골문 근처에서 공을 주고받아도 슛 자리가 자동으로 가까워지지는 않는다."
  ]:[
    "김포는 32경기 모두 3-4-3, 화성은 25경기를 이 모양으로 시작했다. 화성의 안산전에서 플라나는 오른쪽에서 안으로 이동하며 1골 1도움을 올렸다. 공격수가 안으로 움직이면 옆줄은 비고, 윙백이 그 길을 쓸 수 있다.",
    "반대로 수원삼성과 충북청주는 공을 오래 가졌지만 패스 100회당 슈팅이 3.05개와 2.38개로 갈렸다. 비슷한 점유율의 두 팀을 따로 비교하면 공을 돌리는 시간보다 공격을 슛으로 끝내는 빈도에 차이가 보인다.",
    "파주는 패스 100회당 슈팅이 3.24개로 수원삼성보다 많았다. 다만 경기당 패스가 313.2회로 수원삼성의 462.3회보다 적었다. 패스 대비 슛이 많아도 한 경기에 슛을 더 많이 했다고 읽을 수 없다."
  ];
  return hero(`${lg.name}　/　기술 보고서`,lead,intro,diagram(k1),
    note("오른쪽으로 공격하는 가상 훈련 장면이다. 1~3단계를 눌러 공의 길과 선수 움직임을 짚어 볼 수 있다.")+
    jump([["rv-pattern","시즌 경향"],["rv-coach","코칭 노트"],["rv-case","경기 분석"],["rv-final","마지막 15분"]]))+
    section("rv-pattern","01","시즌 경향",k1?"같은 4-4-2, 다른 슛 자리":"세 명으로 출발해도 공격의 답은 여럿이다",
      duo(forms(l,k1),comparison(...(k1?[T.SEO,T.GIM]:[T.SSB,T.CBC])))+
      copy(text[0])+copy(text[1])+
      `<aside class="rv-aside"><h3>반대 사례로 확인하기</h3>${copy(text[2])}</aside>`+
      note((k1?news(96469,"서울 수비 조합")+"　"+news(96105,"김태환의 역할"):news(96369,"플라나의 안산전")+"　"+news(96135,"김포 측면 변화"))+
        `　<a href="#/${lg.key}/teams/map">다른 팀과 비교 →</a>`))+
    shift(l)+
    section("rv-coach","03","코칭 노트",k1?"풀백이 달리면 반대쪽은 멈춘다":"오른쪽을 쓰고 싶을 때 왼쪽부터",
      duo(mini("공이 있을 때",copy(k1?
        "두 공격수 중 한 명이 내려오면 옆의 동료가 하프스페이스로 들어간다. 공을 잡은 풀백은 동료에게 주고 바깥으로 돈다. 상대가 풀백을 따라가면 안쪽에서 돌아서고, 멈추면 옆으로 내준다.":
        "상대 공격수 둘이 중앙을 막으면 뒤의 세 명이 수적 우위를 갖는다. 왼쪽에서 두 번 연결해 상대를 끌어낸다. 반대쪽 윙백은 공이 넘어오기 전에 안으로 좁히지 않는다.")),
      mini("상대가 막아섰을 때",copy(k1?
        "상대가 골문 앞을 먼저 지키면 높은 크로스만 반복하기 쉽다. 한 명이 가까운 골대로 달려 수비를 끌고, 뒤늦게 들어오는 동료에게 컷백을 보낸다. 반대쪽 풀백은 중앙 가까이 남아 역습 길을 막는다.":
        "상대 풀백이 윙백에게 달려오면 그 뒤를 노린다. 따라오지 않으면 윙백이 공을 몰고 전진한다. 공이 가로지르는 사이 끊길 수 있으니 중앙 한 명은 공보다 뒤에 남는다.")))+
      `<div class="rv-aside">${copy(k1?
        "훈련 제안　옆줄부터 골문까지 공격 4명과 수비 3명을 둔다. 컷백을 받은 세 번째 선수가 바로 슛한 횟수와 공을 잃자마자 상대가 중앙으로 빠져나간 횟수를 함께 센다.":
        "훈련 제안　운동장을 세로 세 구역으로 나눈다. 한쪽에서 반대편까지 공을 보낸 뒤 세 번의 패스 안에 슛을 시도한다. 반대쪽 선수가 공을 받을 때 정면을 보고 있었는지도 기록한다.")}</div>`+
        note("도식과 훈련은 전술 원리를 설명하기 위해 구성했다. 실제 경기의 패스 궤적이나 감독 지시를 복원한 자료는 아니다."))+
    section("rv-case","04","경기 분석",k1?"엄원상이 만든 두 갈래의 위협":"루이스에게 향한 공, 다른 두 마무리",
      duo(timeline(fixture),`<div class="rv-reading"><h3>연맹이 기록한 장면</h3>${copy(k1?
        "대전과 울산의 마지막 라운드. 전반 4분 엄원상이 돌파 뒤 패스로 마사의 골을 도왔다. 29분에는 자신이 발리슛으로 마무리했다. 네 골이 모두 전반에 나왔다.":
        "수원삼성과 경남의 33라운드. 후반 19분 김주찬이 올린 크로스를 루이스가 헤더로 넣었다. 7분 뒤 본인이 얻어 낸 페널티킥까지 성공시켰다.")}<h3>다시 볼 지점</h3>
        ${copy(k1?
        "같은 선수가 한 번은 동료에게 길을 열고 한 번은 직접 끝냈다. 수비 입장에선 공을 가진 선수만 쫓다 그가 패스 뒤 다시 들어올 자리를 놓치지 않았는지 점검할 장면이다.":
        "두 골을 같은 공격 방식의 성과로 묶을 수 없다. 첫 골은 공을 올리는 순간과 공격수의 도착을 맞추는 문제다. 두 번째는 문전에서 직접 반칙을 얻은 뒤 멈춘 공을 차는 별도의 상황이다.")}
        ${news(k1?97000:96867,k1?"38라운드 연맹 경기평":"33라운드 연맹 경기평")}
        <div class="rv-video">${(k1?[["Pn0O55Ug3zk","4분 마사의 골"],["8XC76TiZH7Y","29분 엄원상의 골"]]:[["3jDbK9Qy3sE","64분 루이스의 헤더"],["MvDoAAzMz5Q","71분 루이스의 PK"]]).map(([code,label])=>external("https://www.youtube.com/watch?v="+code,label)).join("　")}</div></div>`))+
    section("rv-final","05","경기 운영","끝날 때까지 남겨 둔 선택지",
      factStrip([["전체 득점",n(sum(rows,m=>m.goals.length))+"골"],["75분 이후",sum(cs,c=>c.bins[5][0])+"골"],["교체 득점",sum(cs,c=>c.subs)+"골"]])+
      copy(k1?"대전은 75분 이후 22골을 넣었고, 교체로 들어온 선수가 경기 전체에서 19골을 넣었다. 같은 선수가 두 조건에 모두 해당할 수 있다. 8월 울산전에서 루빅손이 넣은 결승골이 그런 예다.":
        "대구의 교체 득점은 18골이었다. 하지만 90분 뒤 승점은 오히려 4점 줄었다. 벤치에서 나온 선수가 얼마나 넣었는지와 마지막 몇 분의 실점까지 버텼는지는 따로 읽어야 한다.")+
      copy("다음 시즌에는 교체 직전의 점수와 남은 시간을 맞춘 뒤 슛 위치와 상대의 역습 횟수를 함께 살펴볼 만하다. 추격하는 팀이 공격수를 더 투입하는 경우가 있어 득점 합계 하나로 교체의 효과를 단정하기 어렵다.")+
      note("75분 이후는 후반 30분부터 종료까지다. 교체 득점은 경기 전체를 센다.")+
      `<a class="rv-link" href="${base}/fan">팬 리뷰에서 90분 뒤 승점 비교하기 →</a>`)+
    methods(note(news(94435,"연맹 기술연구그룹의 활동 소개")+"　"+news(k1?97000:96867,"연맹 라운드 평가")+"　팀 지표는 포털 선수 기록을 합산한 사이트 팀 모델과 포털의 점유율·기대득점을 사용했다. 패스·슈팅 비중은 포털에서 90분 이상 뛴 선수 기록을 합산했다. 선발 진형은 실제 경기 중의 변화까지 뜻하지 않는다."));
}
function fanQuestions() {
  return fold("팬들의 질문은 어디서 골랐나요?",`
    ${copy("FM코리아 국내축구와 플래이유스에서 연결되는 추꾸 국내축구의 공개 검색 목록에서 제목과 요약을 살폈다. 게시판 본문과 댓글은 접근이 제한됐다. 여러 해의 질문을 주제 선정에만 참고했고, 팬 전체의 의견이나 관심 순위로 해석하지 않았다.")}
    <ul class="rv-sources">
    <li>승강 규정과 뒤집힌 승점　${external("https://www.fmkorea.com/10611038375","FM코리아 대진 정리")}　${external("https://www.fmkorea.com/6274221264","극장골과 순위")}</li>
    <li>관중과 직관　${external("https://www.fmkorea.com/10630988125","승점과 관중 그래프")}　${external("https://www.chuggu.net/football_k/101550456","추꾸 정규리그 관중")}</li>
    <li>팀별 결산과 전술　${external("https://www.chuggu.net/football_k","추꾸 시즌 리뷰 행사 게시판")}　${external("https://www.fmkorea.com/10168566126","두 리그의 4-4-2")}</li>
    </ul>${note("경기 숫자와 선수 기록은 연맹 공개 자료를 기준으로 다시 집계했다.")}`);
}

const lateGames=l=>matches.filter(m=>m.regular&&m.league===l&&clubs[m.home].rows.find(r=>r.m===m).added!==0);
function honour(lg){
  const top=lg.teams[0],rows=all.filter(m=>m.league===Number(lg.key[1]));
  const leader=key=>season.filter(p=>p.league===top.league&&p.officialRank?.[key]===1)
    .map(p=>`<a href="${pHref(p)}">${esc(p.ko)} ${p.regular[key]}${key==="g"?"골":"도움"}</a>`).join(" · ");
  return mini(lg.name+"　"+rows.length+"경기",`<div class="rv-champ">${team(top.id)}<b>${top.pts}점</b></div>`+
    note(`우승　${wdl(top)} · ${top.gf}득점 ${top.ga}실점`)+
    factStrip([["득점 1위",leader("g")],["도움 1위",leader("a")]])+
    copy(lg.key==="k1"?"서울은 2위 대전에 승점 15점 앞섰다. 울산에서는 야고와 이동경이 각각 리그 득점과 도움 1위를 가져갔다.":
      "수원삼성 루이스의 17골은 김포 10골과 수원 7골을 합친 값이다. 도움은 반데이라와 세라핌이 12개로 같고 연맹 순위표의 1위는 반데이라다.")+
    `<a class="rv-link" href="#/${lg.key}/teams">전체 순위표 →</a>`);
}
function audience(l,lg) {
  const rows=all.filter(m=>m.league===l);
  const total=sum(rows,m=>m.crowd);
  const high=[...rows].sort((a,b)=>b.crowd-a.crowd)[0];
  const sorted=lg.teams.map(t=>clubs[t.id]).sort((a,b)=>b.crowd/b.home.games-a.crowd/a.home.games);
  const avg=c=>c.crowd/c.home.games;
  const line=c=>bar(team(c.team.id),avg(c),avg(sorted[0]),n(avg(c))+"명");
  return mini(lg.name+"　"+n(total)+"명",note("홈 평균 관중 상위 세 팀")+sorted.slice(0,3).map(line).join("")+
    copy(`가장 많이 모인 날은 ${high.date} ${name(high.home)}와 ${name(high.away)}의 경기였다. ${n(high.crowd)}명이 ${high.scores.join("–")} ${l===1?"무승부를":"역전승을"} 지켜봤다.`)
    +matchLink(high,"최다 관중 경기")+fold("나머지 "+(sorted.length-3)+"팀 평균 관중",sorted.slice(3).map(line).join("")));
}
const metrics=[
  ["added","90분 뒤 승점","뒤진 채로 후반 45분이 됐어도 끝나기 전에 동점이면 +1점이다. 골을 더 넣어도 승패가 그대로면 0점이다.","점"],
  ["gained","되찾은 승점","한 번이라도 뒤진 경기에서 끝내 이기거나 비겨 챙긴 승점을 합쳤다.","점"],
  ["lost","놓친 승점","한 번이라도 앞선 뒤 비기거나 패한 경기에서 놓친 승점이다. 앞선 적이 많은 팀은 잃을 기회도 많다.","점"],
  ["subs","교체 득점","교체로 들어와 넣은 골을 경기 전체에서 셌다. 교체한 시간과 당시 점수는 팀마다 다르다.","골"]
];
function ranks(index) {
  const [field,label,desc,unit]=metrics[index];
  function column(lg) {
    const list=lg.teams.map(t=>clubs[t.id]).sort((a,b)=>b[field]-a[field]);
    const max=Math.max(...list.map(x=>Math.abs(x[field])));
    const line=c=>bar(team(c.team.id),c[field],max,(index===0?signed(c[field]):c[field])+unit,c[field]<0);
    return mini(lg.name,list.slice(0,3).map(line).join("")+fold("나머지 "+(list.length-3)+"팀",list.slice(3).map(line).join("")));
  }
  return `<div class="rv-rank" data-rank="${index}" ${index?"hidden":""}>${note(`<b>${label}</b>　${desc}`)}
    ${duo(column(LG.k1),column(LG.k2))}</div>`;
}
function overall(){
  const changed=[lateGames(1).length,lateGames(2).length];
  return hero("두 리그를 한눈에　/　2026",`90분이 지난 뒤, ${changed[0]+changed[1]}경기의 승점이 바뀌었다`,
    `경기장을 조금 일찍 나섰다면 놓쳤을 극장골의 순간들이다. K리그1 ${changed[0]}경기, K리그2 ${changed[1]}경기에서 후반 45분 직전의 승·무·패가 뒤집혔다. 대전과 울산의 8월 경기는 그 7분을 가장 잘 보여준다.`,
    timeline(game(1,149)),
    jump([["rv-top","우승과 개인상"],["rv-race","순위와 승강"],["rv-late","극장골"],["rv-crowd","직관"]])+
    `<a class="rv-link" href="${teamRoot}">29개 구단 중 내 팀 고르기 →</a>`)+
    section("rv-top","01","시즌 결산","서울과 수원삼성이 정상에 선 방식",
      factStrip([["경기",n(all.length)+"경기"],["총 득점",n(sum(all,m=>m.goals.length))+"골"],["관중",n(sum(all,m=>m.crowd))+"명"]])+
      duo(honour(LG.k1),honour(LG.k2))+note("K리그1 파이널 라운드 포함 · K리그2 정규리그 기준. 선수 기록은 같은 리그 이적 전후를 합산했다."))+
    section("rv-race","02","순위와 승강","승점이 더 많은 제주가 왜 7위일까?",
      duo(mini("33라운드의 경계",grid(["구단","당시 승점","득점","최종"],["ICN","JEJ"].map(id=>{
        const t=T[id], at=record(clubs[id].rows.filter(r=>r.m.round<=33));
        return [team(id),at.pts,at.gf,t.rank+"위 · "+t.pts+"점"];
      }),"인천 제주 33라운드 비교")+copy("두 팀 모두 승점 46점. 더 많이 넣은 인천은 파이널 A로, 제주는 파이널 B로 갈렸다. 마지막 다섯 경기에서는 같은 그룹 안에서만 순위가 바뀐다. 최종 승점이 더 많은 제주도 7위가 가장 높은 자리였다.")+
      copy("김천은 10위로 끝냈지만 올해 대회요강에 따라 K리그2로 내려간다. 12위 광주는 남은 자리를 두고 서울 이랜드와 맞붙었다.")),
      mini("4위 대구가 올라간 길",copy("수원삼성과 수원FC가 곧바로 승격했다. 준플레이오프 두 경기는 모두 1–1. 무승부일 때 정규 순위가 앞선 팀이 올라가 서울 이랜드와 대구가 만났다. 대구가 이겨 승격했고 서울 이랜드는 광주를 상대했다.")+postscript())))+
    section("rv-late","03","종료 직전","우리 팀은 끝까지 본 보람이 있었을까?",
      copy("후반 45분부터 나온 골은 두 리그를 합쳐 148골이었다. 어느 팀이 그 시간에 가장 많이 웃었을까? 지고 있던 날, 앞서 있던 날, 벤치에서 시작한 선수의 기록도 나란히 볼 수 있다.")+
      `<div class="rv-filter" role="group" aria-label="비교 기록">${metrics.map(([,label],i)=>`<button data-rank-btn="${i}" type="button" aria-pressed="${!i}">${label}</button>`).join("")}</div>
        ${metrics.map((_,i)=>ranks(i)).join("")}`+note("팀 이름을 누르면 그 팀의 리뷰와 90분 이후 승점이 변한 경기 목록을 볼 수 있다. 동률은 최종 순위순이다."))+
    section("rv-crowd","04","직관","가장 많은 관중이 본 경기는 몇 골이 났을까?",
      duo(audience(1,LG.k1),audience(2,LG.k2))+
      note("한 팀이 홈에서 치른 경기 수로 나눴다. 같은 사람이 여러 번 방문해도 경기마다 센다."))+
    section("rv-archive","05","더 읽기","숫자로 읽는 다섯 가지 이야기",
      fold("기대득점 · 골 결정력 · 젊은 선수 · 외국인 득점 · 나이와 가치",previousStories())+fanQuestions()+methods()+
      `<a href="${teamRoot}" class="rv-link">내 팀의 시즌 돌아보기 →</a>`);
}

// Club pennants use the two profile colours. These are geometric motifs, not replica kits.
function pennant(t) {
  const [a,b]=kits[t.id];
  const group=[
    ["SEO","ICN","POH","BUC","SFC","GNM"],
    ["DJN","JBK","SSB","GMP","YGN","ANS"],
    ["ULS","ANY","GWJ","DGU","CNA","SNM","JND"],
    ["GWN","JEJ","GIM","SEL","HWS","BIP","PAJ","CHA","CBC","GMH"]
  ].findIndex(ids=>ids.includes(t.id));
  const shape=["M16 0V150M48 0V150M80 0V150","M-10 138L121 8 M-14 110L104 -8",
    "M0 18L55 54L110 18M0 38L55 74L110 38","M0 38H110 M0 93H110"][group];
  return `<svg class="rv-flag" viewBox="0 0 110 132" aria-hidden="true">
    <defs><clipPath id="flag-${t.id}"><path d="M4 5H106V105L55 128L4 105Z"/></clipPath></defs>
    <g clip-path="url(#flag-${t.id})"><path fill="${a}" d="M0 0H110V132H0Z"/>
    <path d="${shape}" stroke="${b}" stroke-width="${[16,12,9,17][group]}" fill="none"/>
    <path fill="#060608" opacity=".72" d="M0 50H110V86H0Z"/>
    <text x="55" y="76" text-anchor="middle" font-size="23" font-weight="850" letter-spacing="2" fill="white">${t.id}</text></g>
    <path d="M4 5H106V105L55 128L4 105Z" stroke="white" stroke-opacity=".32" fill="none" stroke-width="2"/></svg>`;
}
function picker(){
  const picked=key===lg.key;
  return `<div class="rv-picker"><div class="rv-label">내 팀 리뷰　/　2026</div>
    <h1>${picked?lg.name+"에서 응원하는 팀을 골라보세요":"어느 리그에서 뛰었나요?"}</h1>
    ${picked?leagueNav(true)+`<div class="rv-picks">${lg.teams.map(t=>`<a href="${teamLink(t)}" style="--shirt:${kits[t.id][0]}">${pennant(t)}<span>${t.ko}<small>${t.rank}위 · 승점 ${t.pts}</small></span></a>`).join("")}</div>`:
    `<div class="rv-choices">${Object.values(LG).map(l=>`<a href="${teamRoot}/${l.key}" class="rv-${l.key}"><b>${l.name} <span>→</span></b><small>${l.teams.length}개 팀 · 팀당 ${l.teams[0].p}경기</small><div>${l.teams.slice(0,5).map(pennant).join("")}</div></a>`).join("")}</div>`}
    </div>`;
}

function calendar(c) {
  const label=r=>`${r.m.date} ${name(r.side?r.m.home:r.m.away)}${r.side?" 원정":" 홈"} ${r.gf}–${r.ga} ${r.pts===3?"승":r.pts?"무":"패"}`;
  return `<figure class="rv-curve">
    <figcaption>${pennant(c.team)}<div><strong>${c.team.rank}위　${c.team.pts}점</strong><span>${wdl(c.team)}<br>${c.team.gf}득점 · ${c.team.ga}실점</span></div></figcaption>
    <div class="rv-form" aria-hidden="true">${c.rows.map(r=>`<i class="res-${r.pts}" style="--h:${Math.min(46,10+Math.abs(r.gf-r.ga)*8)}%"></i>`).join("")}</div>
    ${note("첫 경기부터 차례로　↑ 승　· 무　↓ 패　높이는 골 차")}
    ${fold("경기별 점수와 득점자",`<div class="rv-log">${c.rows.map(({m},i)=>`<details><summary>${label(c.rows[i])}</summary>${timeline(m)}</details>`).join("")}</div>`)}
  </figure>`;
}
function timeChart(c){
  const max=Math.max(...c.bins.flat());
  return mini("언제 넣고, 언제 내줬을까?",`<div class="rv-key"><span>득점</span><span>실점</span></div>
    <div class="rv-clock">${c.bins.map(([gf,ga],i)=>`<div>
      <div>${[gf,ga].map(v=>`<b style="height:${v*82/max}%"><span>${v}</span></b>`).join("")}</div>
      <small>${["0–14","15–29","30+","45–59","60–74","75+"][i]}</small></div>`).join("")}</div>
    ${note("단위는 분 · 30+는 전반 30분부터 전반 종료, 75+는 후반 30분부터 경기 종료까지다.")}
    ${copy(`마지막 구간에서 ${c.bins[5][0]}골을 넣고 ${c.bins[5][1]}골을 내줬다. 후반 막판 승점은 ${signed(c.late)}점이었다.`)}`);
}
function summaryStats(c){
  const list=c.rows.filter(r=>r.added!==0);
  return mini("경기의 첫 골과 마지막 휘슬",grid(["상황","전적","승점"],[["선제골",c.first],["먼저 실점",c.behind],["한 골 차",c.narrow]].map(([k,x])=>[k,wdl(x),x.pts]),"득점 상황별 성적")+
    note("0–0으로 끝난 "+c.draw0+"경기는 선제골과 먼저 실점한 경기에서 제외했다.")+
    factStrip([["되찾은 승점",c.gained+"점"],["놓친 승점",c.lost+"점"]])+
    (list.length?fold("90분 뒤 승점이 달라진 "+list.length+"경기",list.map(r=>`<div class="rv-change"><h4>${r.m.date}　${signed(r.added)}점</h4>${timeline(r.m)}</div>`).join("")):note("90분 뒤 승점이 달라진 경기는 없었다.")));
}
function penaltyArea(t){
  const lines=[1,...t.form.split("-").map(Number)];
  const dots=lines.map((count,i)=>Array.from({length:count},(_,j)=>`<circle cx="${23+i*254/(lines.length-1)}" cy="${(j+.5)*148/count+6}" r="7.5" stroke="#13131a" stroke-width="2" fill="${i?"var(--pc)":"#fff"}"/>`).join("")).join("");
  return `<figure class="rv-shape">
    <figcaption>${t.form}　<span>${t.p}경기 중 ${t.lineup.uses}회</span></figcaption>
    <svg viewBox="0 0 300 160" role="img" aria-label="${t.form} 배치, 왼쪽 골키퍼부터 오른쪽 공격수 순">
      <g fill="none" stroke="currentColor" opacity=".33"><path d="M4 4H296V156H4Z M150 4V156 M4 38H53V122H4 M296 38H247V122H296 M4 61H23V99H4 M296 61H277V99H296"/><circle cx="150" cy="80" r="26"/></g>${dots}</svg>
    ${note("가장 자주 쓴 선발 진형 · 공격 방향 →")}</figure>`;
}
function people(t) {
  const candidates=window.KL.players.filter(p=>p.team===t.id&&p.club&&!p.identityReview);
  const best=k=>{
    const count=Math.max(...candidates.map(p=>p.club[k]));
    if(!Number.isFinite(count))return "기록 확인 중";
    return candidates.filter(p=>p.club[k]===count).map(p=>`<a href="${pHref(p)}">${esc(p.ko)} ${count}${k==="g"?"골":"도움"}</a>`).join(" · ");
  };
  return factStrip([["팀 최다 득점",best("g")],["팀 최다 도움",best("a")]])+note("해당 구단에서 뛴 정규 기록 기준 · 이적한 선수도 포함");
}
function clubPage(t){
  const c=clubs[t.id],id=t.id;
  const [number,title,intro,scene,question,observation,cue]=window.KLClubEssays[id];
  const fixture=c.rows.find(r=>r.m.game===number).m;
  const crowd=c.rows.filter(r=>!r.side).sort((a,b)=>b.m.crowd-a.m.crowd)[0].m;
  const last=postscript(id);
  const playerView=`<a href="${tHref(t)}" class="rv-link">${esc(t.ko)} 베스트 11과 전체 기록 →</a>`;
  const idx=lg.teams.indexOf(t),other=lg.teams[(idx+1)%lg.teams.length];
  const followup=id==="GWJ"?news(96993,"광주의 11월 반등"):id==="GWN"?news(96935,"최병찬의 인천전"):id==="DJN"?news(97000,"대전의 마지막 라운드"):id==="SSB"?news(96867,"루이스의 경남전"):"";
  return `<div class="rv-back"><a href="${teamRoot}/${lg.key}">← ${lg.name} 팀 선택</a><a href="${teamRoot}">리그 변경</a></div>`+
    hero(lg.name+"　/　"+esc(t.ko),title,intro,calendar(c),
      jump([["rv-game","기억할 경기"],["rv-trend","시즌 흐름"],["rv-look","전술 포인트"]])+playerView)+
    section("rv-game","01","기억할 경기",`${name(fixture.home)} vs ${name(fixture.away)} · ${fixture.goals.length}골의 흐름`,
      duo(timeline(fixture),`<div class="rv-reading"><h3>${name(id)} 팬의 시선</h3>${copy(scene)}
        ${note(`이날 선발 진형　${name(fixture.home)} ${formatForm(fixture.forms[0])} · ${name(fixture.away)} ${formatForm(fixture.forms[1])}`)}
        ${people(t)}</div>`))+
    section("rv-trend","02","시즌 흐름","첫 골과 마지막 15분, 결과가 어떻게 달라졌나",
      duo(timeChart(c),summaryStats(c))+
      duo(mini("집에서와 밖에서",grid(["장소","전적","골","승점"],[["홈",c.home],["원정",c.away]].map(([l,r])=>[l,wdl(r),r.gf+"–"+r.ga,r.pts]),"홈 원정 성적")+
        note("골은 득점–실점 순서")+
        copy(`홈 평균 관중은 ${n(c.crowd/c.home.games)}명. 가장 많이 모인 날은 ${crowd.date} ${name(crowd.away)}전으로 ${n(crowd.crowd)}명이 찾았다.`)+matchLink(crowd,"최다 관중 경기")),
      mini("초반과 막판의 승점",c.quarters.map((q,i)=>bar(`${1+Math.round(i*t.p/4)}–${Math.round((i+1)*t.p/4)}경기`,q.pts,3*Math.ceil(t.p/4),q.pts+"점")).join("")+
        copy(`첫 ${c.early.games}경기에서 ${c.early.pts}점, 다음 ${c.end.games}경기에서 ${c.end.pts}점을 얻었다. 경기 순서는 실제로 치른 날짜 기준이다.`))))+
    section("rv-look","03","전술 포인트",question,
      duo(penaltyArea(t),`<div class="rv-reading">${copy(observation)}<h3>다시 볼 때는</h3>${copy(cue)}
      ${news(t.lineup.seq,"연맹의 구단·선수 분석")}　${followup}</div>`))+
    (last?section("rv-end","04","정규리그 이후","한 경기씩 따라가는 승격과 잔류",last):"")+
    methods()+`<nav class="rv-end" aria-label="다른 리뷰"><a href="${teamRoot}/${lg.key}">${lg.name} 팀 선택</a><a href="${teamLink(other)}">${esc(other.ko)} 리뷰 →</a></nav>`;
}

if(club)theme(club.id);
const title=club?club.ko+" 시즌 리뷰":mine?"내 팀 리뷰":fan?"전체 리뷰":lg.name+" TSG 전술 리뷰";
document.title=title+" · 2026 K리그 컬러스";
view.innerHTML=`<article class="review">
  <div class="rv-mast"><span>2026 시즌 리뷰</span>
  ${nav("분석",[[base+"/tsg","TSG",!fan],[base+"/fan","팬 리뷰",fan]],"rv-main")}</div>
  <div class="rv-sub">${fan?nav("팬 리뷰",[[base+"/fan","전체 리뷰",!mine],[teamRoot,"내 팀 리뷰",mine]]):leagueNav(false)}
    ${mine&&!club?"":note((fan?"":"K리그 컬러스가 TSG 관점에서 쓴 독립 리뷰입니다.<br>")+"밑줄을 누르면 용어 풀이가 열려요.")}</div>
  ${fan?(mine?(club?clubPage(club):picker()):overall()):technical()}
</article>`;
const root=view.querySelector(".review");
root.addEventListener("click",event=>{
  const step=event.target.closest("[data-phase-btn]");
  if(step){
    const board=step.closest(".rv-board"), i=step.dataset.phaseBtn;
    board.dataset.phase=i;
    board.querySelectorAll("[data-phase-btn]").forEach(b=>b.setAttribute("aria-pressed",String(b===step)));
    board.querySelectorAll(".rv-phase").forEach((el,j)=>el.hidden=+i!==j);
  }
  const choice=event.target.closest("[data-rank-btn]");
  if(choice){
    root.querySelectorAll("[data-rank-btn]").forEach(b=>b.setAttribute("aria-pressed",String(b===choice)));
    root.querySelectorAll("[data-rank]").forEach(el=>el.hidden=el.dataset.rank!==choice.dataset.rankBtn);
  }
});
};
