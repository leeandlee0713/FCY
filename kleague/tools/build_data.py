# -*- coding: utf-8 -*-
"""원자료(raw_k1.py, raw_lower.py)로 kleague/js/data.js를 만든다.

  python3 kleague/tools/build_data.py

공개 기록은 그대로 쓰고, 공개되지 않은 지표(트래킹·세부 이벤트·계약·연봉)는 아래 모델로 추정한다.
추정값은 필드별로 est 목록에 이름을 남겨 화면에서 구분 표시한다.
"""
import hashlib, json, math, os, sys
from datetime import date

sys.path.insert(0, os.path.dirname(__file__))
from raw_k1 import TEAMS, PLAYERS
from raw_lower import K2_TEAMS, K2_PLAYERS, K3_TABLE, K4_TABLE

TODAY = date(2026, 12, 7)
SEASON_MIN = 38 * 90

# ---------------------------------------------------------------- helpers
def h(s, k=""):
    """이름 기반의 재현 가능한 의사난수 (-1~1)."""
    d = hashlib.md5((s + "|" + k).encode()).hexdigest()
    return (int(d[:8], 16) / 0xFFFFFFFF) * 2 - 1

def clamp(x, a, b):
    return max(a, min(b, x))

def r1(x):
    return round(x, 1)

def r2(x):
    return round(x, 2)

def parse_extra(s):
    out = {}
    s = s.strip()
    if not s:
        return out
    # 값에 공백이 들어가는 키(left, loan, own)는 마지막까지 이어 붙인다
    parts = s.split(" ")
    cur = None
    for p in parts:
        if "=" in p and p.split("=")[0] in KEYS:
            k, v = p.split("=", 1)
            cur = k
            out[k] = v
        elif cur:
            out[cur] += " " + p
    for k, v in list(out.items()):
        if k in ("left", "loan", "own"):
            continue
        out[k] = float(v)
    return out

KEYS = {"min", "rt", "xg", "xa", "cc", "bcc", "sh", "sot", "box", "drb", "acp", "lb", "tkl", "int", "clr", "blk",
        "rec", "dc", "cs", "svp", "spg", "gp", "yc", "rc", "own", "left", "loan"}

def age_of(born):
    if born.endswith("~"):
        y = int(born[:-1])
        return TODAY.year - y - 0.5, False
    y, m, d = map(int, born.split("-"))
    b = date(y, m, d)
    a = (TODAY - b).days / 365.25
    return a, True

# ---------------------------------------------------------------- role model
GROUP = {"GK": "GK", "CB": "DF", "FB": "DF", "DM": "MF", "CM": "MF", "AM": "MF", "W": "FW", "ST": "FW"}
ROLE_KO = {"GK": "골키퍼", "CB": "센터백", "FB": "풀백", "DM": "수비형 미드필더", "CM": "중앙 미드필더",
           "AM": "공격형 미드필더", "W": "윙어", "ST": "스트라이커"}
ROLE_W = {"GK": 0.85, "CB": 0.9, "FB": 0.85, "DM": 0.95, "CM": 1.0, "AM": 1.1, "W": 1.05, "ST": 1.15}

# 지표 정의: key, 라벨, 단위, 그룹
METRICS = [
    ("xg90", "xG", "/90", "att"), ("xa90", "xA", "/90", "att"), ("sh90", "슈팅", "/90", "att"),
    ("sot90", "유효슈팅", "/90", "att"), ("box90", "박스 안 터치", "/90", "att"), ("drb90", "드리블 성공", "/90", "att"),
    ("cc90", "찬스 메이킹", "/90", "att"),
    ("acp90", "정확한 패스", "/90", "pas"), ("pas", "패스 성공률", "%", "pas"), ("prg90", "전진 패스", "/90", "pas"),
    ("lb90", "정확한 롱볼", "/90", "pas"),
    ("tkl90", "태클", "/90", "def"), ("int90", "인터셉트", "/90", "def"), ("clr90", "걷어내기", "/90", "def"),
    ("rec90", "볼 회수", "/90", "def"), ("aer", "공중볼 승률", "%", "def"), ("duel", "경합 승률", "%", "def"),
    ("dist", "총 이동거리", "km/90", "phy"), ("hsr", "고속 주행(20km/h+)", "m/90", "phy"), ("spr", "스프린트", "회/90", "phy"),
    ("vmax", "최고 속도", "km/h", "phy"), ("acc", "고강도 가속", "회/90", "phy"),
    ("rib", "뒷공간 침투", "회/90", "off"), ("prs", "압박 시도", "회/90", "off"), ("ctr", "압박 후 탈취", "회/90", "off"),
]
GK_METRICS = [
    ("svp", "선방률", "%", "gk"), ("gp90", "실점 방지(PSxG-실점)", "/90", "gk"), ("spg", "선방", "/90", "gk"),
    ("clm", "공중볼 처리", "/90", "gk"), ("swp", "스위퍼 액션", "/90", "gk"), ("gkl", "롱패스 성공률", "%", "gk"),
    ("acp90", "정확한 패스", "/90", "pas"), ("dist", "총 이동거리", "km/90", "phy"),
]

