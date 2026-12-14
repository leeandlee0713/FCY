"""TFM-U(보편형)·TFM-X(확장형) 이적료 모델 적합과 검증.

실행: python3 tools/tfm/fit.py   (numpy, scipy 필요. scikit-learn이 있으면 부스팅 비교도 한다)
산출: tools/tfm/model.json, tools/tfm/validation.json, tools/tfm/predictions.csv
"""
import csv, json, math, sys
import numpy as np
from scipy import stats
import tfm

LAMS = (0.3, 1., 3., 10., 30., 100.)
FINAL = dict(U='U_site', X='X_blend')    # 최종 구조. 근거는 README의 '모델을 고른 과정'
VAL_YEARS = range(2021, 2027)
B = 2000
rng = np.random.default_rng(20261214)

# 후보. 한 후보는 성분(사전모형 종류, K리그 자료로 맞추는 변수, 벌점 없는 변수)의 목록이고 성분이 둘 이상이면 로그 평균을 낸다.
# U는 사이트 DB와 KPV 입력에 모두 있는 값만, X는 제한 없음.
SITE = ['one', 'ov', 'a', 'apps', 'k2', 'lga', 'young25']                       # 지금 사이트의 이적료 추정 식과 같은 변수
u = lambda names: [(None, names, ('one', 'ov'))]
U_SETS = {
    'U_route': u(['one', 'ov']),
    'U_site':  u(SITE),
    'U_quad':  u(['one', 'ov', 'a', 'a2', 'apps', 'k2', 'lga']),
    'U_pos':   u(SITE + ['df', 'mf']),
    'U_nat':   u(SITE + ['foreign', 'mil']),
    'U_mkt':   u(SITE + ['big5', 'me', 'jpn', 'chn']),
    'U_yr':    u(SITE + ['yr']),
    'U_sell':  u(SITE + ['sell', 'sell_na']),                                     # 매도 구단의 과거 매각 수준
    'U_full':  u(SITE + ['a2', 'df', 'mf', 'foreign', 'mil', 'big5', 'me', 'jpn', 'chn']),
}
b = lambda names: [('base', names, ('one', 'ov'))]
e = lambda names: [('ext', names, ('one',))]
X_SETS = {
    'X_prior':    b([]),                                                        # 전 세계 사전모형 그대로
    'X_int':      b(['one']),
    'X_route':    b(['one', 'ov']),
    'X_mv':       b(['one', 'ov', 'lmv']),
    'X_age':      b(['one', 'ov', 'a', 'young25']),
    'X_perf':     b(['one', 'ov', 'apps', 'lga', 'k2', 'rec_na']),
    'X_mkt':      b(['one', 'ov', 'big5', 'me', 'jpn', 'chn']),
    'X_nat':      b(['one', 'ov', 'foreign', 'mil']),
    'X_full':     b(['one', 'ov', 'lmv', 'a', 'young25', 'apps', 'lga', 'k2', 'rec_na', 'big5', 'me', 'jpn', 'chn', 'foreign', 'mil']),
    'XE_prior':   e([]),                                                        # 구단 수준을 넣은 확장 사전모형 그대로
    'XE_int':     e(['one']),
    'XE_route':   e(['one', 'ov']),
    'XE_perf':    e(['one', 'ov', 'apps', 'lga', 'k2', 'rec_na']),
    'X_blend':    b(['one', 'ov']) + e(['one', 'ov']),                           # 두 사전모형의 로그 평균
    'K_mv':       [(None, ['one', 'ov', 'lmv', 'a', 'a2'], ('one', 'ov'))],      # 사전모형 없이 K리그 자료만
    'K_mv_perf':  [(None, ['one', 'ov', 'lmv', 'a', 'a2', 'apps', 'lga', 'k2', 'rec_na'], ('one', 'ov'))],
}
size = lambda spec: sum(len(n) for _, n, _ in spec)
needs_lam = lambda spec: any(len(set(n) - set(fr)) for _, n, fr in spec)


