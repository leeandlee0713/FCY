/* A single, non-blocking note, shared by tables, profiles and calculators. */
(() => {
"use strict";
const words = {
 xg90:"페널티킥을 빼고, 슛한 자리에서 보통 몇 골이 나오는지 더해 90분 기준으로 바꿔요. 0.5면 두 경기 한 골꼴의 기회예요.",
 xg:"페널티킥은 빼요. 비슷한 슛 10개 중 3개가 들어가는 자리라면 0.3골로 세어 한 시즌 동안 더해요.",
 npg:"페널티킥으로 넣은 골을 빼고, 경기 중에 넣은 골과 프리킥 골 등을 세요.",
 fin:"페널티킥을 뺀 실제 골을 기대한 골로 나눠요. 2골을 기대한 기회에서 3골을 넣으면 1.5배예요.",
 xa90:"패스가 골로 이어질 만했는지를 키패스와 도움으로 짐작한 값이에요. 패스 장면마다 따로 잰 값은 아니에요.",
 sh90:"골을 넣으려고 공을 찬 횟수예요. 머리로 골문을 노린 것도 포함해요.",
 sot90:"골이 됐거나 골키퍼 등이 막지 않았다면 골문 안으로 들어갔을 슛이에요.",
 box90:"골문 앞 큰 네모 안에서 때린 슛이에요. 가까워서 좋은 기회가 많아요.",
 out90:"골문 앞 큰 네모 밖에서 멀리 찬 슛이에요.",
 shBlk90:"내가 찬 슛이 상대 수비에 맞아 골문까지 가지 못한 횟수예요.",
 off90:"동료가 공을 줄 때 상대 수비보다 너무 앞서 있다가 반칙이 된 횟수예요.",
 drb90:"공을 발에 두고 상대를 제친 횟수예요.",drbP:"상대를 제치려 시도한 것 중 성공한 비율이에요.",
 cc90:"동료가 바로 슛할 수 있게 준 마지막 패스예요. 슛이 빗나가도 세요.",
 fld90:"상대가 나를 밀거나 발을 걸어 우리 팀이 반칙을 얻은 횟수예요.",
 acp90:"내가 보낸 공을 같은 팀 선수가 받은 횟수예요.",
 pas:"동료에게 보낸 공이 잘 도착한 비율이에요. 10번 중 8번이면 80%예요.",
 prg90:"상대 골문 쪽으로 공을 보내 동료에게 연결한 횟수예요.",
 prgP:"앞으로 보낸 패스 중 동료가 받은 비율이에요.",
 ftp90:"경기장을 셋으로 나눌 때 상대 골문에 가장 가까운 구역에서 연결한 패스예요.",
 ftpP:"상대 골문에 가까운 구역에서 시도한 패스 중 동료가 받은 비율이에요.",
 lb90:"멀리 있는 동료에게 한 번에 공을 보낸 뒤 연결된 횟수예요.",
 lbP:"멀리 보낸 공 중 동료가 받은 비율이에요. 한 번에 수비를 넘길 때 자주 써요.",
 crs90:"경기장 옆에서 골문 앞으로 올려 동료에게 연결한 공이에요.",
 crsP:"옆에서 골문 앞으로 보낸 공 중 동료에게 연결된 비율이에요.",
 lat90:"공을 옆으로 보내 동료와 연결한 횟수예요. 반대쪽 빈 곳을 찾을 때 써요.",
 bwd90:"뒤쪽 동료에게 공을 돌린 횟수예요. 상대가 몰려올 때 빠져나갈 수 있어요.",
 bm90:"공을 받거나 다루다 실수해서 공을 놓친 횟수예요.",
 tkl90:"발을 뻗어 상대가 몰고 가던 공을 빼앗은 횟수예요.",tklP:"상대 발에서 공을 빼앗으려 시도해 성공한 비율이에요.",
 int90:"상대가 동료에게 보낸 패스를 중간에 가로챈 횟수예요.",
 cut90:"상대가 보낸 공이 더 앞으로 가지 못하게 길을 끊은 횟수예요.",
 clr90:"우리 골문 근처에서 위험한 공을 멀리 걷어낸 횟수예요.",
 rec90:"주인이 없는 공을 먼저 따내 우리 팀 공으로 만든 횟수예요.",
 blk90:"상대 슛이나 공의 길을 몸으로 막아낸 횟수예요.",
 aer:"공중에 뜬 공을 두고 상대와 겨뤄 이긴 비율이에요.",aer90:"높이 뜬 공을 두고 상대와 다툰 횟수예요.",
 duel:"땅에 있는 공을 놓고 상대와 겨뤄 이긴 비율이에요.",duel90:"땅에 있는 공을 두고 상대와 겨룬 횟수예요.",
 fls90:"상대를 밀거나 발을 거는 등 반칙을 한 횟수예요.",
 fk90:"상대 반칙 뒤 멈춘 공을 다시 찬 횟수예요.",ck90:"상대가 골라인 밖으로 보낸 공을 모서리에서 찬 횟수예요.",
 ti90:"옆줄 밖으로 나간 공을 두 손으로 던져 경기를 다시 시작한 횟수예요.",
 ga90:"골키퍼가 한 경기 90분을 뛴다고 보면 몇 골을 내줬는지 보여줘요. 낮을수록 적게 내줬어요.",
 cs:"상대에게 한 골도 허용하지 않은 경기 수예요.",csp:"뛴 경기 중 한 골도 내주지 않은 경기의 비율이에요.",
 ap:"슛이나 패스, 수비처럼 경기에서 한 행동에 점수를 주어 더한 연맹 기록이에요. 오래 뛸수록 쌓일 수 있어요.",
 ga:"직접 넣은 골과 동료가 골을 넣도록 도운 횟수를 더해요.",
 n90:"짧게 뛴 선수도 비교하려고 90분을 뛰었다고 보고 계산해요. 45분에 슛 1개면 90분당 2개예요.",
 adj:"2번 중 2번 성공과 100번 중 100번은 달라요. 시도한 횟수가 적으면 평균에 더 가깝게 계산해요.",
 poss:"공이 우리 팀 발에 있던 시간의 비율이에요. 60%면 상대보다 더 오래 공을 가졌어요.",
 pass:"한 경기에서 동료에게 공을 몇 번 보내려고 했는지 보여줘요. 실패한 패스도 세요.",
 gklong:"골키퍼가 준 패스 중 멀리 한 번에 보낸 비율이에요.",
 back:"팀의 모든 패스 시도 중 골키퍼와 중앙 수비수가 보낸 몫이에요.",
 long:"전체 패스 중 멀리 한 번에 보낸 비율이에요. 높으면 중원을 건너뛰는 장면이 많을 수 있어요.",
 fwd:"성공한 패스 중 상대 골문 쪽으로 보낸 패스가 차지하는 몫이에요.",
 tilt:"성공한 패스 중 상대 골문에 가까운 3분의 1 구역에서 연결한 비율이에요.",
 shotpass:"패스를 100번 시도할 때 슛을 몇 번 했는지 봐요. 적은 패스로 슛하면 커져요.",
 aerial:"공을 놓고 겨룬 횟수 중 공중에서 다툰 비율이에요. 얼마나 많이 이겼는지는 따로 봐요.",
 crossdep:"상대 골문 쪽에서 패스 100개를 연결할 때 옆에서 골문 앞으로 공을 몇 번 올렸는지 봐요.",
 wide:"동료의 슛을 만든 패스 중 풀백과 윙어가 해낸 몫이에요. 패스한 장소를 직접 잰 값은 아니에요.",
 drib:"패스 100번을 시도하는 동안 직접 공을 몰고 상대를 몇 번 제치려 했는지 봐요.",
 box:"모든 슛 중 골문 앞 큰 네모 안에서 찬 비율이에요.",
 intens:"한 경기에서 태클을 하거나 상대 공을 끊은 횟수예요. 공을 많이 가진 팀과 적게 가진 팀을 같이 볼 수 있게, 리그에서 점유율에 따라 달라지는 만큼만 빼고 점유율 50% 기준으로 맞췄어요.",
 deep:"수비할 때 공을 걷어내거나 몸으로 막는 행동이 차지하는 몫이에요.",
 height:"수비수를 뺀 선수들이 얼마나 자주 공을 끊으려 했는지 봐요. 100이면 골키퍼를 뺀 팀 평균과 같아요. 실제 위치는 알 수 없어요.",
 shots:"팀이 한 경기에 골문을 향해 슛한 평균 횟수예요.",cross:"한 경기에서 옆줄 쪽에서 골문 앞으로 올린 공의 평균 횟수예요.",
 press:"한 경기에서 상대에게서 공을 되찾은 평균 횟수예요.",att:"홈경기 한 경기에 평균 몇 명이 보러 왔는지 보여줘요.",
 occ:"경기장 좌석 중 관중이 채운 자리의 비율이에요.",pay:"2025년에 구단이 선수들에게 지급한 연봉을 모두 더했어요.",
 avgAge:"오래 뛴 선수의 나이를 더 많이 반영해요. 그라운드 위 팀의 나이를 짐작할 수 있어요.",
 u22Share:"모든 선수의 출전시간 중 22세 이하 선수가 뛴 몫이에요.",
 pct:"같은 리그의 비교 대상 사이에서 내 위치예요. 80이면 약 100명 중 80명보다 앞선다는 뜻이에요. 동점이면 가운데 자리를 써요.",
 grade:"백분위 90 이상은 S, 70 이상 A, 30 이상 B, 10 이상 C, 그 아래 D예요. 많이 하는 행동도 높게 나와요. 팀이나 선수 전체의 성적표는 아니에요.",
 groupScore:"같은 리그, 같은 포지션에서 각 기록의 백분위를 평균 낸 뒤 다시 줄을 세워요. 90점이면 그 영역에서 상위 10%쯤이에요.",
 sim:"슛, 패스, 수비처럼 공통 기록이 가까울수록 100점에 가까워져요. 80점이 영입 성공 확률 80%라는 뜻은 아니에요.",
 teamSim:"공을 돌리고, 전진하고, 공격하고, 수비하는 네 부분을 똑같이 봐요. 진형은 넣지 않아요. 16개 기록이 비슷할수록 100점에 가까워요.",
 weight:"더 중요하게 보고 싶은 기록의 숫자를 높여요. 2면 1인 영역의 두 배로 보고 0이면 빼요.",
 z:"기록마다 단위가 달라요. 평균에서 얼마나 멀리 있는지 같은 눈금으로 바꾸면 패스와 슛도 비교할 수 있어요.",
 pca:"팀 간 차이가 가장 잘 드러나는 방향 두 개를 뽑아 그린 지도예요. 설명력은 원래 차이를 이 그림이 얼마나 담았는지를 말해요.",
 act:"공을 오래 갖고 상대 진영에서 공격하고 다시 공을 따내는 모습이 자주 보일수록 높아요.",
 own:"패스 수와 성공률, 점유율로 공을 지키며 경기하는 모습을 봐요.",
 directness:"짧게 패스를 잇기보다 한 번에 앞쪽으로 공을 보내면 높아져요.",
 tempo:"적은 패스로 앞으로 가고 수비에도 자주 나서면 높아요. 달리기 속도를 뜻하지 않아요.",
 build:"골키퍼나 수비수가 짧은 패스로 공격을 시작하는 모습이에요.",
 prog:"중간에 패스를 많이 주고받지 않고 상대 골문 쪽으로 곧장 공을 보내는 모습이에요.",
 route:"골을 노릴 때 경기장 옆이나 가운데 중 어디를 주로 이용하는지 봐요.",
 def:"점유율을 감안한 수비 행동 횟수와 걷어내기·블록 비중, 수비수가 아닌 선수의 수비 행동 비중을 봐요. 위치는 알 수 없어요.",
 shape:"골키퍼를 빼고 수비부터 앞쪽 순서로 읽어요. 4-4-2는 수비 네 명, 중원 네 명, 공격 두 명이에요.",
 xi:"골문을 위로 보고 왼쪽은 L, 오른쪽은 R이에요. B는 수비, WB는 옆줄을 오가는 수비, M은 중원, W는 측면 공격, ST는 최전방, GK는 골키퍼예요.",
 pv:"계약이 끝나기 전까지 이 선수가 팀에 얼마나 도움이 될지, 팔면 얼마를 받을지 돈으로 바꿔 본 값이에요.",
 squadPv:"현재 소속 선수들의 구단 보유가치를 모두 더했어요. 실제로 쓴 돈과는 달라요.",
 q:"경기에서 한 여러 행동과 출전 기록을 묶어 이 사이트가 매긴 점수예요. 공식 평점은 아니에요.",
 uv:"계약 기간에 선수가 팀에 더해 줄 승점을 돈으로 바꾼 값이에요.",
 ev:"다른 팀에 선수를 보낼 때 받을 만한 금액을 짐작해요.",
 op:"어린 선수가 앞으로 더 잘할 가능성을 돈으로 바꿔 더해요.",
 wage:"구단이 지급한 총액을 출전시간과 활약 등에 따라 나눈 가정이에요. 개인이 실제로 받은 돈은 알 수 없어요.",
 par:"다른 선수가 대신 뛰었을 때보다 승점을 얼마나 더 벌어 줄지 예상해요.",
 annual:"선수가 한 시즌에 더 벌어 줄 승점을 돈으로 바꿔 봐요.",
 range:"가정을 바꿨을 때 금액이 얼마나 달라질 수 있는지 보여줘요. 실제로 이 안에 들어간다는 보장은 없어요.",
 kpv:"선수의 활약, 계약, 병역, 영입할 팀의 조건을 바꿔 이적료를 짐작하는 기존 계산기예요.",
 best:"과거 K리그 실제 이적료를 가장 가깝게 맞힌 방법으로 계산해요. Transfermarkt 시장가가 있으면 TFM-X, 없으면 KPV를 써요.",
 err80:"과거 실제 이적료 10건 중 8건이 예상가의 이 범위 안에 들었어요. 비싼 선수일수록 금액 범위도 넓어져요.",
 tfmx:"Transfermarkt 시장가와 나이, 이적 경로, 사고파는 구단 수준으로 이적료를 짐작해요. K리그 이적 100건과 해외 이적 기록으로 맞췄어요.",
 vBase:"여러 조건을 따지기 전에 계산을 시작하는 금액이에요.",
 mPerf:"얼마나 오래 뛰었고 골이나 도움 등을 얼마나 기록했는지 모아 값에 반영해요.",
 mAge:"나이에 따라 앞으로 더 뛸 수 있는 기간과 성장 가능성을 다르게 봐요.",
 mPos:"골키퍼, 수비수, 공격수처럼 맡은 자리에 따라 가격을 조정해요.",
 mContract:"계약이 오래 남으면 다른 팀이 데려갈 때 더 많은 돈이 들 수 있어요.",
 mMil:"군 복무로 팀을 떠날 수 있는 기간을 반영해요. 모르는 경우 나이로 가정해요.",
 mIntl:"국가대표 등 큰 무대에서 뛴 경험을 가격에 반영해요.",
 mBuyer:"어느 나라나 리그의 팀이 데려가느냐에 따라 다르게 계산해요.",
 mDistress:"선수를 빨리 팔아야 하는 팀은 더 낮은 가격을 받아들일 수 있다고 봐요.",
 mult:"시작 금액에 곱할 숫자예요. 1.2배면 10억이 12억이 되고, 0.8배면 8억이 돼요.",
 buy:"계약에 정한 금액을 내면 이적 협상을 시작할 수 있는 조건이에요.",
 fee:"계약이 남은 선수를 데려올 때 새 팀이 원래 팀에 낼 돈을 짐작해요. 선수 월급은 따로예요.",
 ageDec:"시즌 마지막 날 기준 나이예요. 생일을 모르면 계산에서 빼요.",
 seasonClub:"이적 직전 팀에서 정규리그에 몇 경기 나왔는지 봐요. 잠깐 교체로 뛴 경기도 한 경기예요.",
 routeFee:"국내 구단이 영입할 때와 해외 구단이 영입할 때를 나눠 이전 이적 사례와 비교해요.",
 mae:"예상과 실제로 알려진 돈의 차이를 평균 냈어요. 1억 적게, 3억 많이 예상했다면 평균 2억 차이예요.",
 medianPct:"알려진 금액에 비해 몇 %씩 빗나갔는지 작은 순서로 세워 가운데 값을 봐요.",
 logMAE:"예상한 값이 실제의 몇 배인지로 차이를 재요. 두 배 높거나 절반으로 낮으면 똑같이 틀렸다고 봐요. 작을수록 좋아요.",
 within20:"10억에 옮긴 선수라면 8억에서 12억까지 맞힌 경우만 세요.",
 median:"가격을 작은 순서대로 놓고 가운데 금액을 골라요. 아주 비싼 한 명의 영향이 작아요.",
};
Object.assign(words,{gkl:words.lbP,apGk:words.ap,acc:words.pas,direct:words.long,defi:words.intens});
const labels={
 "볼 점유율":"poss","시즌 np-xG":"xg","np-xG (PK 제외)":"xg","PK 제외 득점":"npg","슈팅":"sh90","키패스":"cc90","공중 경합 승률":"aer","차단":"cut90","전진 패스":"prg90","롱패스 성공률":"gkl","패스 성공":"acp90",
 "박스 안 슈팅 비중":"box","크로스 비중":"crossdep","측면 키패스 비중":"wide","패스 100회당 드리블":"drib",
 "평균 관중":"att","좌석 점유율":"occ","출전시간 가중 평균 나이":"avgAge","22세 이하 출전 비중":"u22Share","2025 연봉 총액":"pay","스쿼드 PV":"squadPv",
 "모델 평점":"q","사용가치":"uv","교환가치":"ev","성장 옵션":"op","추정 범위":"range","개인 연봉 추정":"wage","PV":"pv"
};
let anchor=null, note=null;
function close(){
  if(!anchor)return;
  anchor.setAttribute("aria-expanded","false");
  anchor.removeAttribute("aria-describedby");
  note.remove(); anchor=note=null;
}
function show(btn){
  if(btn===anchor)return close();
  close();
  const k=btn.dataset.help;
  if(!Object.hasOwn(words,k))return;
  anchor=btn;
  note=document.createElement("aside");
  note.className="metric-note";
  note.id="metric-note";
  note.setAttribute("role","tooltip");
  const title=document.createElement("strong");
  title.textContent=btn.textContent;
  const body=document.createElement("p");
  body.textContent=words[k]+(k.endsWith("90")&&!["xg90","ga90","xa90","n90"].includes(k)?" 90분 기준이에요.":"");
  note.append(title,body);
  (btn.closest("dialog[open]")||document.body).append(note);
  btn.setAttribute("aria-expanded","true");
  btn.setAttribute("aria-describedby",note.id);
  const r=btn.getBoundingClientRect(),w=note.offsetWidth,h=note.offsetHeight;
  const left=Math.min(innerWidth-w-10,Math.max(10,r.left+(r.width-w)/2));
  const top=r.bottom+h+12<=innerHeight?r.bottom+7:Math.max(8,r.top-h-7);
  Object.assign(note.style,{left:left+"px",top:top+"px"});
}
document.addEventListener("click",e=>{
  const btn=e.target.closest("[data-help]");
  if(btn){e.preventDefault();show(btn);}
  else if(!note?.contains(e.target))close();
},true);
const outside=e=>{if(anchor&&!anchor.contains(e.target)&&!note.contains(e.target))close();};
for(const event of ["pointerdown","focusin"])document.addEventListener(event,outside,true);
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&anchor){e.preventDefault();e.stopPropagation();close();}},true);
document.addEventListener("scroll",e=>{if(!note?.contains(e.target))close();},true);
for(const event of ["resize","hashchange","popstate"])window.addEventListener(event,close);
Object.assign(words,{
 feeLeague:"어느 리그에서 뛰었는지도 과거 이적료에 맞춰 반영해요. 같은 성적이라도 소속 리그에 따라 예상액이 달라져요.",
 price:"선수에게 쓴 돈과 팀이 따낸 승점을 보고 승점 하나를 얻는 데 얼마가 드는지 짐작해요.",
 disc:"다음 해에 얻을 도움은 지금보다 불확실해요. 그래서 먼 미래의 값일수록 조금씩 줄여요.",
 repl:"팀에 쉽게 데려올 수 있는 선수가 이 정도는 할 거라고 정한 기준점이에요.",
 growth:"한 살 더 먹으면 팀에 보탤 힘이 얼마나 바뀔지 정한 비율이에요.",
 bonus:"다른 나라의 팀들이 관심을 보이면 더 비싸질 수도 있다고 보고 더한 몫이에요.",
 gkFab:"골키퍼의 선방과 실점 같은 행동을 모아 점수로 나타낸 연맹 기록이에요.",
 block:"수비할 때 선수들이 모여서 상대가 지나갈 틈을 줄이는 모습이에요.",
 transition:"상대 공을 빼앗자마자 빈 곳으로 빠르게 공격하는 순간이에요.",
 overload:"공이 있는 쪽으로 동료들이 모여 상대 수비수보다 사람이 많게 만들어요.",
 zone:"중앙과 옆줄 사이의 공간이에요. 여기서 공을 받으면 패스와 슛을 모두 노릴 수 있어요.",
 playmaker:"수비수 앞쪽에서 패스로 공격 방향을 정해 주는 선수예요.",
 sp:"프리킥이나 코너킥처럼 공이 멈춘 뒤 약속한 움직임으로 기회를 만드는 상황이에요.",
});
const inline={
 "np-xG":"xg","기대득점":"xg","롱패스 비중":"long","전방 패스":"fwd","공격지역 패스":"tilt","키패스":"cc90",
 "점유율":"poss","공중 경합":"aerial","클린시트":"cs","22세 이하 출전 비중":"u22Share","점유율 보정 수비 행동":"intens",
 "세트플레이":"sp","세트피스":"sp","전환 공격":"transition","역습":"transition","하프스페이스":"zone","레지스타":"playmaker","측면 과부하":"overload",
 "낮은 블록":"block","중앙 블록":"block","빌드업":"build","개인 연봉":"wage","연봉 총액":"pay",
 "사용가치":"uv","교환가치":"ev","성장 옵션":"op","승점 1점의 시장가":"price","승점 시장가":"price","계약 계수":"mContract",
 "대체 수준 평점":"repl","기여승점":"par","연간 기여액":"annual","모델 평점":"q","ADIDAS POINT":"ap","영입 시장":"mBuyer",
 "시장 배수":"mult","연간 성장률":"growth","포지션 가중":"mPos","해외 이적 프리미엄":"bonus","할인율":"disc","활약도":"mPerf",
 "표준점수":"z","측면 키패스":"wide","매각 압박":"mDistress","바이아웃":"buy","기준가":"vBase","PV":"pv","KPV":"kpv",
 "시장계수":"mBuyer","잔여 계약":"mContract","백분위":"pct","성공률 보정":"adj","무실점":"cs"
};
const pattern=new RegExp(Object.keys(inline).sort((a,b)=>b.length-a.length).join("|"),"g");
// Only annotate text nodes, never interpolate page or user text as HTML.
function enrich(root){
  const review=root.querySelector(".review");
  const dictionary=review?{...inline,...window.KLReviewWords}:inline;
  const matcher=review?new RegExp(Object.keys(dictionary).sort((a,b)=>b.length-a.length).join("|"),"g"):pattern;
  const elements=review?[review]:root.querySelectorAll(".prose, .story h2, .story p, .formula, .kv dt, .kv dd, .k-m-foot span, .fold-body h2, .k-m-tracks .t3, .k-m-rng, .spotlight .lead, #tactics h3, .gm-prof b, .gm-prof small, .explain");
  for(const el of elements){
    const walk=document.createTreeWalker(el,NodeFilter.SHOW_TEXT),nodes=[];
    while(walk.nextNode())nodes.push(walk.currentNode);
    for(const node of nodes){
      if(node.parentElement.closest("button,a,summary,label,select,svg,[role=button],.term"))continue;
      const str=node.nodeValue;
      const fragment=document.createDocumentFragment();
      let start=0;
      for(const {index,0:label} of str.matchAll(matcher)){
        const button=document.createElement("button");
        button.type="button";button.className="term inline-term";button.dataset.help=dictionary[label];
        button.textContent=label;button.setAttribute("aria-expanded","false");
        fragment.append(str.slice(start,index),button);
        start=index+label.length;
      }
      if(start){fragment.append(str.slice(start));node.replaceWith(fragment);}
    }
  }
}
window.KLHelp={words,labels,close,enrich};

})();
