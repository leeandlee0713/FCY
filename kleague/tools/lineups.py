"""2026 league starting positions, in attacking perspective, GK first.
Input facts: kleague.com/match.do?year=2026&leagueId=L&gameId=N&meetSeq=L
Sort each starting line by the rendered left coordinate, not squad order.
"""
from collections import Counter, defaultdict
from pathlib import Path
import csv


def source(name):
    with (Path(__file__).parent/'portal'/(name+'_2026.csv')).open() as f:
        yield from csv.reader(list(f)[1:])


# Official round previews. A role noted in an article can break a close call
# only if the player has also started in this position in the match centre.
CONTEXT = {
    'SEO': (96469, '야잔과 로스가 중앙을 지켰어요. 김진수는 왼쪽, 최준은 오른쪽 수비로 27경기를 함께 시작했어요.', {'야잔':'CB','로스':'CB'}),
    'ULS': (94637, '최석현과 조현택은 측면을, 김영권과 정승현은 중앙을 지켰어요.', {'최석현':'RB LB','조현택':'LB RB','정승현':'CB','김영권':'CB'}),
    'JBK': (95128, '이동준이 측면에 서고 김진규와 강상윤 등이 중원에서 연결했어요.', {'이동준':'RW RM','김진규':'CM DM AM','강상윤':'CM DM AM'}),
    'ANY': (94944, '공격을 이끄는 마테우스와 최건주의 조합, 골문을 지키는 김정훈의 역할을 참고했어요.', {'김정훈':'GK','최건주':'LW RW ST'}),
    'POH': (96148, '완델손과 어정원이 측면에서 수비와 공격을 오가는 역할을 맡았어요.', {'완델손':'LB RB','어정원':'LB RB'}),
    'BUC': (95677, '홍성욱과 백동규, 패트릭이 세 명의 중앙 수비수로 호흡을 맞췄어요.', {'홍성욱':'CB','백동규':'CB','패트릭':'CB'}),
    'GWJ': (95541, '주앙 페드로는 주로 중앙을 지키지만 측면 수비도 소화해요.', {'주앙 페드로':'CB LB RB'}),
    'SEL': (96291, '미드필더 출신 백지웅이 오스마르 등과 함께 수비진에 자리 잡았어요.', {'백지웅':'CB','오스마르':'CB'}),
    'BIP': (95754, '크리스찬이 최전방에 서고 김찬이 부상에서 복귀하던 시기의 공격진도 확인했어요.', {'크리스찬':'ST'}),
    'CNA': (96897, '손준호와 김영남이 중원에서, 한교원과 데니손 등이 공격에서 활약했어요.', {'손준호':'CM DM','김영남':'CM DM','한교원':'RW LW ST','데니손':'LW RW ST'}),
    'GNM': (95754, '김현오는 안산전에서 앞쪽부터 상대를 압박하고 두 골을 넣었어요.', {'김현오':'ST'}),
    'PAJ': (96135, '서울 이랜드의 공격을 막아낸 베테랑 골키퍼 류원우의 기용을 참고했어요.', {'류원우':'GK'}),
    'YGN': (96194, '중원에서는 김한서가 공을 연결하고 석현준과 가브리엘이 공격을 이끌었어요.', {'김한서':'CM DM','석현준':'ST','가브리엘':'LW RW ST'}),
    'JND': (94503, '개막전에는 발디비아가 기회를 만들고 김범수와 정지용이 빠르게 전진했어요.', {'정지용':'LM RM LW RW','김범수':'LM RM LW RW'}),
    'GMH': (94903, '충남아산전에서 베카와 이승재, 마이사 폴이 공격 기회를 만들었어요.', {'마이사 폴':'ST','베카':'ST','이승재':'ST'}),
    'DJN': (96623, '측면에서 크로스를 올리는 이명재의 역할을 반영했어요.', {'이명재':'LB RB'}),
    'GWN': (96555, '여름에 합류한 카림은 왼쪽과 중앙 수비를 모두 맡을 수 있어요.', {'카림':'LB CB'}),
    'ICN': (96241, '김명순은 측면 수비에서 공격 지역까지 올라가 패스를 연결해요.', {'김명순':'RB LB'}),
    'JEJ': (95677, '시즌 중 세레스틴과 토비아스가 함께 중앙 수비를 맡았어요.', {'세레스틴':'CB','토비아스':'CB'}),
    'GIM': (96105, '김태환이 측면 수비에서 공격에 가담한 경기도 참고했어요.', {'김태환':'LB RB'}),
    'SSB': (96622, '김민우와 정호연이 중원에서 함께 뛴 점을 반영했어요.', {'김민우':'CM DM','정호연':'CM DM'}),
    'HWS': (96369, '안산전에서 플라나는 오른쪽 측면 공격수로 출발해 중앙으로 움직였어요.', {'플라나':'RW'}),
    'DGU': (96057, '세징야 복귀 뒤 세라핌이 오른쪽에서 뛴 경기도 참고했어요.', {'세라핌':'RW RM'}),
    'GMP': (96135, '루이스와 김결이 떠난 뒤 장부성과 임창석이 양쪽 측면을 맡았어요.', {'장부성':'LB LWB','임창석':'RB RWB'}),
    'CHA': (96687, '안산전에는 이준호와 툰가라가 투톱으로 나왔어요.', {'이준호':'ST','툰가라':'ST'}),
    'CBC': (95754, '이창훈과 조윤성이 중앙 수비에서 호흡을 맞춘 경기도 참고했어요.', {'이창훈':'CB','조윤성':'CB'}),
    'ANS': (96622, '용인전에서 리마는 왼쪽에서 출발해 중앙으로 파고들었어요.', {'리마':'LW LM'}),
    'SNM': (95129, '공격수였던 유주안이 측면 수비로 자리를 바꾼 점을 반영했어요.', {'유주안':'LB RB LWB RWB'}),
    'SFC': (96833, '델란이 다쳤을 때 김지훈이 측면 수비를 맡았어요.', {'김지훈':'LB RB'}),
}