# 역할별 평균, 표준편차, 품질 상관(load)
BASE = {
 "xg90":  {"CB": (.05,.03,.2), "FB": (.06,.04,.3), "DM": (.05,.03,.3), "CM": (.10,.05,.5), "AM": (.20,.08,.7), "W": (.24,.09,.7), "ST": (.40,.12,.8)},
 "xa90":  {"CB": (.03,.02,.2), "FB": (.12,.05,.6), "DM": (.07,.04,.4), "CM": (.11,.05,.6), "AM": (.20,.07,.8), "W": (.17,.07,.7), "ST": (.09,.05,.5)},
 "sh90":  {"CB": (.5,.3,.2), "FB": (.6,.3,.3), "DM": (.7,.3,.3), "CM": (1.1,.5,.5), "AM": (1.9,.7,.6), "W": (2.0,.7,.6), "ST": (2.6,.8,.7)},
 "sot90": {"CB": (.15,.1,.2), "FB": (.2,.1,.3), "DM": (.2,.1,.3), "CM": (.35,.2,.5), "AM": (.7,.3,.6), "W": (.7,.3,.6), "ST": (1.0,.35,.7)},
 "box90": {"CB": (.9,.4,.1), "FB": (1.6,.7,.4), "DM": (.9,.4,.2), "CM": (1.6,.7,.4), "AM": (3.6,1.2,.6), "W": (4.0,1.3,.6), "ST": (5.6,1.4,.6)},
 "drb90": {"CB": (.2,.15,.2), "FB": (.6,.3,.4), "DM": (.4,.2,.3), "CM": (.6,.3,.4), "AM": (1.1,.4,.6), "W": (1.3,.5,.7), "ST": (.7,.3,.4)},
 "cc90":  {"CB": (.2,.12,.2), "FB": (1.0,.4,.6), "DM": (.7,.3,.4), "CM": (1.0,.4,.6), "AM": (2.0,.7,.8), "W": (1.6,.6,.7), "ST": (.9,.4,.4)},
 "acp90": {"CB": (44,8,.5), "FB": (33,7,.4), "DM": (46,8,.5), "CM": (40,8,.5), "AM": (30,7,.4), "W": (21,6,.3), "ST": (14,4,.2)},
 "pas":   {"CB": (86,3,.4), "FB": (79,4,.3), "DM": (86,3,.4), "CM": (83,4,.4), "AM": (78,4,.3), "W": (74,5,.3), "ST": (68,6,.3)},
 "prg90": {"CB": (3.2,1.1,.5), "FB": (3.6,1.2,.5), "DM": (5.0,1.4,.6), "CM": (4.6,1.4,.6), "AM": (3.6,1.2,.5), "W": (2.0,.8,.4), "ST": (1.0,.5,.3)},
 "lb90":  {"CB": (2.8,1.0,.4), "FB": (1.6,.7,.3), "DM": (3.0,1.1,.5), "CM": (2.4,.9,.4), "AM": (1.2,.6,.3), "W": (.6,.4,.2), "ST": (.3,.2,.1)},
 "tkl90": {"CB": (1.3,.4,.3), "FB": (1.7,.5,.4), "DM": (2.2,.6,.5), "CM": (1.8,.5,.4), "AM": (1.1,.4,.3), "W": (1.0,.4,.3), "ST": (.6,.3,.2)},
 "int90": {"CB": (1.3,.4,.4), "FB": (1.0,.4,.3), "DM": (1.4,.4,.4), "CM": (.9,.3,.3), "AM": (.5,.2,.2), "W": (.4,.2,.2), "ST": (.2,.15,.1)},
 "clr90": {"CB": (4.8,1.1,.4), "FB": (2.0,.7,.3), "DM": (1.8,.6,.3), "CM": (.9,.4,.2), "AM": (.4,.2,.1), "W": (.4,.2,.1), "ST": (.6,.3,.1)},
 "rec90": {"CB": (4.4,1.0,.4), "FB": (4.2,1.0,.4), "DM": (5.6,1.2,.5), "CM": (4.8,1.1,.4), "AM": (3.6,.9,.4), "W": (3.2,.8,.3), "ST": (2.2,.7,.2)},
 "aer":   {"CB": (63,7,.5), "FB": (48,8,.3), "DM": (52,8,.3), "CM": (46,8,.3), "AM": (38,9,.2), "W": (34,9,.2), "ST": (42,10,.5)},
 "duel":  {"CB": (58,5,.5), "FB": (52,5,.4), "DM": (54,5,.5), "CM": (50,5,.4), "AM": (45,5,.4), "W": (44,5,.4), "ST": (42,5,.4)},
 "dist":  {"CB": (9.9,.4,.2), "FB": (10.8,.5,.4), "DM": (11.3,.5,.5), "CM": (11.6,.5,.5), "AM": (11.1,.5,.4), "W": (10.6,.5,.3), "ST": (10.2,.5,.3)},
 "hsr":   {"CB": (520,90,.2), "FB": (820,120,.4), "DM": (640,110,.3), "CM": (720,120,.4), "AM": (780,120,.4), "W": (900,140,.5), "ST": (760,130,.4)},
 "spr":   {"CB": (8,2,.2), "FB": (15,3,.4), "DM": (9,2,.3), "CM": (11,2.5,.4), "AM": (13,3,.4), "W": (18,3.5,.5), "ST": (15,3,.5)},
 "vmax":  {"CB": (31.6,.9,.3), "FB": (32.8,.9,.4), "DM": (31.4,.9,.2), "CM": (31.8,.9,.3), "AM": (32.2,.9,.3), "W": (33.4,1.0,.5), "ST": (32.8,1.0,.4)},
 "acc":   {"CB": (34,6,.2), "FB": (46,7,.4), "DM": (40,6,.3), "CM": (44,7,.4), "AM": (46,7,.4), "W": (52,8,.5), "ST": (48,8,.4)},
 "rib":   {"CB": (.1,.1,.1), "FB": (1.2,.5,.4), "DM": (.3,.2,.2), "CM": (.9,.4,.4), "AM": (2.2,.7,.5), "W": (3.6,1.0,.6), "ST": (4.8,1.2,.6)},
 "prs":   {"CB": (9,2.5,.2), "FB": (14,3,.3), "DM": (17,3.5,.4), "CM": (18,4,.4), "AM": (17,4,.4), "W": (15,3.5,.3), "ST": (14,3.5,.3)},
 "ctr":   {"CB": (.6,.3,.2), "FB": (1.0,.4,.3), "DM": (1.5,.5,.4), "CM": (1.4,.5,.4), "AM": (1.2,.4,.4), "W": (1.0,.4,.3), "ST": (.8,.3,.3)},
}
GK_BASE = {"svp": (70, 3.5, .7), "gp90": (0.0, .12, .8), "spg": (2.9, .4, .2), "clm": (.6, .2, .3),
           "swp": (.35, .12, .3), "gkl": (48, 7, .3), "acp90": (24, 5, .3), "dist": (5.4, .3, .1)}

