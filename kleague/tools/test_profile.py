# -*- coding: utf-8 -*-
"""팀 기록 한눈에(team_profile.py) 회귀·단위 테스트. 실행: python3 -B kleague/tools/test_profile.py"""
import copy, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import team_profile as tp

# 실제 2026 입력: 사이트 빌드와 같은 경로(build_data.py)로 만든 구단별 누계
import contextlib, io
with contextlib.redirect_stdout(io.StringIO()):
    import build_data as B
ROWS = tp.rows_from_build(B.teams, B.TS, B.PORTAL)
OUT = tp.profiles(ROWS)
SHORT = {t["id"]: t["short"] for t in B.teams.values()}
ok = 0
def eq(a, b, msg):
    global ok
    assert a == b, f"{msg}: {a!r} != {b!r}"; ok += 1
def near(a, b, tol, msg):
    global ok
    assert abs(a - b) <= tol, f"{msg}: {a} vs {b}"; ok += 1

# 1. 검산값(결과를 상수로 넣지 않고 계산 결과를 대조)
lg = lambda L: [v for v in OUT.values() if v["league"] == L]
near(lg("K1")[0]["audit"]["beta"], 0.125911, 1e-6, "K1 기울기")
near(lg("K2")[0]["audit"]["beta"], -0.236112, 1e-6, "K2 기울기")
near(lg("K1")[0]["audit"]["meanActions50"], 48.4364, 1e-4, "K1 보정 평균")
near(lg("K2")[0]["audit"]["meanActions50"], 51.4514, 1e-4, "K2 보정 평균")
for L in ("K1", "K2"):
    T = lg(L); mp = sum(t["poss"] for t in T) / len(T); ma = sum(t["actions50"] for t in T) / len(T)
    near(sum((t["poss"] - mp) * (t["actions50"] - ma) for t in T) / len(T), 0, 1e-9, f"{L} 점유율·보정 수비 행동 공분산")
u = OUT["ULS"]
eq(u["poss"], 47.52, "울산 점유율"); near(u["actions50"], 51.496, 5e-4, "울산 보정 수비 행동"); eq(round(u["actions50"], 1), 51.5, "울산 표시")
eq((u["posLabel"], u["actLabel"]), ("낮음", "많음"), "울산 유형")
eq(OUT["GWN"]["type"], "HH", "강원"); eq(OUT["GIM"]["type"], "HH", "김천"); eq(OUT["ANS"]["type"], "LM", "안산")
near(OUT["ANS"]["audit"]["zActions"], -0.181, 1e-3, "안산 수비 행동 z")
eq(sorted(SHORT[k] for k, v in OUT.items() if v["nearBoundary"]), sorted("대전 안양 김천 광주 수원삼성 대구 천안 전남".split()), "경계 8팀")
EXPECT = {"HH": "대전 강원 김천 수원삼성 수원FC 부산", "HM": "대구", "HL": "서울 전북 인천 서울E 충북청주", "MH": "김포 성남 경남",
          "MM": "", "ML": "포항", "LH": "울산 안양 용인 김해", "LM": "부천 파주 안산", "LL": "제주 광주 화성 충남아산 천안 전남"}
for code, names in EXPECT.items():
    eq(sorted(SHORT[k] for k, v in OUT.items() if v["type"] == code), sorted(names.split()), f"{code} 팀 목록")
near(OUT["PAJ"]["thirdPG"], 48.7, .05, "파주 공격지역 패스 성공"); near(OUT["SSB"]["thirdPG"], 79.6, .05, "수원삼성 공격지역 패스 성공")
near(OUT["GWN"]["gkLongPct"], 69.0, .05, "강원 GK 롱패스"); near(OUT["GIM"]["gkLongPct"], 42.1, .05, "김천 GK 롱패스")
eq(sorted((SHORT[k], v["games"]) for k, v in OUT.items() if v["po"]), [("대구", 34), ("부산", 33), ("서울E", 34), ("화성", 33)], "PO 포함 4팀")
eq({v["games"] for v in lg("K1")}, {38}, "K1 38경기")
# 사이트 데이터의 gm.intens가 같은 값(한 계산식)을 쓰는지
for t in B.team_out:
    eq(t["gm"]["intens"], round(t["teamProfile"]["actions50"], 1), f"{t['id']} gm.intens = actions50")

# 2. 입력 독립성: 순위·포메이션·구형 intens를 넣거나 바꿔도 판정이 같다
rows2 = copy.deepcopy(ROWS)
for i, r in enumerate(rows2):
    r.update(rank=99 - i, form="3-4-3", pts=0, intens=999.0, gm={"intens": -1})
out2 = tp.profiles(rows2)
eq({k: v["type"] for k, v in out2.items()}, {k: v["type"] for k, v in OUT.items()}, "순위·포메이션·구형 intens 무관")

# 3. 분모 0 → 해당 비율만 자료 없음
rows3 = copy.deepcopy(ROWS)
r = next(x for x in rows3 if x["id"] == "SEO"); r.update(sh=0, pash=0, gkpa=0, gklpa=0)
o = tp.profiles(rows3)["SEO"]
eq((o["boxPct"], o["passesPerShot"], o["gkLongPct"]), (None, None, None), "분모 0 → None")
eq(o["type"], OUT["SEO"]["type"], "분모 0이어도 유형 유지")

# 4. 오류 입력은 유형을 만들지 않는다
def bad(fn, msg):
    global ok
    rows = copy.deepcopy(ROWS); fn(rows)
    try: tp.profiles(rows)
    except ValueError: ok += 1; return
    raise AssertionError(msg)
