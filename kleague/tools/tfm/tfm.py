"""TFM (Transfer Fee Model) 공통 모듈: 자료 적재, 변수, 능형 회귀, 전 세계 사전모형.

TFM-U(보편형)와 TFM-X(확장형)가 같이 쓴다. 실행은 fit.py.
"""
from pathlib import Path
import csv, json, math, datetime as dt
import numpy as np

HERE = Path(__file__).resolve().parent
# Transfermarkt 구단 번호: K리그 1·2 구단(과거 포함)
KID = {"6505","2996","21459","6502","311","38898","30925","39418","19684","3535","35759","6499","78388","3301","6504",
       "6500","31622","46292","3610","16696","2582","6503","39429","31168","57434","43177","35761","76180","34998","72758"}
# 매수 구단 번호 → 해외 시장 묶음. 여기에 없고 KID에도 없으면 넣어야 한다(load에서 확인).
MARKET = {
 "148":"big5","543":"big5","44":"big5","2969":"big5","54704":"big5","1462":"big5",
 "2288":"eu","512":"eu","42":"eu","86":"eu","269":"eu","371":"eu","865":"eu","14":"eu","159":"eu","669":"eu","419":"eu",
 "44796":"eu","7378":"eu","6321":"eu","51828":"eu",
 "1076":"me","13613":"me","16214":"me","26091":"me","3229":"me","2150":"me","18487":"me","18544":"me","8023":"me",
 "2697":"jpn","1066":"jpn","3958":"jpn","1062":"jpn","6631":"jpn","596":"jpn",
 "17276":"chn","3176":"chn","36630":"chn","10948":"chn"}
# 아시안게임 금메달 병역 특례(대회 결승일 → 선수 번호). 결승일 뒤의 이적에만 적용한다.
AG = {"2014-10-02": ["132529","314398"],
      "2018-09-01": ["503482","365394","508381","524592","402160","561212","429677","132748","429730","260166"],
      "2023-10-07": ["557469","297709","706963","630167","639414","639240","581977","297583","630269","639245","677471","639090"]}
POS = {'Goalkeeper':'GK','Centre-Back':'DF','Left-Back':'DF','Right-Back':'DF',
       'Defensive Midfield':'MF','Central Midfield':'MF','Attacking Midfield':'MF'}   # 나머지는 FW
GFEATS = ["one","lmv","a","a2","youth","mom","mom_na","dd","stale","gk","def","mid","yr"]
# Transfermarkt 세부 포지션 → KPV 포지션
KPOS = {'Centre-Forward':'FW','Second Striker':'FW','Left Winger':'WG','Right Winger':'WG','Left Midfield':'WG','Right Midfield':'WG',
        'Attacking Midfield':'AM','Central Midfield':'CM','Defensive Midfield':'DM','Left-Back':'FB','Right-Back':'FB','Centre-Back':'CB','Goalkeeper':'GK'}
KMARKET = dict(big5='big5', eu='eu_mid', me='me', jpn='j1', chn='csl_new')   # 시장 묶음 → KPV 해외 매수 시장


def _psv(name, key=('id', 'date')):
    p = HERE/name
    if not p.exists(): return {}
    with p.open(encoding='utf-8') as f:
        return {tuple(r[k] for k in key): r for r in csv.DictReader(f, delimiter='|')}