# 실제값 → 모델 키 변환
REAL_MAP = {"sh": "sh90", "sot": "sot90", "box": "box90", "drb": "drb90", "acp": "acp90", "lb": "lb90",
            "tkl": "tkl90", "int": "int90", "clr": "clr90", "rec": "rec90"}

# ---------------------------------------------------------------- 공통 파라미터
LEAGUE_PAY = 1368.1              # 2025 K리그1 11개 구단 연봉 총액(억, 연맹 공개, 상무 제외)
REPL_PTS = 24                    # 대체 선수만으로 꾸린 팀의 기대 승점(38경기)
DISC = 0.09                      # 할인율: 무위험 3% + 스포츠 자산 위험 프리미엄 6%
Q_REPL = 6.55                    # 대체 수준 평점

AGE_GROWTH = [(21, .10), (23, .06), (26, .02), (29, 0.0), (31, -.06), (33, -.12), (99, -.20)]
MULT = [(20, 3.4), (21, 3.2), (22, 3.0), (23, 2.8), (24, 2.6), (25, 2.4), (26, 2.2), (27, 2.0), (28, 1.8),
        (29, 1.6), (30, 1.35), (31, 1.1), (32, 0.85), (33, 0.6), (99, 0.4)]
CONTRACT_F = {0: 0.3, 1: 0.65, 2: 0.85}

def growth(age, gk):
    a = age - (3 if gk else 0)
    for lim, g in AGE_GROWTH:
        if a <= lim:
            return g
    return -.2

def mult(age, gk):
    a = int(age - (3 if gk else 0))
    for lim, m in MULT:
        if a <= lim:
            return m
    return .4

# ---------------------------------------------------------------- 선수 파싱
teams = {t["id"]: dict(t) for t in TEAMS}
for t in teams.values():
    t["league"] = "K1"
    t["ppg"] = t["pts"] / t["p"]