def metrics(e, y=None, base=None):
    """e = ln(추정) − ln(실제). base = 폴드별 학습 평균(표본 밖 R² 기준선)."""
    e = np.asarray(e); r = np.abs(np.expm1(e))
    m = dict(n=len(e), logMAE=np.mean(np.abs(e)), RMSLE=math.sqrt(np.mean(e**2)), MdAPE=100*np.median(r), MAPE=100*np.mean(r),
             within20=100*np.mean(r <= .2), within50=100*np.mean(r <= .5), factor2=100*np.mean(np.abs(e) <= math.log(2)), bias=np.mean(e))
    if y is not None:
        y = np.asarray(y); p = y + e
        m['R2oos'] = 1 - np.sum(e**2)/np.sum((y - base)**2)
        m['spearman'] = stats.spearmanr(p, y)[0] if np.ptp(p) > 0 else float('nan')
        m['calSlope'] = np.polyfit(p, y, 1)[0] if np.ptp(p) > 0 else float('nan')
    return {k: (round(float(v), 4) if k != 'n' else v) for k, v in m.items()}


def groups(rows):
    ids = sorted({r['id'] for r in rows})
    return ids, {i: [k for k, r in enumerate(rows) if r['id'] == i] for i in ids}


class Model:
    """한 후보(성분 목록 + λ)를 학습 자료에 맞춘 결과. priors = {'base': …, 'ext': …}."""
    def __init__(self, spec, lam, priors):
        self.spec, self.lam, self.priors = spec, lam, priors

    def offset(self, kind, F):
        return np.array([tfm.prior_log(self.priors[kind], f) for f in F]) if kind else np.zeros(len(F))

    def fit(self, F, y):
        self.coef = [tfm.ridge(F, np.asarray(y) - self.offset(k, F), n, self.lam, fr) for k, n, fr in self.spec]
        return self

    def predict(self, F):
        return np.mean([self.offset(k, F) + tfm.lin(F, n, c) for (k, n, _), c in zip(self.spec, self.coef)], axis=0)


def priors_at(g, upto=None):
    return dict(base=tfm.global_prior(g, upto), ext=tfm.global_prior(g, upto, ext=True))


def lopo(rows, F, y, make):
    """선수 단위 하나 빼기 교차검증의 표본 밖 예측."""
    ids, gi = groups(rows); out = np.zeros(len(rows)); allk = np.arange(len(rows))
    for i in ids:
        te = gi[i]; tr = np.setdiff1d(allk, te)
        out[te] = make().fit([F[k] for k in tr], y[tr]).predict([F[k] for k in te])
    return out


def select(rows, F, y, cands, priors):
    """학습 자료 안의 교차검증(선수 단위)으로 후보와 λ를 고른다. 바깥 검증 자료는 보지 않는다.

    1-표준오차 규칙: 가장 좋은 후보의 오차 + 표준오차 안에 드는 후보 가운데 가장 단순한 것(변수 수가 적고 λ가 큰 것)."""
    ids, gi = groups(rows); res = []
    for name, spec in cands.items():
        for lam in (LAMS if needs_lam(spec) else (0.,)):
            se2 = (lopo(rows, F, y, lambda: Model(spec, lam, priors)) - y)**2
            per = np.array([se2[gi[i]].sum() for i in ids])/len(y)*len(ids)       # 선수별 기여
            res.append((se2.mean(), per.std(ddof=1)/math.sqrt(len(ids)), size(spec), -lam, name, lam))
    best = min(res)
    ok = [r for r in res if r[0] <= best[0] + best[1]]
    pick = min(ok, key=lambda r: (r[2], r[3], r[0]))
    return math.sqrt(pick[0]), pick[4], pick[5]


def pick_lam(rows, F, y, spec, priors):
    """정해진 구조에서 λ만 고른다(선수 단위 교차검증 오차 최소)."""
    return min(LAMS, key=lambda lam: np.mean((lopo(rows, F, y, lambda: Model(spec, lam, priors)) - y)**2))