def load():
    """K리그 유료 이적 102건. 공식 기록(apps)은 89건, 이적 30일 전 시장가(mv)는 100건에만 있다."""
    d = dt.date.fromisoformat
    g = json.loads((HERE/'global_stats.json').read_text())
    assert g['features'] == GFEATS
    smp = {tuple(x.split('|')[:2]): x.split('|') for x in g['sample']}
    with (HERE.parent/'kpv/observations.csv').open(encoding='utf-8') as f:
        obs = {(o['tmId'], o['date']): o for o in csv.DictReader(f)}
    out = []
    portal = _psv('portal_prior_season.psv', ('tmId', 'date'))      # K리그 데이터 포털: 이적 직전 시즌 출전 시간·슈팅
    world = _psv('global_k_predictions.psv')                         # 전 세계판 TFM-X가 K리그 거래에 낸 추정(시간순)
    kpv = _psv('kpv_hist.psv')                                       # 원본 KPV 엔진이 과거 거래에 낸 값(kpv_hist.mjs)
    with (HERE/'transfers_tm.psv').open(encoding='utf-8') as f:
        for r in csv.DictReader(f, delimiter='|'):
            k = (r['id'], r['date']); o = obs.get(k); s = smp[k]; t = d(r['date'])
            assert r['to_id'] in KID or r['to_id'] in MARKET, r
            age = (t - d(r['dob'])).days/365.25
            pos = POS.get(r['subpos'], 'FW')
            foreign = int(r['cit'] != 'Korea, South')
            ag = any(r['id'] in ids and r['date'] > day for day, ids in AG.items())
            e = dict(id=r['id'], name=r['name'], date=r['date'], year=t.year, fee=int(r['fee']), y=math.log(int(r['fee'])),
                     age=age, market=MARKET.get(r['to_id'], 'dom'), to=r['to'], pos=pos, foreign=foreign,
                     buy_med=float(s[3]) if s[3] else None, sell_med=float(s[5]) if s[5] else None,
                     mil=int(foreign or bool(s[6]) or ag),
                     kpos=KPOS.get(r['subpos'], 'FW'), milkind='foreign' if foreign else 'exempt' if ag else 'done' if s[6] else None)
            pt, w, kv = portal.get(k), world.get(k), kpv.get(k)
            if pt: e.update(min=int(pt['min']), ppos=pt['pos'], shots=int(pt['shots']), sot=int(pt['sot']))
            if w: e.update(wp=float(w['pred_fwd']), wps=float(w['pred_strict']), wpall=float(w['pred_all']), mvt=int(w['mvt']))
            if kv: e.update(kpv=float(kv['kpvEur']), perf=float(kv['perfScore']))
            if r['mv_pre30']:
                mv = int(r['mv_pre30']); m12 = int(r['mv_12m']) if r['mv_12m'] else None
                e.update(mv=mv, mv12=m12, peak=int(r['peak_before']), stale=(t - d(r['mv_pre30_date'])).days)
            else:
                e.update(mv=None)
            if o:
                e.update(apps=int(o['apps']), goals=int(o['goals']), assists=int(o['assists']), k2=int(o['league'] == '2'), ko=o['name'])
            else:
                e.update(apps=None, ko=r['name'])
            out.append(e)
    return out, g