players = []
for tid, block in PLAYERS.items():
    for line in block.strip().splitlines():
        no, role, ko, en, nat, born, st, sb, g, a, extra = (line.split("|") + [""])[:11]
        ex = parse_extra(extra)
        age, dob_ok = age_of(born)
        p = dict(id=f"{tid}-{en.lower().replace(' ', '-').replace('.', '')}", team=tid, league="K1", no=no, role=role,
                 group=GROUP[role], roleKo=ROLE_KO[role], ko=ko, en=en, nat=nat, born=born.rstrip("~"),
                 age=r1(age), g=int(g), a=int(a), est=[], real={})
        if not dob_ok:
            p["est"].append("age")
        if st != "~":
            p["st"], p["sb"] = int(st), int(sb)
            mins = ex.get("min", min(SEASON_MIN, p["st"] * 86 + p["sb"] * 24))
            if "min" not in ex:
                p["est"].append("min")
        else:
            if "min" in ex:
                mins = ex["min"]
            else:
                ga = p["g"] + p["a"]
                rich = sum(1 for k in ex if k not in ("yc", "rc", "own", "left", "loan"))
                mins = 3000 if role == "GK" else clamp(1300 + ga * 70 + rich * 160 + h(en, "m") * 250, 700, 3000)
                p["est"].append("min")
            p["st"] = int(round(mins / 88))
            p["sb"] = int(clamp(round(4 + h(en, "sb") * 3), 0, 12))
            p["est"].append("apps")
        p["min"] = int(mins)
        for k in ("left", "loan", "own"):
            if k in ex:
                p[k] = ex[k]
        p["yc"] = int(ex.get("yc", 0)) if "yc" in ex else None
        p["rc"] = int(ex.get("rc", 0)) if "rc" in ex else None
        p["_ex"] = ex
        players.append(p)

# ---------------------------------------------------------------- 평점(Q)
# 공개 평점(FotMob)이 있으면 60%, 출전 비중·공격 생산·팀 성적으로 만든 모델 평점을 40% 섞는다.
# 공개 평점이 없으면 모델 평점만 쓴다.
def model_q(p, t, ex):
    share = p["min"] / SEASON_MIN
    q = 6.62 + (t["ppg"] - 1.37) * 0.32 + share * 0.28
    per90 = (p["g"] + p["a"]) / max(p["min"], 300) * 90
    exp = {"GK": 0, "CB": .05, "FB": .12, "DM": .1, "CM": .18, "AM": .35, "W": .38, "ST": .5}[p["role"]]
    if p["role"] != "GK":
        q += clamp((per90 - exp) * 1.1, -.25, .45)
    elif "gp" in ex:
        q += clamp(ex["gp"] / 38, -.3, .3)
    if "dc" in ex:
        q += clamp((ex["dc"] - 7.5) * 0.04, -.08, .14)
    return q + h(p["en"], "q") * 0.05

for p in players:
    t = teams[p["team"]]
    ex = p["_ex"]
    mq = model_q(p, t, ex)
    if "rt" in ex:
        p["real"]["rt"] = ex["rt"]
        p["q"] = r2(0.6 * ex["rt"] + 0.4 * clamp(mq, 6.25, 7.6))
    else:
        p["q"] = r2(clamp(mq, 6.25, 7.45))
        p["est"].append("rt")