bad(lambda R: R.append(dict(R[0])), "중복 구단")
bad(lambda R: R.pop(0), "구단 누락")
bad(lambda R: R[0].update(games=0, regular=0), "0경기")
bad(lambda R: R[0].pop("tka"), "필수 입력 누락")
bad(lambda R: R[0].update(poss=float("nan")), "점유율 오류")
bad(lambda R: [r.update(poss=50.0) for r in R if r["league"] == "K1"], "축 분산 0")

# 5. 경계 단위 테스트(±0.3, MM)
eq([tp.band(z) for z in (0.3, 0.2999999, -0.2999999, -0.3, 2.5, -2.5)], list("HMMLHL"), "±0.3 경계")
syn = []
for L, n in tp.SIZE:
    for i in range(n):
        syn.append(dict(id=f"{L}{i}", league=L, poss=50.0 + (i - (n - 1) / 2), games=30, regular=30, gkpa=100, gklpa=40,
                        pa=12000, ps=10000, sh=300, pash=180, lpa=1500, fwd=3500, ftp=2000,
                        tka=600 + (0 if 2 * i == n - 1 else 60 if min(i, n - 1 - i) % 2 == 0 else -60),
                        int=300, cut=600, rec=1500, tks=300))
so = tp.profiles(syn)  # K2 가운데 팀(K28)은 점유율·수비 행동 모두 정확히 리그 평균
eq(so["K28"]["type"], "MM", "MM 조합 생성"); eq(so["K28"]["description"], tp.COPY["MM"], "MM 문구")
eq(so["K28"]["nearBoundary"], False, "평균 팀은 경계 아님")
# 6. 유망주 부문(22세 이하 · 20세 이하 · 데뷔 시즌)
PL = {p["id"]: p for p in B.players}
for t in B.team_out:
    for k, ids in t["prospects"].items():
        for i in ids:
            q = PL[i]
            eq(q["ageYears"] <= (20 if k == "u20" else 22), True, f"{t['id']} {k} 나이")
            if k == "debut": eq(q.get("debut"), True, f"{i} 데뷔 판정")
eq(all(p.get("debut") is None or p["ageYears"] <= 22 for p in B.players if "debut" in p), True, "데뷔 판정은 22세 이하만")
eq(PL["SEO-son-jeong-beom"]["debut"], True, "손정범 2026 데뷔")
eq(PL["SEO-jeong-hyeon-woo"]["debut"], True, "정현우(2004년생) 2026 데뷔 · 광주 2019~21 기록은 2000년생 정현우")
eq(PL["ANY-김지훈"]["debut"], False, "김지훈(2004년생) 2025 안양 출장")
eq(PL["YGN-김진호"]["debut"], False, "김진호(2006년생) 2025 제주 출장")
eq(sum(1 for p in B.players if p.get("ageYears") is not None and p["ageYears"] <= 22 and p.get("debut") is None), 0, "22세 이하 데뷔 판정 미확인 없음")
eq(sum(1 for p in B.players if p.get("weight")) >= 830, True, "몸무게 기록")
eq(PL["SEO-son-jeong-beom"]["born"], "2007-09-28", "생년월일 형식")

# 올스타와 시즌 평가(2026-12-14)
_as = B.out["allstars"]
eq([len(_as[k]) for k in ("K1", "K2", "U22")], [3, 3, 2], "올스타 군 수")
_ids = [c["pid"] for k in ("K1", "K2") for xi in _as[k] for c in xi]
eq(len(_ids), len(set(_ids)), "리그 올스타 중복 없음")
eq(all(len(xi) == 11 and sum(c["slot"] == "GK" for c in xi) == 1 for k in _as for xi in _as[k]), True, "11명 · GK 1명")
eq(all(PL[c["pid"]]["league"] == k for k in ("K1", "K2") for xi in _as[k] for c in xi), True, "리그 올스타는 해당 리그 선수")
eq(all(PL[c["pid"]]["ageYears"] <= 22 for xi in _as["U22"] for c in xi), True, "22세 이하 올스타 나이")
eq(all(sorted(c["pos"] for c in xi) == sorted(["GK", "LB", "CB", "CB", "RB", "MF", "MF", "MF", "LW", "ST", "RW"])
       for k in _as for xi in _as[k]), True, "올스타 자리 구성 4-3-3")
import allstars as _A
_side = [(c["pid"], c["pos"]) for k in _as for xi in _as[k] for c in xi if c["pos"] in ("LB", "RB", "LW", "RW", "ST", "MF")
         and _A.STARTS.get(c["pid"]) and c["pos"] not in set.union(*_A.zones(c["pid"], c["role"])[:2])]
eq(_side, [], "올스타 자리는 실제 선발 위치(30% 이상)")
_lab = {c["pid"]: c["pos"] for k in ("K1",) for xi in _as[k] for c in xi}
eq((_lab["SEO-choi-jun"], _lab["SEO-moon-seon-min"]), ("RB", "LW"), "최준 오른쪽 풀백, 문선민 왼쪽 윙")
eq(all(t.get("verdict", {}).get("tone") in ("good", "mixed", "bad") for t in B.team_out), True, "29개 구단 시즌 평가")
print(f"PASS · team profile {ok} checks · K1 β {lg('K1')[0]['audit']['beta']:+.6f} · K2 β {lg('K2')[0]['audit']['beta']:+.6f}")
