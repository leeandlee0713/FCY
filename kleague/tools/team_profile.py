# -*- coding: utf-8 -*-
"""K리그 컬러스 2026 · 팀 기록 한눈에.

구단별 포털 누계(90분 이상 출전 선수 기록을 구단별로 더한 값)만 받아 리그별로 계산한다.
- 유형은 두 축만 쓴다: 점유율 P, 점유율 보정 수비 행동 D − β(P − 50). 합산 점수와 가중치는 없다.
- 성적·순위·승점·기대득점·실점·포메이션·선수 구성은 입력으로 받지 않는다.
- 수비 행동은 원자료 (tka + int + cut) ÷ G부터 계산한다. 예전 gm.intens(×50÷(100−P))나 반올림된 값을 쓰지 않는다.
요청서: '팀 기록 한눈에' 구현 요청(2026-12-13).
"""
from math import isfinite, fsum, sqrt
from statistics import fmean

VERSION = "kl-team-2026-v1"
TOTALS = "pa ps sh pash lpa fwd ftp tka int cut rec tks".split()
COPY = {
    "HH": "점유율이 리그 평균보다 높고, 수비 행동도 많은 편이에요.",
    "HM": "점유율은 높은 편이고, 수비 행동은 리그 평균에 가까워요.",
    "HL": "점유율은 리그 평균보다 높고, 수비 행동은 적은 편이에요.",
    "MH": "점유율은 리그 평균에 가깝고, 수비 행동은 많은 편이에요.",
    "MM": "점유율과 수비 행동 모두 리그 평균에 가까워요.",
    "ML": "점유율은 리그 평균에 가깝고, 수비 행동은 적은 편이에요.",
    "LH": "점유율은 리그 평균보다 낮고, 수비 행동은 많은 편이에요.",
    "LM": "점유율은 낮은 편이고, 수비 행동은 리그 평균에 가까워요.",
    "LL": "점유율이 리그 평균보다 낮고, 수비 행동도 적은 편이에요.",
}
P_LABEL = dict(H="높음", M="평균권", L="낮음")
D_LABEL = dict(H="많음", M="평균권", L="적음")
SIZE = (("K1", 12), ("K2", 17))


def band(z, cut=0.3):
    return "H" if z >= cut else "L" if z <= -cut else "M"


def ratio(n, d, scale=1):
    return scale * n / d if d > 0 else None


def standardize(values):
    """모집단 표준편차(분모 N)로 z를 만들고 ±2.5에서 자른다."""
    mu = fmean(values)
    sd = sqrt(fmean((x - mu) ** 2 for x in values))
    if sd < 1e-12:
        raise ValueError("축의 분산이 없어 팀 유형을 비교할 수 없습니다.")
    return mu, [max(-2.5, min(2.5, (v - mu) / sd)) for v in values]


def check(r):
    fields = TOTALS + ["gkpa", "gklpa", "games", "regular"]
    if not r.get("id"):
        raise ValueError("구단 ID 없음")
    for k in fields:
        if k not in r:
            raise ValueError(f"{r['id']} 필수 입력 누락: {k}")
        if type(r[k]) is not int or r[k] < 0:
            raise ValueError(f"{r['id']} 누계 오류: {k}={r[k]!r}")
    p = r.get("poss")
    if type(p) not in (float, int) or not isfinite(p) or not 0 < p < 100:
        raise ValueError(f"{r['id']} 점유율(%) 오류: {p!r}")
    if r["games"] <= 0:
        raise ValueError(f"{r['id']} 0경기")
    if not (0 < r["regular"] <= r["games"]):
        raise ValueError(f"{r['id']} 경기 수 오류: 정규 {r['regular']}, 집계 {r['games']}")
    if r["pa"] <= 0:
        raise ValueError(f"{r['id']} 패스 표본 없음")
    for x, y in (("ps", "pa"), ("fwd", "ps"), ("ftp", "ps"), ("lpa", "pa"), ("pash", "sh"), ("tks", "tka"),
                 ("gklpa", "gkpa"), ("gkpa", "pa"), ("gklpa", "lpa")):
        if r[x] > r[y]:
            raise ValueError(f"{r['id']} {x} > {y}")


