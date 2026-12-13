"""2차 작업: 오차 줄이기. TFM-U2(공통 자료 확장), 원본 KPV의 실제 오차와 보정안 비교, 전 세계판 TFM-X를 K리그 거래에 적용.

1차(fit.py)의 검증 틀(시간순 검증, 선수 단위 교차검증, 군집 부트스트랩, 등각 예측구간)을 그대로 쓴다.
원본 KPV 엔진(tools/kpv/kpvEngine.ts)은 건드리지 않고 kpv_hist.mjs로 불러서 값만 받는다.

실행: python3 tools/tfm/fit2.py          (kpv_hist.psv가 없으면 node로 먼저 만든다. --kpv 를 주면 다시 만든다)
산출: tools/tfm/validation2.json, model2.json, predictions2.csv
"""
import csv, json, math, subprocess, sys
import numpy as np
from scipy import stats
import tfm, fit as F1

VAL_YEARS = F1.VAL_YEARS
FINAL = dict(U='U2_min', UK='UK_avg', K='KPV_cal', X='XW_route')     # 최종 구조. 근거는 README의 '2차: 오차 줄이기'
_orig_priors = F1.priors_at
ONE = lambda name: dict(names=[name], coef=np.array([1.]), n=0)
# 고정 오프셋(계수 1)으로 쓰는 외부 추정: 전 세계판 TFM-X(wp, 30일 전 시장가만 쓴 wps), 원본 KPV(kpvraw)
F1.priors_at = lambda g, upto=None: {**_orig_priors(g, upto), 'wp': ONE('wp'), 'wps': ONE('wps'), 'kpv': ONE('kpvraw')}

SITE = F1.SITE
CORE = ['one', 'ov', 'a', 'young25', 'k2']
u = lambda names, free=('one', 'ov'): [(None, names, free)]
U_SETS = {
    'U_route':   u(['one', 'ov']),
    'U_site':    u(SITE),                                                   # 1차 TFM-U
    'U2_min':    u(CORE + ['min', 'lga']),                                  # 경기 수 대신 출전 시간
    'U2_minapp': u(CORE + ['apps', 'min', 'lga']),
    'U2_rate':   u(CORE + ['min', 'ga90']),                                 # 공격 포인트를 90분당으로
    'U2_low':    u(CORE + ['min', 'minlow', 'lga']),
    'U2_pos':    u(CORE + ['min', 'lga', 'pdf', 'pmf']),
    'U2_shot':   u(CORE + ['min', 'lga', 'sh90']),
    'U2_all':    u(CORE + ['apps', 'min', 'minlow', 'lga', 'ga90', 'sh90', 'pdf', 'pmf', 'foreign', 'mil']),
    'KPV_raw':   [('kpv', [], ())],                                         # 원본 KPV 그대로
    'KPV_int':   [('kpv', ['one'], ('one',))],                              # 수준만 보정
    'KPV_cal':   u(['one', 'lkpv'], ('one', 'lkpv')),                       # 수준 + 기울기 보정(KPV-R)
    'KPV_calov': u(['one', 'ov', 'lkpv'], ('one', 'ov', 'lkpv')),
    'KPV_plus':  u(['one', 'ov', 'lkpv', 'a', 'young25', 'k2', 'min', 'lga']),
}
U_SETS['UK_blend'] = U_SETS['U2_min'] + U_SETS['KPV_cal']                    # TFM-U2와 보정한 KPV의 로그 평균
U_SETS['UK_avg'] = U_SETS['U2_min'] + U_SETS['KPV_raw']                      # TFM-U2와 원본 KPV의 로그 평균(합성값)
w = lambda names, kind='wp': [(kind, names, ('one', 'ov'))]
X_SETS = {
    'X_blend':   F1.X_SETS['X_blend'],                                      # 1차 TFM-X
    'XW_prior':  w([]),                                                     # 전 세계판 그대로
    'XW_int':    w(['one']),
    'XW_route':  w(['one', 'ov']),                                          # 전 세계판 + K리그 수준(국내·해외) 보정
    'XW_strict': w(['one', 'ov'], 'wps'),
    'XW_perf':   w(['one', 'ov', 'min', 'lga', 'k2', 'rec_na']),
    'XW_mv':     w(['one', 'ov', 'lmv', 'a']),
}
X_SETS['XW_blend'] = X_SETS['X_blend'] + X_SETS['XW_route']