# ---------------------------------------------------------------- 세부 지표
for p in players:
    ex = p["_ex"]
    z = (p["q"] - 6.85) / 0.25
    m = {}
    if p["role"] == "GK":
        for k, (mu, sd, ld) in GK_BASE.items():
            m[k] = mu + sd * (ld * z + 0.6 * h(p["en"], k))
        if "svp" in ex: m["svp"] = ex["svp"]
        if "spg" in ex: m["spg"] = ex["spg"]
        if "gp" in ex: m["gp90"] = ex["gp"] / max(p["min"], 90) * 90
        real = {k for k in ("svp", "spg") if k in ex} | ({"gp90"} if "gp" in ex else set())
    else:
        for k, roles in BASE.items():
            mu, sd, ld = roles[p["role"]]
            m[k] = mu + sd * (ld * z + 0.6 * h(p["en"], k))
        real = set()
        for rk, mk in REAL_MAP.items():
            if rk in ex:
                m[mk] = ex[rk]
                real.add(mk)
        mins = max(p["min"], 300)
        if "xg" in ex:
            m["xg90"] = ex["xg"] / mins * 90; real.add("xg90")
        else:
            m["xg90"] = 0.55 * m["xg90"] + 0.45 * (p["g"] * 0.88 / mins * 90)
        if "xa" in ex:
            m["xa90"] = ex["xa"] / mins * 90; real.add("xa90")
        else:
            m["xa90"] = 0.55 * m["xa90"] + 0.45 * (p["a"] * 0.85 / mins * 90)
        if "cc" in ex:
            m["cc90"] = ex["cc"] / mins * 90; real.add("cc90")
        # 공격 기여에 따라 침투·박스 안 터치 보정
        if "box90" not in real:
            m["box90"] = max(m["box90"], m["xg90"] * 11)
        m["rib"] = max(m["rib"], m["xg90"] * 8 if p["role"] in ("ST", "W", "AM") else m["rib"])
        if "sot90" in real and "sh90" not in real:
            m["sh90"] = max(m["sh90"], m["sot90"] * 2.3)
        if "sh90" in real and "sot90" not in real:
            m["sot90"] = m["sh90"] * 0.38
        # 나이에 따른 신체 지표 보정
        age_adj = clamp((p["age"] - 27) / 6, -1, 1.5)
        m["vmax"] -= age_adj * 0.6
        m["spr"] -= age_adj * 1.5
        m["hsr"] -= age_adj * 50
    for k in m:
        lo = 0 if k not in ("pas", "aer", "duel", "svp", "gkl") else 20
        if k == "gp90":
            continue
        m[k] = max(lo, m[k])
    p["m"] = {k: (r2(v) if abs(v) < 10 else r1(v)) for k, v in m.items()}
    p["mReal"] = sorted(real)
    # 공개 원자료 중 화면에 그대로 보여줄 것
    for k in ("xg", "xa", "cc", "bcc", "cs", "svp", "gp"):
        if k in ex:
            p["real"][k] = ex[k]

# ---------------------------------------------------------------- 계약·연봉(추정)
for p in players:
    a = p["age"]
    if "loan" in p and "임대" in p["loan"] and p["nat"] != "KOR":
        end = 2026
    elif p["team"] == "GIM":
        end = 2027 + (1 if a < 24 else 0)
    elif a <= 22:
        end = 2028
    elif a <= 27:
        end = 2027 + (1 if h(p["en"], "c") > 0.3 else 0)
    elif a <= 31:
        end = 2027 if p["q"] > 6.9 or h(p["en"], "c") > 0 else 2026
    else:
        end = 2027 if p["q"] > 7.0 else 2026
    p["contract"] = end
    p["est"].append("contract")

for tid, t in teams.items():
    roster = [p for p in players if p["team"] == tid and "left" not in p]
    if t.get("pay") is None:
        for p in roster:
            p["wage"] = None
        continue
    w = []
    for p in roster:
        base = max(0.05, p["q"] - 6.2) ** 1.6 * (p["min"] / SEASON_MIN + 0.25) * (1.7 if p["nat"] != "KOR" else 1.0)
        base *= 1 + clamp((p["age"] - 22) / 20, -0.3, 0.5)
        w.append(base)
    tot = sum(w)
    for p, x in zip(roster, w):
        p["wage"] = r1(t["pay"] * 0.82 * x / tot)   # 명단에 없는 선수 몫 18%
        p["est"].append("wage")
for p in players:
    p.setdefault("wage", None)

# ---------------------------------------------------------------- PV
pts_sum = sum(t["pts"] for t in teams.values() if t["id"] != "GIM")
PRICE = LEAGUE_PAY / (pts_sum - REPL_PTS * 11)            # 승점 1점의 시장가(억)

def raw_par(p):
    share = p["min"] / SEASON_MIN
    return max(0.0, p["q"] - Q_REPL) * share * ROLE_W[p["role"]]

total_raw = sum(raw_par(p) for p in players)
total_pts_above = sum(t["pts"] for t in teams.values()) - REPL_PTS * 12
K = total_pts_above * 0.85 / total_raw                     # 명단 선수가 승점 85%를 만든다고 가정

def pv_of(p, calib=1.0):
    gk = p["role"] == "GK"
    par = raw_par(p) * K
    annual = par * PRICE
    years = max(0, p["contract"] - 2026)
    horizon = max(1, years)
    uv, par_t, age = 0.0, par, p["age"]
    for t in range(1, horizon + 1):
        age += 1
        par_t *= 1 + growth(age, gk)
        uv += par_t * PRICE / (1 + DISC) ** t
    cf = CONTRACT_F.get(years, 1.0)
    export = 1.15 if (p["nat"] == "KOR" and p["age"] <= 24 and p["q"] >= 6.9) else 1.0
    ga_prem = 1.0 if gk else 1 + min(0.4, 0.02 * (p["g"] + p["a"]))   # 공격 포인트 가시성 프리미엄
    ev = annual * mult(p["age"], gk) * calib * cf * export * ga_prem
    op = 0.0
    if p["age"] <= 23:
        sigma = min(1.0, p["min"] / SEASON_MIN + 0.3)
        op = ev * 0.07 * (24 - p["age"]) * sigma
    pv = max(0.3, 0.5 * uv + 0.5 * ev + op)
    return dict(pv=pv, par=par, annual=annual, uv=uv, ev=ev, op=op, cf=cf, export=export, gaPrem=ga_prem,
                mult=mult(p["age"], gk) * calib, years=years)