def forward(rows, cands, g, fixed):
    """시간순 검증: 검증 연도 v의 거래를 v 이전 거래만으로 추정. 전 세계 사전모형도 v 이전 자료만 쓴다."""
    F = [tfm.feats(r) for r in rows]; y = np.array([r['y'] for r in rows]); yr = np.array([r['year'] for r in rows])
    pred = {k: np.full(len(rows), np.nan) for k in list(cands) + ['auto1se', 'tfm']}; base = np.full(len(rows), np.nan); picks = {}
    q80 = np.full(len(rows), np.nan); q90 = np.full(len(rows), np.nan)
    for v in VAL_YEARS:
        tr = np.where(yr < v)[0]; te = np.where(yr == v)[0]
        if not len(te): continue
        prior = priors_at(g, v)
        Ftr = [F[k] for k in tr]; Fte = [F[k] for k in te]; rtr = [rows[k] for k in tr]
        base[te] = y[tr].mean()
        for name, spec in cands.items():       # 후보 비교표는 λ=3 고정
            pred[name][te] = Model(spec, 3. if needs_lam(spec) else 0., prior).fit(Ftr, y[tr]).predict(Fte)
        _, name, lam = select(rtr, Ftr, y[tr], cands, prior)                      # 민감도: 구조까지 자동 선택(1-표준오차 규칙)
        pred['auto1se'][te] = Model(cands[name], lam, prior).fit(Ftr, y[tr]).predict(Fte)
        lam = pick_lam(rtr, Ftr, y[tr], cands[fixed], prior)                      # 최종 구조: λ만 학습 자료 안에서 고른다
        picks[v] = (name, lam); spec = cands[fixed]
        make = lambda: Model(spec, lam, prior)
        pred['tfm'][te] = make().fit(Ftr, y[tr]).predict(Fte)
        res = np.abs(lopo(rtr, Ftr, y[tr], make) - y[tr])         # 학습 자료 안 표본 밖 잔차로 등각 예측구간
        n = len(res)
        q80[te] = np.quantile(res, min(1, math.ceil(.8*(n + 1))/n)); q90[te] = np.quantile(res, min(1, math.ceil(.9*(n + 1))/n))
    return dict(F=F, y=y, pred=pred, base=base, picks=picks, q80=q80, q90=q90, mask=~np.isnan(base))


def boot_ci(rows, fn, mask):
    """선수 단위 군집 부트스트랩 95% 구간."""
    idx = np.where(mask)[0]; sub = [rows[k] for k in idx]; ids, gi = groups(sub); vals = []
    for _ in range(B):
        take = np.concatenate([idx[gi[i]] for i in rng.choice(ids, len(ids))])
        vals.append(fn(take))
    return [round(float(x), 4) for x in np.percentile(np.array(vals), [2.5, 97.5], axis=0).T.ravel()]


def summarize(rows, fw, key, sub=None):
    mask = fw['mask'] if sub is None else fw['mask'] & sub
    e = fw['pred'][key] - fw['y']
    m = metrics(e[mask], fw['y'][mask], fw['base'][mask])
    m['ci'] = dict(logMAE=boot_ci(rows, lambda t: np.mean(np.abs(e[t])), mask),
                   MdAPE=boot_ci(rows, lambda t: 100*np.median(np.abs(np.expm1(e[t]))), mask),
                   RMSLE=boot_ci(rows, lambda t: math.sqrt(np.mean(e[t]**2)), mask),
                   R2oos=boot_ci(rows, lambda t: 1 - np.sum(e[t]**2)/np.sum((fw['y'][t] - fw['base'][t])**2), mask))
    return m


def paired(rows, ea, eb, mask):
    """같은 거래에서 |로그 오차| 차이(a − b). 음수면 a가 낫다."""
    d = np.abs(ea) - np.abs(eb)
    w = stats.wilcoxon(d[mask])
    return dict(n=int(mask.sum()), diffLogMAE=round(float(d[mask].mean()), 4), ci=boot_ci(rows, lambda t: d[t].mean(), mask),
                wilcoxonP=round(float(w.pvalue), 4))


def formula(model):
    """성분을 하나의 로그 선형식으로 합친다: {변수: 계수}. 사전모형 계수와 K리그 보정 계수를 더해 평균한다."""
    out = {}; w = 1/len(model.spec)
    for (kind, names, _), c in zip(model.spec, model.coef):
        pairs = list(zip(names, c))
        if kind: pairs += [(tfm.ALIAS.get(n, n), v) for n, v in zip(model.priors[kind]['names'], model.priors[kind]['coef'])]
        for n, v in pairs: out[n] = out.get(n, 0.) + w*float(v)
    return out


