"""TFM-U·TFM-X를 지금 선수에게 적용한다. 기준일은 다음 이적 시장이 열리는 2027-01-01.

실행: python3 tools/tfm/apply.py   (fit.py를 먼저 돌려 model.json을 만든 뒤)
산출: tools/tfm/values.csv (단위 억 원, 1유로 = 1,600원. 추정값은 중앙값)
"""
import csv, json, math, datetime as dt, statistics as st
from scipy import stats
import tfm

T = dt.date(2027, 1, 1)
KRW = 16/1e6            # EUR → 억 원
STALE_MAX = 550       # 시장가가 이보다 오래됐으면 TFM-X를 내지 않는다(일)
POS = {'G': 'GK', 'D': 'DF', 'M': 'MF', 'F': 'FW'}


def site_players():
    text = (tfm.HERE.parent.parent/'js/data.js').read_text(encoding='utf-8')
    kl = json.loads(text[text.index('{'):text.rindex('}') + 1])
    # js/records.js의 current와 같은 기준 + 이적료 추정 화면(js/fees.js)의 제외 기준
    return [p for p in kl['players'] if not p.get('left') and (not p.get('other') or p.get('currentId') == p['id'])
            and not p.get('mergedInto') and not p.get('identityReview') and len(p.get('born') or '') == 10 and (p.get('club') or {}).get('apps')]


def main():
    model = json.loads((tfm.HERE/'model.json').read_text()); rows, _ = tfm.load()
    clubs = json.loads((tfm.HERE/'clubs_tm.json').read_text())['clubs']
    # 매수 구단 수준의 기준값: K리그 선수를 유료로 산 국내·해외 구단의 중앙값
    buy = {m: st.median(r['buy_med'] for r in rows if r['buy_med'] and (r['market'] != 'dom') == m) for m in (False, True)}
    with (tfm.HERE/'players_tm_now.psv').open() as f:
        tm = list(csv.DictReader(f, delimiter='|'))
    players = site_players(); by = {}
    for p in players: by.setdefault(p['born'], []).append(p)
    used = {}
    for r in tm:                                       # 생년월일 + 구단, 안 되면 생년월일 + 키, 그래도 여럿이면 잇지 않는다
        c = by.get(r['dob'], []); team = clubs.get(r['club_id'], {}).get('team')
        hit = [p for p in c if p['team'] == team] or [p for p in c if str(p.get('height', '')) == r['height']] or c
        if len(hit) == 1 and hit[0]['id'] not in used: used[hit[0]['id']] = r
    f = lambda name, feats: math.exp(sum(model[name]['formula'][k]*feats[k] for k in model[name]['formula']))*KRW
    out = []
    for p in players:
        age = (T - dt.date.fromisoformat(p['born'])).days/365.25; c = p['club']; r = used.get(p['id'])
        base = dict(age=age, pos=p['group'], foreign=int(p['nat'] != 'KOR'), mil=0, year=T.year, apps=c['apps'], goals=c['g'], assists=c['a'],
                    k2=int(p['league'] == 'K2'), mv=None, buy_med=None, sell_med=None)
        row = dict(id=p['id'], name=p['ko'], team=p['team'], league=p['league'], pos=p['group'], age=round(age, 1), apps=c['apps'], ga=c['g'] + c['a'])
        for ov, mk in ((False, 'dom'), (True, 'eu')):
            e = dict(base, market=mk)
            row['U_' + mk] = f('U', tfm.feats(e))
            if r and (T - dt.datetime.strptime(r['mv_date'], '%y%m%d').date()).days <= STALE_MAX:
                e.update(pos=POS.get(r['pos'], p['group']), mv=int(r['mv_k'])*1000, mv12=int(r['mv12_k'])*1000 if r['mv12_k'] else None, peak=int(r['peak_k'])*1000,
                         stale=(T - dt.datetime.strptime(r['mv_date'], '%y%m%d').date()).days, buy_med=buy[ov], sell_med=clubs.get(r['club_id'], {}).get('sell'))
                row['X_' + mk] = f('X', tfm.feats(e))
        if r: row.update(tmId=r['id'], mv=int(r['mv_k'])*1000*KRW, mvDate='20' + r['mv_date'][:2] + '-' + r['mv_date'][2:4] + '-' + r['mv_date'][4:])
        out.append(row)
    out.sort(key=lambda r: -r.get('X_dom', r['U_dom']))
    cols = ['id', 'name', 'team', 'league', 'pos', 'age', 'apps', 'ga', 'U_dom', 'U_eu', 'X_dom', 'X_eu', 'mv', 'mvDate', 'tmId']
    head = ['id', '선수', '구단', '리그', '포지션', '나이', '경기', '골+도움', 'TFM-U 국내', 'TFM-U 해외', 'TFM-X 국내', 'TFM-X 해외', 'Transfermarkt 시장가', '시장가 기준일', 'tmId']
    with (tfm.HERE/'values.csv').open('w', newline='', encoding='utf-8') as fh:
        w = csv.writer(fh); w.writerow(head)
        for r in out: w.writerow([round(r[c], 2) if isinstance(r.get(c), float) and c != 'age' else r.get(c, '') for c in cols])
    both = [r for r in out if 'X_dom' in r]
    return out, both, buy


if __name__ == '__main__':
    out, both, buy = main()
    lg = [math.log(r['U_dom']) for r in both], [math.log(r['X_dom']) for r in both]
    print('선수', len(out), '· TFM-X까지 계산', len(both), '· 매수 구단 기준값', {k: round(v, 3) for k, v in buy.items()})
    print('U·X 순위 상관(Spearman)', round(stats.spearmanr(*lg)[0], 3), '· 로그 차이 중앙값', round(st.median(abs(a - b) for a, b in zip(*lg)), 3),
          '· 중앙값 U', round(st.median(r['U_dom'] for r in both), 2), 'X', round(st.median(r['X_dom'] for r in both), 2))
    for key in ('X_dom', 'U_dom'):
        print(key, ' / '.join(f"{r['name']} {r[key]:.1f}" for r in sorted((r for r in out if key in r), key=lambda r: -r[key])[:15]))