# 오베르단(전북→오카야마, 2026년 8월, 21억원) 실거래가로 시장 배수 보정
ober = next(p for p in players if p["en"] == "Oberdan")
ober_c = dict(ober); ober_c["contract"] = 2027; ober_c["min"] = int(ober["min"] * 38 / 24)  # 시즌 전체 환산
base = pv_of(ober_c)
# 0.5*uv + 0.5*ev*c = 21 → c
CALIB = clamp((21 - 0.5 * base["uv"] - base["op"]) / (0.5 * base["ev"]), 0.5, 2.5)

for p in players:
    r = pv_of(p, CALIB)
    unc = 0.15 + 0.05 * sum(1 for k in ("rt", "min", "age", "apps") if k in p["est"])
    p["pv"] = r1(r["pv"])
    p["pvLo"] = r1(r["pv"] * (1 - unc))
    p["pvHi"] = r1(r["pv"] * (1 + unc))
    p["pvb"] = {k: (r2(v) if isinstance(v, float) else v) for k, v in r.items()}
    p["pvb"]["unc"] = r2(unc)

# ---------------------------------------------------------------- 팀 집계
FORM = {"SEO": "4-4-2", "DJN": "4-4-2", "ULS": "4-2-3-1", "GWN": "4-4-2", "JBK": "4-3-3", "ICN": "4-4-2",
        "JEJ": "4-3-3", "ANY": "4-4-2", "POH": "4-2-3-1", "GIM": "4-4-2", "BUC": "3-4-3", "GWJ": "4-4-2"}
SLOTS = {
 "4-4-2": [("GK", ["GK"]), ("LB", ["FB"]), ("CB", ["CB"]), ("CB", ["CB"]), ("RB", ["FB"]), ("LM", ["W", "AM", "FB"]),
           ("CM", ["CM", "DM", "AM"]), ("CM", ["DM", "CM"]), ("RM", ["W", "AM"]), ("ST", ["ST", "W"]), ("ST", ["ST", "AM", "W"])],
 "4-2-3-1": [("GK", ["GK"]), ("LB", ["FB"]), ("CB", ["CB"]), ("CB", ["CB"]), ("RB", ["FB"]), ("DM", ["DM", "CM"]),
           ("DM", ["CM", "DM"]), ("LW", ["W", "AM"]), ("AM", ["AM", "CM", "W"]), ("RW", ["W", "AM"]), ("ST", ["ST"])],
 "4-3-3": [("GK", ["GK"]), ("LB", ["FB"]), ("CB", ["CB"]), ("CB", ["CB"]), ("RB", ["FB"]), ("DM", ["DM", "CM"]),
           ("CM", ["CM", "AM", "DM"]), ("CM", ["CM", "AM", "DM"]), ("LW", ["W", "AM"]), ("ST", ["ST"]), ("RW", ["W", "AM", "ST"])],
 "3-4-3": [("GK", ["GK"]), ("CB", ["CB"]), ("CB", ["CB"]), ("CB", ["CB", "DM"]), ("LWB", ["FB", "W"]), ("CM", ["DM", "CM"]),
           ("CM", ["CM", "DM"]), ("RWB", ["FB", "W"]), ("LW", ["W", "AM"]), ("ST", ["ST"]), ("RW", ["W", "AM", "ST"])],
}