def final_fit(rows, cands, g, pick):
    """전체 자료로 최종 적합. 계수의 부트스트랩 구간, 잔차 진단, 예측구간, 재적합 안정성."""
    F = [tfm.feats(r) for r in rows]; y = np.array([r['y'] for r in rows])
    priors = priors_at(g); name, lam = pick; spec = cands[name]
    make = lambda: Model(spec, lam, priors)
    m = make().fit(F, y); fit = m.predict(F); res = y - fit; fm = formula(m); names = list(fm)
    assert np.allclose(tfm.lin(F, names, np.array([fm[k] for k in names])), fit)
    cv = lopo(rows, F, y, make); cres = np.abs(cv - y); n = len(y)
    ids, gi = groups(rows); coefs = []; preds = []
    for _ in range(B):
        take = np.concatenate([gi[i] for i in rng.choice(ids, len(ids))])
        mb = make().fit([F[k] for k in take], y[take]); fb = formula(mb); coefs.append([fb[k] for k in names]); preds.append(mb.predict(F))
    coefs = np.array(coefs); preds = np.array(preds)
    # 반분 신뢰도: 선수를 반으로 갈라 따로 맞춘 두 식의 추정이 얼마나 일치하는가(급내상관)
    icc = []
    for _ in range(300):
        perm = rng.permutation(ids); h = len(ids)//2; pa = []
        for half in (perm[:h], perm[h:]):
            t = np.concatenate([gi[i] for i in half]); pa.append(make().fit([F[k] for k in t], y[t]).predict(F))
        a, b = pa; mu = (a.mean() + b.mean())/2
        icc.append(2*np.mean((a - mu)*(b - mu))/(np.mean((a - mu)**2) + np.mean((b - mu)**2)))
    # 잔차 진단: 정규성(Shapiro–Wilk), 등분산(Breusch–Pagan, 잔차 제곱을 추정값에 회귀), 다중공선성(VIF)
    A = np.column_stack([np.ones(n), fit]); bp = np.linalg.lstsq(A, res**2, rcond=None)[0]
    r2 = 1 - np.sum((res**2 - A @ bp)**2)/np.sum((res**2 - np.mean(res**2))**2)
    est = [k for k in dict.fromkeys(k for _, ns, _ in spec for k in ns)]; X = np.array([[f[k] for k in est] for f in F]) if est else np.zeros((n, 0)); vif = {}
    for j, nm in enumerate(est):
        if nm == 'one' or X[:, j].std() == 0: continue
        o = np.delete(X, j, 1); bj = np.linalg.lstsq(o, X[:, j], rcond=None)[0]
        vif[nm] = round(float(np.sum((X[:, j] - X[:, j].mean())**2)/max(1e-9, np.sum((X[:, j] - o @ bj)**2))), 2)
    q = lambda p: float(np.quantile(cres, min(1, math.ceil(p*(n + 1))/n)))
    fixed = set(names) - set(est)
    return dict(candidate=name, lam=lam, components=[dict(prior=k, fitted=ns) for k, ns, _ in spec], n=n, players=len(ids),
                formula={k: round(fm[k], 5) for k in names},
                ci={k: ([round(float(v), 4) for v in np.percentile(coefs[:, j], [2.5, 97.5])] if k not in fixed else None) for j, k in enumerate(names)},
                signStable={k: round(float(max(np.mean(coefs[:, j] > 0), np.mean(coefs[:, j] < 0))), 3) for j, k in enumerate(names) if k not in fixed},
                priorN=g['n'] if any(k for k, _, _ in spec) else 0,
                inSample=metrics(fit - y, y, y.mean()), lopo=metrics(cv - y, y, y.mean()),
                interval=dict(q50=round(q(.5), 4), q80=round(q(.8), 4), q90=round(q(.9), 4)),
                smearing=round(float(np.mean(np.exp(res))), 4),
                refitSD=round(float(np.median(preds.std(0))), 4), splitHalfICC=round(float(np.mean(icc)), 3),
                diagnostics=dict(shapiroP=round(float(stats.shapiro(res).pvalue), 4), breuschPaganP=round(float(stats.chi2.sf(n*r2, 1)), 4),
                                 residSD=round(float(res.std(ddof=1)), 4), vif=vif)), cv, fit