def profiles(rows):
    rows = list(rows)
    ids = [r.get("id") for r in rows]
    if len(set(ids)) != len(ids):
        raise ValueError("중복 구단 ID")
    if {r.get("league") for r in rows} != {"K1", "K2"}:
        raise ValueError("2026 K1·K2 전체 구단을 입력하세요.")
    output = {}
    for league, count in SIZE:
        teams = [r for r in rows if r["league"] == league]
        if len(teams) != count:
            raise ValueError(f"{league} 구단 수 {len(teams)} (기대 {count})")
        for r in teams:
            check(r)
        p = [float(r["poss"]) for r in teams]
        raw = [(r["tka"] + r["int"] + r["cut"]) / r["games"] for r in teams]
        mp, zp = standardize(p)
        md = fmean(raw)
        # 리그 안 단순 회귀(구단당 한 표, 절편 포함). 기울기 부호는 고정하지 않는다. P = 50이면 원래 D가 남는다.
        beta = fsum((x - mp) * (y - md) for x, y in zip(p, raw)) / fsum((x - mp) ** 2 for x in p)
        adj = [d - beta * (x - 50) for d, x in zip(raw, p)]
        ma, za = standardize(adj)
        for i, r in enumerate(teams):
            a, b = zp[i], za[i]
            code = band(a) + band(b)
            g = r["games"]
            output[r["id"]] = {
                "version": VERSION, "league": league, "games": g, "po": g > r["regular"],
                "type": code, "posLabel": P_LABEL[code[0]], "actLabel": D_LABEL[code[1]], "description": COPY[code],
                # 0.2배·0.4배 기준으로 바꿨을 때 칸이 달라지는 축이 하나라도 있으면 경계 안내
                "nearBoundary": any(band(v, 0.2) != band(v, 0.4) for v in (a, b)),
                "poss": p[i], "actions50": adj[i],
                "pass50": 50 * r["pa"] / (g * p[i]), "gkLongPct": ratio(r["gklpa"], r["gkpa"], 100),
                "thirdPct": ratio(r["ftp"], r["ps"], 100), "thirdPG": r["ftp"] / g,
                "boxPct": ratio(r["pash"], r["sh"], 100), "boxPG": r["pash"] / g,
                "forwardPct": ratio(r["fwd"], r["ps"], 100), "longPct": ratio(r["lpa"], r["pa"], 100),
                "passesPerShot": ratio(r["pa"], r["sh"]), "recoverySumPG": (r["rec"] + r["tks"] + r["int"]) / g,
                "audit": {"beta": beta, "rawActions": raw[i], "meanPoss": mp, "meanActions50": ma,
                          "zPoss": a, "zActions": b},
            }
    return output


def rows_from_build(teams, TS, PORTAL):
    """build_data.py의 구단별 포털 합계와 같은 행 집합. 개인 식별값은 가져오지 않는다.
    PORTAL은 구단별 행이라 시즌 중 이적 선수는 뛴 구단마다 그 구단 몫만 들어 있다(통합 기록을 두 번 더하지 않는다)."""
    rows = []
    for tid, t in teams.items():
        lg = t["league"]
        if lg not in ("K1", "K2"):
            continue
        keepers = [r for r in PORTAL[lg][tid] if r["pos"] == "GK"]
        rows.append(dict(id=tid, league=lg, poss=t["poss"], games=t["xgP"], regular=t["p"],
                         gkpa=sum(r["pa"] for r in keepers), gklpa=sum(r["lpa"] for r in keepers),
                         **{k: TS[tid][k] for k in TOTALS}))
    return rows


def from_build(teams, TS, PORTAL):
    return profiles(rows_from_build(teams, TS, PORTAL))