GAME_MODEL = {
 "SEO": ("점유 기반 측면 과부하", "리그 최고 점유율(56.3%)과 최다 xG(60.7)를 함께 낸 유일한 팀. 바베츠·로스가 후방 빌드업을 잡고 정승원이 하프스페이스에서 공격을 연결하며, 클리말라가 박스 안에서 마무리한다. 김진수·문선민의 왼쪽 크로스 루트가 빅찬스의 주 공급원이다."),
 "DJN": ("측면 크로스와 다수 스트라이커", "이명재의 왼발(빅찬스 16회)을 축으로 크로스 비중이 높다. 주민규·디오구·정재희 세 명이 8골 이상을 기록해 득점이 한 명에게 쏠리지 않는다. 실점(47)은 상위권 중 가장 많아 수비 전환 속도가 과제."),
 "ULS": ("이동경 중심의 전환 공격", "점유율은 47.5%로 중위권이지만 xG는 2위. 이동경이 찬스 메이킹 107회로 리그 최다이고, 야고가 경기당 xG 1.07로 박스 안 결정력을 책임진다. 실점 56으로 상위 스플릿 중 수비 지표가 가장 약하다."),
 "GWN": ("중앙 블록과 김대원의 세트플레이", "16무로 리그 최다 무승부. 수비는 실점 39로 2위권이고, 김대원이 11골 11도움에 찬스 메이킹 114회로 공격 대부분을 맡는다. 교체 투입된 훌레일이 90분당 1골 이상을 넣는 조커 패턴이 뚜렷하다."),
 "JBK": ("고점유 4-3-3과 골키퍼 의존 수비", "점유율 55.4%, 실점 39로 리그 2위 수비. 송범근의 실점 방지 +9.9는 리그 최고 수준이다. xG 56.8에 비해 득점 49로 마무리 효율이 낮아 오로보 영입 이후 박스 안 결정력이 개선됐다."),
 "ICN": ("무고사 타깃 축구", "승격 첫 시즌에 6위. 무고사가 팀 득점의 1/3을 책임지고(16골), 이주용·이청용의 크로스가 주 공급로다. 점유율 53.1%로 볼을 잡는 축구를 하지만 xG(44.1)는 중위권."),
 "JEJ": ("낮은 블록과 역습", "점유율 46.2%로 볼을 내주고 실점 40으로 버틴다. 네게바가 득점·찬스 메이킹을 함께 맡는 구조라 의존도가 높다. 셀레스틴·피게이레두의 외국인 센터백 조합이 수비의 축."),
 "ANY": ("마테우스 원맨 플레이메이킹", "마테우스가 14골 7도움으로 공격 포인트의 절반 가까이를 만든다. 점유율 46.2%의 직선적인 공격과 수비 블록 중심. 실점 51로 하위 스플릿 중 수비가 약하다."),
 "POH": ("기성용 레지스타와 측면 전환", "기성용이 후방에서 롱볼(4.1/90)로 경기를 연다. 시즌 중 이호재가 독일로 떠난 뒤 득점력이 떨어져 37골로 리그 최소 득점권. 황서웅·김호진 등 2005년생 미드필더 기용이 늘었다."),
 "GIM": ("높은 점유의 순환 스쿼드", "병역 복무 선수로 구성돼 시즌 중 전역·입대로 명단이 바뀐다. 점유율 55.9%로 2위지만 20무로 결정력이 부족했다. 연고 협약 종료로 순위와 무관하게 강등."),
 "BUC": ("스리백 저점유 역습", "점유율 38.7%로 리그 최저. 스리백에서 바로 갈레고에게 연결하는 단순한 공격으로 승격 첫 시즌을 치렀다. 실점 60으로 하위권."),
 "GWJ": ("짧은 빌드업 고집과 수비 붕괴", "민상기·안영규의 정확한 패스(58~59/90)로 후방부터 짧게 푼다. 그러나 실점 76으로 리그 최다이고 골키퍼 실점 방지 -9.1이 결정적이었다. 이레데일이 12골로 고군분투."),
}

def player_pub(p):
    return {k: v for k, v in p.items() if not k.startswith("_")}