def layout(shape):
    slots = ['GK']
    lines = list(map(int,shape.rstrip('0')))
    for i,n in enumerate(lines):
        if not i:
            row = {3:'CB CB CB',4:'LB CB CB RB',5:'LWB CB CB CB RWB'}[n]
        elif i == len(lines)-1:
            row = {1:'ST',2:'ST ST',3:'LW ST RW',4:'LW ST ST RW'}[n]
        elif i==1 and lines[0]==3 and n>=4:
            row = 'LWB '+'CM '*(n-2)+'RWB'
        elif len(lines)==4 and i==1:
            row = 'DM '*n
        elif len(lines)==4 and i==2 and n<=3:
            row = {1:'AM',2:'AM AM',3:'LW AM RW'}[n]
        else:
            row = {2:'CM CM',3:'CM CM CM',4:'LM CM CM RM',5:'LM CM CM CM RM'}[n]
        slots.extend(row.split())
    assert len(slots)==11
    return [(s, slots[:i].count(s) - slots[i+1:].count(s)) for i,s in enumerate(slots)]


ids = {(t,uid):pid for t,uid,pid in source('starter_ids')}
games = defaultdict(list)
opponents = defaultdict(list)
for league, match, club, date, shape, raw in source('starters'):
    players = [ids.get((club,k)) for k in raw.split()]
    assert len(players)==len(set(raw.split()))==11
    key = (int(league), int(match))
    opponents[key].append(club)
    games[club].append((date,key,shape,dict(zip(layout(shape),players))))
assert len(opponents)==500 and all(len(v)==2 for v in opponents.values())


# Line group of each player from the slots he actually started in.
GROUP = {'GK':'GK','CB':'CB','LB':'FB','RB':'FB','LWB':'FB','RWB':'FB','LW':'W','RW':'W','LM':'W','RM':'W',
         'DM':'M','CM':'M','AM':'M','ST':'ST'}