def feats(e):
    """이름 붙은 변수. 없는 값은 0으로 두고 *_na 표시를 켠다."""
    age = e['age']; a = (age - 25)/5; m = e['market']
    f = dict(one=1., ov=float(m != 'dom'), a=a, a2=a*a, young25=max(0., -a), youth=max(0., 21 - age)/5,
             df=float(e['pos'] in ('DF', 'GK')), mf=float(e['pos'] == 'MF'), gk=float(e['pos'] == 'GK'), d_=float(e['pos'] == 'DF'),
             foreign=float(e['foreign']), mil=float(e['mil']), yr=e['year'] - 2022.,
             big5=float(m == 'big5'), me=float(m == 'me'), jpn=float(m == 'jpn'), chn=float(m == 'chn'))
    if e.get('apps') is not None:
        f.update(apps=(e['apps'] - 20)/10, lga=math.log1p(e['goals'] + e['assists']), k2=float(e['k2']), rec_na=0.)
    else:
        f.update(apps=0., lga=0., k2=0., rec_na=1.)
    if e.get('mv'):
        f.update(lmv=math.log(e['mv']) - 13, mom=math.log(e['mv']/e['mv12']) if e['mv12'] else 0., mom_na=float(not e['mv12']),
                 dd=math.log(e['mv']/e['peak']), stale=min(1095, e['stale'])/365)
    f.update(buy=(e['buy_med'] - 13) if e.get('buy_med') else 0., buy_na=float(not e.get('buy_med')),
             sell=(e['sell_med'] - 13) if e.get('sell_med') else 0., sell_na=float(not e.get('sell_med')))
    if e.get('min') is not None and e.get('apps') is not None:          # 2차(fit2.py): 포털 출전 시간 기반 공통 변수
        mn = e['min']; p90 = 90/(mn + 450)                               # 450분을 더해 출전이 적은 선수의 비율을 눌러 준다
        f.update(min=(mn - 1800)/900, minlow=max(0., 900 - mn)/900, ga90=(e['goals'] + e['assists'])*p90, g90=e['goals']*p90,
                 sh90=e['shots']*p90, sot90=e['sot']*p90, mpa=min(90., mn/max(1, e['apps']))/90,
                 pdf=float(e['ppos'] == 'DF'), pmf=float(e['ppos'] == 'MF'), pgk=float(e['ppos'] == 'GK'))
    else:
        f.update(min=0., minlow=0., ga90=0., g90=0., sh90=0., sot90=0., mpa=0., pdf=0., pmf=0., pgk=0.)
    if e.get('wp') is not None: f.update(wp=e['wp'], wps=e['wps'], wpall=e['wpall'])
    if e.get('kpv'): f.update(lkpv=math.log(e['kpv']) - 13, kpvraw=math.log(e['kpv']), perf=(e['perf'] - 60)/10)
    return f


ALIAS = {'def': 'd_', 'mid': 'mf'}   # 사전모형 변수 이름 → feats 이름


def gvec(f, names):
    return np.array([f[ALIAS.get(n, n)] for n in names])


def global_prior(g, upto=None, drop=('yr',), ext=False):
    """전 세계 유료 이적(비K리그 매도, 시장가 500만 유로 미만)의 헤도닉 회귀. upto 이전 연도만 쓴다.

    ext=True면 매수·매도 구단 수준을 더한 확장 사전모형(global_stats.mjs가 연도별로 맞춰 둔 계수)."""
    if ext:
        e = g['priorExt']; s = e['upto'][str(upto) if upto else 'all']
        return dict(names=e['features'], coef=np.array(s['coef']), n=s['n'])
    p = len(GFEATS); XX = np.zeros((p, p)); Xy = np.zeros(p); n = 0
    for y, s in g['years'].items():
        if upto is not None and int(y) >= upto: continue
        iu = np.triu_indices(p); M = np.zeros((p, p)); M[iu] = s['xx']
        XX += M + np.triu(M, 1).T; Xy += np.array(s['xy']); n += s['n']
    keep = [i for i, nm in enumerate(GFEATS) if nm not in drop]
    b = np.linalg.solve(XX[np.ix_(keep, keep)] + 1e-8*np.eye(len(keep)), Xy[keep])
    return dict(names=[GFEATS[i] for i in keep], coef=b, n=n)


def prior_log(prior, f):
    return float(gvec(f, prior['names']) @ prior['coef'])


def ridge(F, y, names, lam, free=('one', 'ov')):
    """표준화한 변수에 능형 벌점. 돌려주는 계수는 원래 단위."""
    if not names: return np.zeros(0)
    X = np.array([[f[n] for n in names] for f in F], float); y = np.asarray(y, float)
    sd = X.std(0); sd[sd == 0] = 1.
    pen = np.array([0. if n in free else 1. for n in names])
    sc = np.where(pen > 0, sd, 1.)
    Z = X/sc
    b = np.linalg.solve(Z.T @ Z + lam*np.diag(pen) + 1e-9*np.eye(len(names)), Z.T @ y)
    return b/sc


def lin(F, names, coef):
    if not names: return np.zeros(len(F))
    return np.array([[f[n] for n in names] for f in F], float) @ coef