team_out = []
for tid, t in teams.items():
    roster = [p for p in players if p["team"] == tid and "left" not in p]
    mins = sum(p["min"] for p in roster)
    avg_age = sum(p["age"] * p["min"] for p in roster) / mins
    foreign = [p for p in roster if p["nat"] != "KOR"]
    u23 = [p for p in roster if p["age"] < 23.5]
    u23_share = sum(p["min"] for p in u23) / mins
    sq_pv = sum(p["pv"] for p in roster)
    # 베스트 일레븐: 출전시간 우선 그리디
    used, xi = set(), []
    for slot, roles in SLOTS[FORM[tid]]:
        cand = None
        for rl in roles:
            pool = [p for p in roster if p["role"] == rl and p["id"] not in used]
            if pool:
                c = max(pool, key=lambda p: p["min"])
                if cand is None or c["min"] > cand["min"] * 1.35:
                    cand = c
        if cand:
            used.add(cand["id"])
            xi.append({"slot": slot, "pid": cand["id"]})
    key = sorted(roster, key=lambda p: -(p["q"] - 6.5) * p["min"])[:3]
    prospects = sorted([p for p in roster if p["age"] < 24.5 and p["min"] >= 300], key=lambda p: -p["pv"])[:4]
    # 팀 스타일(모델): 점유율·xG·실점으로 추정
    poss = t["poss"]
    style = {
        "ppda": r1(clamp(14.5 - (poss - 46) * 0.28 + h(tid, "ppda") * 0.8, 7.5, 16)),
        "tilt": r1(clamp(50 + (poss - 50) * 1.4 + (t["xg"] / 38 - 1.25) * 12, 30, 70)),
        "direct": r2(clamp(0.42 - (poss - 50) * 0.012 + h(tid, "d") * 0.03, 0.25, 0.6)),
        "high": r1(clamp(38 + (poss - 46) * 0.9 + h(tid, "hl") * 2, 30, 52)),
        "cross": r1(clamp(17 + h(tid, "cr") * 4 + (3 if tid in ("DJN", "ICN", "SEO") else 0), 10, 26)),
        "setp": r1(clamp(24 + h(tid, "sp") * 6 + (5 if tid in ("GWN", "ICN") else 0), 12, 38)),
        "xga": r1(t["ga"] * (0.92 + h(tid, "xga") * 0.08)),
    }
    team_out.append({**{k: v for k, v in t.items()}, "form": FORM[tid], "avgAge": r1(avg_age),
                     "foreign": len(foreign), "u23Share": r2(u23_share), "squadPv": r1(sq_pv),
                     "xi": xi, "key": [p["id"] for p in key], "prospects": [p["id"] for p in prospects],
                     "budget": (r1(t["pay"] / (0.6 if "기업" in t["owner"] else 0.55)) if t.get("pay") else None),
                     "ptsPer10": (r2(t["pts"] / t["pay"] * 10) if t.get("pay") else None),
                     "style": style, "model": GAME_MODEL[tid][0], "modelText": GAME_MODEL[tid][1],
                     "n": len(roster)})

# ---------------------------------------------------------------- K2·K3·K4
k2 = []
for row in K2_TEAMS:
    tid, ko, en, city, stadium, cap, mgr, rank, p_, w, d, l, gf, ga, pts, note, pay = row
    k2.append(dict(id=tid, ko=ko, short=ko.replace("FC", "").replace("2008", ""), en=en, city=city, stadium=stadium, cap=cap,
                   manager=mgr, rank=rank, p=p_, w=w, d=d, l=l, gf=gf, ga=ga, pts=pts, note=note, pay=pay, league="K2"))
k2_players = []
for line in K2_PLAYERS.strip().splitlines():
    no, role, ko, en, nat, born, tid, g, a, memo = line.split("|")
    age, _ = age_of(born)
    k2_players.append(dict(id=f"{tid}-{en.lower().replace(' ', '-')}", team=tid, league="K2", role=role, roleKo=ROLE_KO[role],
                           group=GROUP[role], ko=ko, en=en, nat=nat, born=born.rstrip("~"), age=r1(age),
                           g=int(g), a=int(a), memo=memo))

def lower(rows, lg):
    return [dict(ko=r[0], en=r[1], rank=r[2], p=r[3], w=r[4], d=r[5], l=r[6], gf=r[7], ga=r[8], pts=r[9], note=r[10], league=lg)
            for r in rows]

out = {
    "built": TODAY.isoformat(),
    "params": {"price": r2(PRICE), "k": r2(K), "disc": DISC, "qRepl": Q_REPL, "replPts": REPL_PTS,
               "calib": r2(CALIB), "leaguePay": LEAGUE_PAY, "mult": MULT, "growth": AGE_GROWTH, "cf": CONTRACT_F,
               "roleW": ROLE_W},
    "metrics": METRICS, "gkMetrics": GK_METRICS,
    "teams": team_out,
    "players": [player_pub(p) for p in players],
    "k2": k2, "k2Players": k2_players,
    "k3": lower(K3_TABLE, "K3"), "k4": lower(K4_TABLE, "K4"),
}
for p in out["players"]:
    p.pop("_ex", None)

dst = os.path.join(os.path.dirname(__file__), "..", "js", "data.js")
with open(dst, "w", encoding="utf-8") as f:
    f.write("// 자동 생성 파일: kleague/tools/build_data.py 로 다시 만든다\n")
    f.write("window.KL = ")
    json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
    f.write(";\n")

print(f"players {len(players)}  price/pt {PRICE:.2f}억  K {K:.2f}  calib {CALIB:.2f}")
top = sorted(players, key=lambda p: -p["pv"])[:15]
for p in top:
    print(f"{p['ko']:<10} {p['team']} {p['age']:>4} q{p['q']} min{p['min']} PV {p['pv']}억  uv{p['pvb']['uv']} ev{p['pvb']['ev']} op{p['pvb']['op']}")
print("oberdan", ober["pv"], "lee ho-jae", next(p for p in players if p['en']=='Lee Ho-jae')['pv'])
for t in team_out:
    print(t["short"], t["squadPv"], t["avgAge"], t["u23Share"], [x["slot"] for x in t["xi"]].__len__())