_slots = defaultdict(Counter)
for _fx in games.values():
    for _, _, _, _xi in _fx:
        for (_s, _), _pid in _xi.items():
            _slots[_pid][GROUP[_s]] += 1
LINE = {pid: c.most_common(1)[0][0] for pid, c in _slots.items() if pid}


def usage(tid):
    """Formation counts over the regular season, most used first; share of back-three and two-striker starts."""
    shapes = Counter(g[2].rstrip('0') for g in games[tid])
    n = sum(shapes.values())
    forms = [['-'.join(k), v] for k, v in sorted(shapes.items(), key=lambda x: (-x[1], x[0]))]
    back3 = sum(v for k, v in shapes.items() if k[0] in '35') / n * 100
    two = sum(v for k, v in shapes.items() if k[-1] == '2') / n * 100
    return forms, back3, two


def assign(choices):
    # Exact maximum weight matching with a bit per occupied slot.
    dp = {0: (0, [])}
    for pid, options in choices.items():
        for mask,(value,chosen) in list(dp.items()):
            for ix,weight in options:
                bit = 1<<ix
                if mask & bit or dp.get(mask|bit,(-1,))[0] >= value + weight:
                    continue
                dp[mask|bit] = (value+weight,chosen+[(ix,pid)])
    return [pid for ix,pid in sorted(dp[2047][1])]


def build(tid, roster):
    fixtures = sorted(games[tid],reverse=True)
    assert len(fixtures)==(38 if fixtures[0][1][0]==1 else 32)
    shapes = Counter(v[2] for v in fixtures)
    shape = shapes.most_common(1)[0][0]
    slots = layout(shape)
    seq, note, hints = CONTEXT[tid]
    starts, recent, at, side, in_shape = (Counter() for _ in range(5))
    for k,(_,_,form,xi) in enumerate(fixtures):
        for (s,pos),pid in xi.items():
            starts[pid] += 1
            recent[pid] += k<6
            at[pid,s] += 1
            side[pid,s,pos] += 1
            in_shape[pid,s] += form==shape
    rows = {p['id']:p for p in roster}
    def select(estimate):
        choices = defaultdict(list)
        for pid,p in sorted(rows.items()):
            for i,(s,pos) in enumerate(slots):
                n = at[pid,s]
                if not n:
                    continue
                if estimate:
                    score = (3*n + starts[pid] + 2*recent[pid] + in_shape[pid,s] +
                             side[pid,s,pos] + p['clubMin']/450 + 2*(s in hints.get(p['ko'],'').split()))
                else:
                    # Most minutes, subject to actual role eligibility. Prefer
                    # >=2 starts there, break ties by position and then side.
                    score = 10000*(n>=2) + p['clubMin'] + n/100 + side[pid,s,pos]/1000
                choices[pid].append((i,score))
        return [dict(pid=pid,slot=s,starts=starts[pid],at=at[pid,s],recent=recent[pid])
                for (s,pos),pid in zip(slots,assign(choices))]
    est, stats = select(True), select(False)
    target = {p['pid'] for p in est}
    def proof(game):
        date,key,form,xi = game
        return dict(game=key[1], date=date[5:].replace('-','.'), opp=next(x for x in opponents[key] if x!=tid),
                    same=len(target & set(xi.values())), form='-'.join(form.rstrip('0')))
    best = max((proof(g) for g in fixtures if g[2]==shape),key=lambda x:x['same'])
    other = proof(next(g for g in fixtures if g[1][1]!=best['game']))
    last = Counter(v[2] for v in fixtures[:6]).most_common(1)[0]
    evidence = dict(lastForm='-'.join(last[0].rstrip('0')), lastCount=last[1], games=len(fixtures), uses=shapes[shape], recent=sum(g[2]==shape for g in fixtures[:6]),
                    samples=[best,other], seq=seq, note=note)
    return '-'.join(shape), stats, est, evidence