def boosting(rows, g, cols):
    """비선형 비교: 얕은 그래디언트 부스팅(McHale & Holmes 방식의 축소판). 시간순 검증만 한다."""
    try:
        from sklearn.ensemble import GradientBoostingRegressor
    except ImportError:
        return None
    F = [tfm.feats(r) for r in rows]; y = np.array([r['y'] for r in rows]); yr = np.array([r['year'] for r in rows])
    X = np.array([[f[c] for c in cols] for f in F]); out = np.full(len(rows), np.nan)
    for v in VAL_YEARS:
        tr, te = yr < v, yr == v
        if te.any():
            out[te] = GradientBoostingRegressor(n_estimators=150, max_depth=2, learning_rate=.05, subsample=.8, random_state=0).fit(X[tr], y[tr]).predict(X[te])
    return out


def main():
    rows, g = tfm.load()
    U = [r for r in rows if r['apps'] is not None]           # 공식 기록이 있는 89건
    Xr = [r for r in rows if r['mv']]                        # 이적 30일 전 시장가가 있는 100건
    ucands = U_SETS
    fu = forward(U, ucands, g, FINAL['U']); fx = forward(Xr, X_SETS, g, FINAL['X'])
    out = dict(data=dict(total=len(rows), U=len(U), X=len(Xr), valYears=[VAL_YEARS[0], VAL_YEARS[-1]],
                         nValU=int(fu['mask'].sum()), nValX=int(fx['mask'].sum())))
    # 기준선: 학습 중앙값, 경로별 중앙값, Transfermarkt 시장가 그대로
    for fw, rs, tag in ((fu, U, 'U'), (fx, Xr, 'X')):
        yr = np.array([r['year'] for r in rs]); ov = np.array([r['market'] != 'dom' for r in rs]); med = np.full(len(rs), np.nan); rt = med.copy()
        for v in VAL_YEARS:
            tr, te = yr < v, yr == v
            med[te] = np.median(fw['y'][tr])
            for s in (0, 1): rt[te & (ov == s)] = np.median(fw['y'][tr & (ov == s)])
        fw['pred']['median'] = med; fw['pred']['routeMedian'] = rt
    fx['pred']['tmValue'] = np.array([math.log(r['mv']) for r in Xr])
    gb_u = boosting(U, g, U_SETS['U_full'][0][1]); gb_x = boosting(Xr, g, X_SETS['X_full'][0][1] + ['mom', 'dd', 'stale', 'a2', 'buy', 'buy_na', 'sell', 'sell_na'])
    if gb_u is not None: fu['pred']['boosting'] = gb_u; fx['pred']['boosting'] = gb_x
    out['forwardU'] = {k: summarize(U, fu, k) for k in fu['pred']}
    out['forwardX'] = {k: summarize(Xr, fx, k) for k in fx['pred']}
    out['picks'] = {t: {str(k): dict(auto1se=v[0], lam=v[1]) for k, v in fw['picks'].items()} for t, fw in (('U', fu), ('X', fx))}
    pa = priors_at(g)
    pu = (FINAL['U'], pick_lam(U, fu['F'], fu['y'], ucands[FINAL['U']], pa)); px = (FINAL['X'], pick_lam(Xr, fx['F'], fx['y'], X_SETS[FINAL['X']], pa))
    mu, cvu, fitu = final_fit(U, ucands, g, pu); mx, cvx, fitx = final_fit(Xr, X_SETS, g, px)
    out['coverage'] = {}
    for tag, fw in (('U', fu), ('X', fx)):
        ae = np.abs(fw['pred']['tfm'] - fw['y'])[fw['mask']]
        out['coverage'][tag] = dict(n=int(fw['mask'].sum()), nominal80=round(float(100*np.mean(ae <= fw['q80'][fw['mask']])), 1),
                                    nominal90=round(float(100*np.mean(ae <= fw['q90'][fw['mask']])), 1))
    # 같은 거래에서 두 모델과 기준선 비교(공식 기록과 시장가가 둘 다 있는 거래)
    kx = {(r['id'], r['date']): i for i, r in enumerate(Xr)}; both = [(i, kx[(r['id'], r['date'])]) for i, r in enumerate(U) if (r['id'], r['date']) in kx and fu['mask'][i]]
    iu = np.array([a for a, b in both]); ix = np.array([b for a, b in both]); C = [U[i] for i in iu]; allm = np.ones(len(C), bool)
    eu = (fu['pred']['tfm'] - fu['y'])[iu]; ex = (fx['pred']['tfm'] - fx['y'])[ix]; yc = fu['y'][iu]
    comp = dict(n=len(C), U=metrics(eu, yc, fu['base'][iu]), X=metrics(ex, yc, fu['base'][iu]))
    for nm, e in (('site', (fu['pred']['U_site'] - fu['y'])[iu]), ('routeMedian', (fu['pred']['routeMedian'] - fu['y'])[iu]),
                  ('tmValue', (fx['pred']['tmValue'] - fx['y'])[ix]), ('blend', (eu + ex)/2)):
        comp[nm] = metrics(e, yc, fu['base'][iu])
    comp['X_vs_U'] = paired(C, ex, eu, allm)
    comp['X_vs_tmValue'] = paired(C, ex, (fx['pred']['tmValue'] - fx['y'])[ix], allm)
    comp['X_vs_route'] = paired(C, ex, (fu['pred']['routeMedian'] - fu['y'])[iu], allm)
    comp['U_vs_route'] = paired(C, eu, (fu['pred']['routeMedian'] - fu['y'])[iu], allm)
    comp['U_vs_site'] = paired(C, eu, (fu['pred']['U_site'] - fu['y'])[iu], allm)
    pu_, px_ = (eu + yc), (ex + yc)
    comp['agreement'] = dict(spearman=round(float(stats.spearmanr(pu_, px_)[0]), 3), pearsonLog=round(float(np.corrcoef(pu_, px_)[0, 1]), 3),
                             medianAbsLogGap=round(float(np.median(np.abs(pu_ - px_))), 3))
    out['common'] = comp
    # 경로별 정확도(자동 선택 모델)
    out['byRoute'] = {tag: {('overseas' if s else 'domestic'): metrics((fw['pred']['tfm'] - fw['y'])[fw['mask'] & (np.array([r['market'] != 'dom' for r in rs]) == s)])
                            for s in (0, 1)} for tag, fw, rs in (('U', fu, U), ('X', fx, Xr))}
    (tfm.HERE/'validation.json').write_text(json.dumps(out, ensure_ascii=False, indent=1) + '\n')
    (tfm.HERE/'model.json').write_text(json.dumps(dict(asOf=g['asOf'], unit='EUR', U=mu, X=mx), ensure_ascii=False, indent=1) + '\n')
    with (tfm.HERE/'predictions.csv').open('w', newline='', encoding='utf-8') as f:
        w = csv.writer(f); w.writerow(['date', 'tmId', 'name', 'to', 'feeEUR', 'tfmU_forward', 'tfmX_forward', 'tfmU_lopo', 'tfmX_lopo'])
        ku = {(r['id'], r['date']): i for i, r in enumerate(U)}
        E = lambda v: '' if v is None or np.isnan(v) else round(math.exp(v))
        for r in rows:
            k = (r['id'], r['date']); a = ku.get(k); b = kx.get(k)
            w.writerow([r['date'], r['id'], r['ko'], r['to'], r['fee'], E(fu['pred']['tfm'][a]) if a is not None else '', E(fx['pred']['tfm'][b]) if b is not None else '',
                        E(cvu[a]) if a is not None else '', E(cvx[b]) if b is not None else ''])
    return out, mu, mx


if __name__ == '__main__':
    out, mu, mx = main()
    show = lambda d: ' '.join(f"{k}={d[k]}" for k in ('n', 'logMAE', 'RMSLE', 'MdAPE', 'within20', 'within50', 'R2oos', 'spearman', 'bias', 'calSlope') if k in d)
    for tag in ('forwardU', 'forwardX'):
        print(tag)
        for k, v in out[tag].items(): print(f"  {k:12s}", show(v))
    print('picks', out['picks']); print('coverage', out['coverage']); print('common', json.dumps(out['common'], ensure_ascii=False)); print('byRoute', out['byRoute'])
    for m in (mu, mx): print(m)