def kpv_hist(rows):
    """원본 KPV 엔진을 과거 거래에 적용할 입력. 계약 1.5년·대표 경력 없음·수상 없음(과거 시점 자료가 없어 엔진 기본값)."""
    inp = []
    for r in rows:
        if r.get('min') is None or r.get('apps') is None: continue
        age = int(r['age']); mil = r['milkind'] or ('done' if age >= 28 else 'unmil')      # 사이트와 같은 기본 규칙
        inp.append(dict(id=r['id'], date=r['date'], name=r['ko'], league='k2' if r['k2'] else 'k1', age=age, position=r['kpos'], minutes=r['min'],
                        goals=r['goals'], assists=r['assists'], mil=mil, market=tfm.KMARKET.get(r['market'], 'dom')))
    p = subprocess.run(['node', '--experimental-strip-types', '--no-warnings', str(tfm.HERE/'kpv_hist.mjs')], input=json.dumps(inp), text=True, capture_output=True)
    if p.returncode: sys.exit(p.stderr)
    print(p.stdout.strip())


def forward(rows, cands, g, finals):
    F = [tfm.feats(r) for r in rows]; y = np.array([r['y'] for r in rows]); yr = np.array([r['year'] for r in rows]); n = len(rows)
    pred = {k: np.full(n, np.nan) for k in cands}; fin = {k: np.full(n, np.nan) for k in finals}; base = np.full(n, np.nan)
    q80 = {k: np.full(n, np.nan) for k in finals}; q90 = {k: np.full(n, np.nan) for k in finals}; lams = {k: {} for k in finals}
    for v in VAL_YEARS:
        tr = np.where(yr < v)[0]; te = np.where(yr == v)[0]
        if not len(te): continue
        prior = F1.priors_at(g, v); Ftr = [F[k] for k in tr]; Fte = [F[k] for k in te]; rtr = [rows[k] for k in tr]; base[te] = y[tr].mean()
        for name, spec in cands.items():
            pred[name][te] = F1.Model(spec, 3. if F1.needs_lam(spec) else 0., prior).fit(Ftr, y[tr]).predict(Fte)
        for name in finals:
            spec = cands[name]; lam = F1.pick_lam(rtr, Ftr, y[tr], spec, prior) if F1.needs_lam(spec) else 0.; lams[name][v] = lam
            make = lambda: F1.Model(spec, lam, prior)
            fin[name][te] = make().fit(Ftr, y[tr]).predict(Fte)
            res = np.abs(F1.lopo(rtr, Ftr, y[tr], make) - y[tr]); m = len(res)
            q80[name][te] = np.quantile(res, min(1, math.ceil(.8*(m + 1))/m)); q90[name][te] = np.quantile(res, min(1, math.ceil(.9*(m + 1))/m))
    ov = np.array([r['market'] != 'dom' for r in rows]); med = np.full(n, np.nan); rt = med.copy()
    for v in VAL_YEARS:
        tr, te = yr < v, yr == v; med[te] = np.median(y[tr])
        for s in (0, 1): rt[te & (ov == s)] = np.median(y[tr & (ov == s)])
    pred.update(median=med, routeMedian=rt)
    return dict(F=F, y=y, pred=pred, fin=fin, base=base, q80=q80, q90=q90, lams=lams, mask=~np.isnan(base), ov=ov)


def summ(rows, fw, e, sub=None):
    mask = fw['mask'] if sub is None else fw['mask'] & sub
    m = F1.metrics(e[mask], fw['y'][mask], fw['base'][mask])
    m['ci'] = dict(logMAE=F1.boot_ci(rows, lambda t: np.mean(np.abs(e[t])), mask), MdAPE=F1.boot_ci(rows, lambda t: 100*np.median(np.abs(np.expm1(e[t]))), mask))
    return m


def block(rows, cands, g, finals, extra=None):
    fw = forward(rows, cands, g, finals)
    for k, v in (extra or {}).items(): fw['pred'][k] = v(rows)
    out = dict(n=len(rows), nVal=int(fw['mask'].sum()), table={k: summ(rows, fw, p - fw['y']) for k, p in fw['pred'].items()}, final={}, coverage={}, lams=fw['lams'])
    for k in finals:
        e = fw['fin'][k] - fw['y']; out['final'][k] = summ(rows, fw, e); ae = np.abs(e)[fw['mask']]
        out['coverage'][k] = dict(nominal80=round(float(100*np.mean(ae <= fw['q80'][k][fw['mask']])), 1), nominal90=round(float(100*np.mean(ae <= fw['q90'][k][fw['mask']])), 1))
        out['final'][k]['byRoute'] = {('overseas' if s else 'domestic'): F1.metrics(e[fw['mask'] & (fw['ov'] == s)]) for s in (0, 1)}
    return fw, out


def main():
    rows, g = tfm.load()
    if '--kpv' in sys.argv or not (tfm.HERE/'kpv_hist.psv').exists():
        kpv_hist(rows); rows, g = tfm.load()
    U = [r for r in rows if r['apps'] is not None and r.get('min') is not None and r.get('kpv')]
    X = [r for r in rows if r['mv'] and r.get('wp') is not None]
    fu, ou = block(U, U_SETS, g, ['U_site', FINAL['U'], 'KPV_cal', 'KPV_calov', FINAL['UK']])
    fx, ox = block(X, X_SETS, g, ['X_blend', FINAL['X'], 'XW_blend'], dict(tmValue=lambda rs: np.array([math.log(r['mv']) for r in rs])))
    out = dict(data=dict(total=len(rows), U=len(U), X=len(X)), U=ou, X=ox, paired={})
    eU = lambda k: (fu['fin'][k] if k in fu['fin'] else fu['pred'][k]) - fu['y']; mU = fu['mask']
    for a, b in (('U2_min', 'U_site'), ('U2_min', 'routeMedian'), ('KPV_raw', 'U_site'), ('KPV_raw', 'routeMedian'), ('KPV_cal', 'KPV_raw'), ('KPV_calov', 'KPV_raw'),
                 ('UK_avg', 'U2_min'), ('UK_avg', 'U_site'), ('UK_avg', 'KPV_raw'), ('UK_avg', 'routeMedian')):
        out['paired'][f'{a}_vs_{b}'] = F1.paired(U, eU(a), eU(b), mU)
    eX = lambda k: (fx['fin'][k] if k in fx['fin'] else fx['pred'][k]) - fx['y']; mX = fx['mask']
    for a, b in (('XW_route', 'X_blend'), ('XW_route', 'tmValue'), ('XW_route', 'XW_prior'), ('XW_blend', 'X_blend'), ('XW_strict', 'X_blend')):
        out['paired'][f'{a}_vs_{b}'] = F1.paired(X, eX(a), eX(b), mX)
    # 같은 거래(기록·시장가·전 세계판 추정이 모두 있는 검증 거래)에서 세 계열 비교
    kx = {(r['id'], r['date']): i for i, r in enumerate(X)}; both = [(i, kx[(r['id'], r['date'])]) for i, r in enumerate(U) if (r['id'], r['date']) in kx and mU[i] and mX[kx[(r['id'], r['date'])]]]
    iu = np.array([a for a, _ in both]); ix = np.array([b for _, b in both]); C = [U[i] for i in iu]; allm = np.ones(len(C), bool); yc = fu['y'][iu]; bc = fu['base'][iu]
    cm = dict(n=len(C))
    for nm, e in (('U_site', eU('U_site')[iu]), ('U2', eU(FINAL['U'])[iu]), ('KPV_raw', eU('KPV_raw')[iu]), ('KPV_cal', eU('KPV_cal')[iu]), ('UK_avg', eU(FINAL['UK'])[iu]),
                  ('X_blend', eX('X_blend')[ix]), ('XW_route', eX(FINAL['X'])[ix]), ('tmValue', eX('tmValue')[ix]), ('avg_X_KPV', (eX('X_blend')[ix] + eU('KPV_raw')[iu])/2)):
        cm[nm] = F1.metrics(e, yc, bc)
    cm['X_blend_vs_KPV_raw'] = F1.paired(C, eX('X_blend')[ix], eU('KPV_raw')[iu], allm); cm['X_blend_vs_UK_avg'] = F1.paired(C, eX('X_blend')[ix], eU(FINAL['UK'])[iu], allm)
    cm['XW_route_vs_X_blend'] = F1.paired(C, eX(FINAL['X'])[ix], eX('X_blend')[ix], allm)
    out['common'] = cm
    # KPV 원본의 오차 구조: 경로별, 치우침
    e = np.array([f['kpvraw'] for f in fu['F']]) - fu['y']; yrs = np.array([r['year'] for r in U])      # 맞춘 것이 없으니 89건 모두 표본 밖
    out['kpvRaw'] = dict(val=F1.metrics(e[mU], fu['y'][mU], fu['base'][mU]), allRows=F1.metrics(e, fu['y'], np.full(len(U), fu['y'].mean())),
                         domestic=F1.metrics(e[~fu['ov']]), overseas=F1.metrics(e[fu['ov']]),
                         byYear={str(v): dict(n=int((yrs == v).sum()), logMAE=round(float(np.mean(np.abs(e[yrs == v]))), 4), bias=round(float(np.mean(e[yrs == v])), 4)) for v in sorted(set(yrs.tolist()))},
                         inputs='계약 1.5년, 대표 경력 없음, 수상 없음, 평점 없음(엔진 기본값). 병역은 외국인·아시안게임 특례·군 팀 이력, 나머지는 만 28세 기준')
    pa = F1.priors_at(g); models = {}; cv = {}
    for tag, rs, cands, fw in (('U', U, U_SETS, fu), ('UK', U, U_SETS, fu), ('K', U, U_SETS, fu), ('X', X, X_SETS, fx)):
        spec = cands[FINAL[tag]]; lam = F1.pick_lam(rs, fw['F'], fw['y'], spec, pa) if F1.needs_lam(spec) else 0.
        models[tag], cv[tag], _ = F1.final_fit(rs, cands, g, (FINAL[tag], lam)); models[tag].pop('priorN')
    (tfm.HERE/'validation2.json').write_text(json.dumps(out, ensure_ascii=False, indent=1) + '\n')
    (tfm.HERE/'model2.json').write_text(json.dumps(dict(asOf=g['asOf'], unit='EUR', U2=models['U'], U2xKPV=models['UK'], kpvCalibrationCheck=models['K'], worldXonK=models['X']), ensure_ascii=False, indent=1) + '\n')
    with (tfm.HERE/'predictions2.csv').open('w', newline='', encoding='utf-8') as f:
        wr = csv.writer(f); wr.writerow(['date', 'tmId', 'name', 'to', 'feeEUR', 'tfmU1_forward', 'tfmU2_forward', 'kpv_original', 'tfmU2xKPV_forward', 'tfmX1_forward', 'worldX_calibrated_forward', 'worldX_raw_forward'])
        ku = {(r['id'], r['date']): i for i, r in enumerate(U)}
        E = lambda v: '' if v is None or np.isnan(v) else round(math.exp(v))
        for r in rows:
            k = (r['id'], r['date']); a = ku.get(k); b = kx.get(k)
            wr.writerow([r['date'], r['id'], r['ko'], r['to'], r['fee']] + ([E(fu['fin']['U_site'][a]), E(fu['fin'][FINAL['U']][a]), round(r['kpv']), E(fu['fin'][FINAL['UK']][a])] if a is not None else ['']*4)
                        + ([E(fx['fin']['X_blend'][b]), E(fx['fin'][FINAL['X']][b]), round(math.exp(r['wp']))] if b is not None else ['']*3))
    return out, models


if __name__ == '__main__':
    out, models = main()
    show = lambda d: ' '.join(f"{k}={d[k]}" for k in ('n', 'logMAE', 'RMSLE', 'MdAPE', 'within20', 'factor2', 'R2oos', 'spearman', 'bias') if k in d)
    for tag in ('U', 'X'):
        print(tag, out[tag]['n'], out[tag]['nVal'])
        for k, v in out[tag]['table'].items(): print(f"  {k:12s}", show(v))
        for k, v in out[tag]['final'].items(): print(f"  *{k:11s}", show(v), v['ci'], out[tag]['coverage'][k], v['byRoute'])
        print('  lams', out[tag]['lams'])
    for k, v in out['paired'].items(): print(k, v)
    print('common', json.dumps(out['common'])); print('kpvRaw', out['kpvRaw'])
    for k, m in models.items(): print(k, m['formula'], m['lopo'], m['interval'], m['splitHalfICC'], m['diagnostics'])
