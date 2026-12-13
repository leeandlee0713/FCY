# -*- coding: utf-8 -*-
"""원자료(raw_k1.py, raw_lower.py, portal/*.txt)로 kleague/js/data.js를 만든다.

  python3 kleague/tools/build_data.py

K리그 데이터 포털 기록(출전시간·득점·도움·슈팅·패스·경합·수비 이벤트, 선수 np-xG, ADIDAS POINT,
골키퍼 실점·클린시트, 팀 점유율·np-xG, 생년월일·국적)을 기준으로 쓰고,
공개되지 않은 지표(xA, 트래킹, 계약, 선수 연봉)는 아래 모델로 추정한다.
시즌 중 같은 리그 안에서 팀을 옮긴 선수는 두 구단 기록을 합쳐 현 소속 행 하나로 센다.
추정값은 필드별로 est 목록에 이름을 남겨 화면에서 구분 표시한다.
"""
import hashlib, json, math, os, sys
from datetime import date

sys.path.insert(0, os.path.dirname(__file__))
from raw_k1 import TEAMS, PLAYERS
from raw_lower import K2_TEAMS, K2_PLAYERS, K3_TABLE, K4_TABLE, LOWER_NOTE, K2_OFFICIAL, ATT_LEAGUE
import portal
import season
import allstars

TODAY = date(2026, 12, 11)
SEASON_MIN = 38 * 90
SEASON_MIN_LG = {"K1": 38 * 90, "K2": 32 * 90}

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

# 지표 정의: key, 라벨, 단위, 그룹[, 1=낮을수록 좋음(백분위 뒤집음)]
# 공격·패스·수비·세트피스 지표와 xG는 K리그 데이터 포털 기록에서 계산한 실제값이다(xA 제외).
# 피지컬·오프더볼은 공개 트래킹 자료가 없어 모델로 추정한다.
METRICS = [
    ("xg90", "np-xG", "/90", "att"), ("fin", "PK 제외 득점 ÷ np-xG", "배", "att"), ("xa90", "xA", "/90", "att"),
    ("sh90", "슈팅", "/90", "att"), ("sot90", "유효슈팅", "/90", "att"), ("box90", "PA 안 슈팅", "/90", "att"),
    ("out90", "PA 밖 슈팅", "/90", "att"), ("shBlk90", "슈팅 차단당함", "/90", "att", 1), ("off90", "오프사이드", "/90", "att", 1),
    ("drb90", "드리블 성공", "/90", "att"), ("drbP", "드리블 성공률", "%", "att"),
    ("cc90", "키패스", "/90", "att"), ("fld90", "피파울", "/90", "att"),
    ("acp90", "패스 성공", "/90", "pas"), ("pas", "패스 성공률", "%", "pas"), ("prg90", "전방 패스 성공", "/90", "pas"),
    ("prgP", "전방 패스 성공률", "%", "pas"), ("ftp90", "공격지역 패스 성공", "/90", "pas"), ("ftpP", "공격지역 패스 성공률", "%", "pas"),
    ("lb90", "롱패스 성공", "/90", "pas"), ("lbP", "롱패스 성공률", "%", "pas"), ("crs90", "크로스 성공", "/90", "pas"),
    ("crsP", "크로스 성공률", "%", "pas"), ("lat90", "횡패스 성공", "/90", "pas"), ("bwd90", "후방 패스 성공", "/90", "pas"),
    ("bm90", "볼미스", "/90", "pas", 1),
    ("tkl90", "태클 성공", "/90", "def"), ("tklP", "태클 성공률", "%", "def"), ("int90", "인터셉트", "/90", "def"),
    ("cut90", "차단", "/90", "def"), ("clr90", "클리어링", "/90", "def"), ("rec90", "볼 획득", "/90", "def"),
    ("blk90", "블락", "/90", "def"), ("aer", "공중 경합 승률", "%", "def"), ("aer90", "공중 경합 시도", "/90", "def"),
    ("duel", "지상 경합 승률", "%", "def"), ("duel90", "지상 경합 시도", "/90", "def"), ("fls90", "파울", "/90", "def", 1),
    ("fk90", "프리킥", "/90", "sp"), ("ck90", "코너킥", "/90", "sp"), ("ti90", "스로인", "/90", "sp"),
    ("dist", "총 이동거리", "km/90", "phy"), ("hsr", "고속 주행(20km/h+)", "m/90", "phy"), ("spr", "스프린트", "회/90", "phy"),
    ("vmax", "최고 속도", "km/h", "phy"), ("acc", "고강도 가속", "회/90", "phy"),
    ("rib", "뒷공간 침투", "회/90", "off"), ("prs", "압박 시도", "회/90", "off"), ("ctr", "압박 후 탈취", "회/90", "off"),
]
# 골키퍼: 앞 8개가 레이더 축. 실점·클린시트·ADIDAS POINT·롱패스·볼미스는 포털 공식 기록, 선방·실점 방지는 추정
GK_METRICS = [
    ("ga90", "실점", "/90", "gk", 1), ("csp", "클린시트 비율", "%", "gk"), ("apGk", "ADIDAS POINT 골키퍼", "점", "gk"),
    ("gkl", "롱패스 성공률", "%", "gk"), ("acp90", "패스 성공", "/90", "pas"), ("bm90", "볼미스", "/90", "pas", 1),
    ("svp", "선방률", "%", "gk"), ("gp90", "실점 방지(PSxG-실점)", "/90", "gk"),
    ("cs", "클린시트", "경기", "gk"), ("spg", "선방", "/90", "gk"), ("clm", "공중볼 처리", "/90", "gk"),
    ("swp", "스위퍼 액션", "/90", "gk"), ("dist", "총 이동거리", "km/90", "phy"),
]
PORTAL_KEYS = ["sh90", "sot90", "box90", "drb90", "cc90", "fld90", "acp90", "pas", "prg90", "ftp90", "lb90", "crs90",
               "tkl90", "int90", "clr90", "rec90", "blk90", "aer", "duel",
               "bm90", "drbP", "tklP", "aer90", "duel90", "out90", "shBlk90", "off90", "prgP", "ftpP", "lbP", "crsP",
               "lat90", "bwd90", "cut90", "fls90", "fk90", "ck90", "ti90"]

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
LEAGUE_PAY = 1351.9              # 2026 K리그1 11개 구단의 2025 연봉 총액(억, 연맹 공식 공지, 상무 제외)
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

# ---------------------------------------------------------------- K리그 데이터 포털
PORTAL = portal.load()                       # {"K1": {tid: [row]}, "K2": {...}}
for (_lg, _tid), _rows in portal.load_ext().items():   # 차단된 슈팅·오프사이드·세트피스·패스 방향·파울·경고·퇴장
    for _r, _e in zip(PORTAL[_lg][_tid], _rows):
        assert _r["ko"] == _e["ko"] and _r["min"] == _e["min"], (_lg, _tid, _r["ko"])
        _r.update({k: _e[k] for k in portal.EXT_COLS[3:]})
PXG, PAP, PGK = portal.load_xg(), portal.load_ap(), portal.load_gk()

def load_registry(fname="roster.txt"):
    """선수목록: (구단, 이름) → 국적·생년월일·키·몸무게·등번호·포털 선수 번호."""
    reg, by_name = {}, {}
    path = os.path.join(os.path.dirname(__file__), "portal", fname)
    with open(path, encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if not line or line.startswith("#"):
                continue
            tid, no, ko, nat, born, ht, wt, pid = line.split("|")
            r = dict(team=tid, no=no, ko=ko, nat="KOR" if nat == "K" else nat,
                     born=f"{born[:4]}-{born[4:6]}-{born[6:]}", height=int(ht), weight=int(wt), pid=pid)
            reg[(tid, ko)] = r
            by_name.setdefault(ko, []).append(r)
    return reg, by_name

REG, REG_NAME = load_registry()
REG_LEFT = load_registry("roster_left.txt")[0]   # 시즌 중 선수목록에서 빠진 선수(생년월일·신체 정보만 사용)

def reg_of(tid, ko, no=None):
    if (tid, ko) in REG:
        return REG[(tid, ko)]
    c = REG_NAME.get(ko, [])
    if len(c) > 1 and no is not None:
        c = [r for r in c if r["no"] == str(no)]
    return c[0] if len(c) == 1 else None

# 위키백과 명단 이름 → 포털 표기 (같은 구단)
ALIAS = {
    ("SEO", "후안 안토니오 로스"): "로스", ("ULS", "토마스 오우데 코테"): "토마스", ("ULS", "마테우스 마르캉"): "말컹",
    ("ULS", "벤지 미셸"): "벤지", ("JBK", "티아고 오로보"): "티아고", ("JBK", "브루노 모타"): "모따",
    ("JBK", "파울라우스카스"): "기티스", ("GWN", "투치"): "강투지", ("GWN", "세키디카"): "제시", ("GWN", "훌레일"): "아부달라",
    ("POH", "니시야 겐토"): "니시야 켄토", ("DJN", "크리보추크"): "안톤", ("DJN", "빅토르 봅신"): "밥신",
    ("DJN", "루드빅손"): "루빅손", ("DJN", "이시다 마사토시"): "마사", ("DJN", "디오구"): "디오고",
    ("ICN", "운다바레나"): "이케르", ("JEJ", "셀레스틴"): "세레스틴", ("JEJ", "피게이레두"): "토비아스",
    ("JEJ", "마테우스 아이아스"): "아이아스", ("ANY", "브루노 헤르쿨라누"): "엘쿠라노", ("BUC", "티아고지뉴"): "티아깅요",
    ("BUC", "다카하시 가즈키"): "카즈", ("BUC", "비토르 가브리엘"): "가브리엘", ("GWJ", "판 흐룬스벤"): "반 흐룬스벤",
    ("GWJ", "이레데일"): "아이데일", ("GWJ", "홀름베르트"): "프리드욘슨",
    ("SSB", "루이스 미나"): "루이스", ("CBC", "멘데르 가르시아"): "가르시아", ("BIP", "크리스티안"): "크리스찬",
}
# 시즌 기록이 다른 구단에 남은 선수(전역 후 원소속 복귀)
MOVE = {("GIM", "송준석"): "GWN", ("GIM", "오재혁"): "JEJ"}

def infer_role(r):
    m = max(r["min"], 1) / 90
    f = lambda k: r[k] / m
    if r["pos"] == "GK":
        return "GK"
    if r["pos"] == "DF":
        return "FB" if f("cra") >= 1.0 else "CB"
    if r["pos"] == "MF":
        if f("cra") >= 2.5 and f("dra") >= 0.5:
            return "W"
        if f("kp") >= 1.2 or f("sh") >= 1.5:
            return "AM"
        if f("lpa") >= 5.0 or f("tks") + f("int") >= 2.2:
            return "DM"
        return "CM"
    if f("aea") >= 4.0 or (f("pash") >= 1.0 and f("cra") < 1.5):
        return "ST"
    return "W" if f("cra") + f("dra") >= 2.0 else "ST"

def slug(s):
    return s.lower().replace(" ", "-").replace(".", "").replace("'", "")

teams = {t["id"]: dict(t) for t in TEAMS}
for t in teams.values():
    t["league"] = "K1"
    t["ppg"] = t["pts"] / t["p"]
    t["xgP"] = t["p"]
# K리그2 구단 기본 정보: 창단 연도·운영 형태는 구단 공식 소개 기준
K2_INFO = {
    "SSB": (1995, "기업(제일기획)", "#3d7bff"), "SFC": (2003, "시민구단", "#ff5a5f"), "SEL": (2014, "기업(이랜드)", "#31d4f5"),
    "DGU": (2002, "시민구단", "#6fd3ff"), "HWS": (2013, "시민구단", "#ff9f2e"), "BIP": (1983, "기업(HDC)", "#ff5cc8"),
    "CNA": (2020, "시민구단", "#ffd83d"), "GMP": (2013, "시민구단", "#2ee6a6"), "GNM": (2006, "도민구단", "#ff6f3d"),
    "PAJ": (2012, "시민구단", "#b57bff"), "SNM": (1989, "시민구단", "#c8f031"), "CHA": (2008, "시민구단", "#7fb8ff"),
    "CBC": (2002, "시민구단", "#ff8fb3"), "YGN": (2025, "시민구단", "#9be15d"), "ANS": (2017, "시민구단", "#3ddbd9"),
    "JND": (1994, "기업(포스코)", "#ffcf4d"), "GMH": (2008, "시민구단", "#e07bff"),
}
for row in K2_TEAMS:
    tid, ko, en, city, stadium, cap, mgr, rank, p_, w, d, l, gf, ga, pts, note, pay = row
    fd, own, col = K2_INFO[tid]
    teams[tid] = dict(id=tid, ko=ko, short=ko.replace("FC2008", "").replace("FC", "").replace("시티", "").strip() or ko,
                      en=en, city=city, stadium=stadium, cap=cap, manager=mgr, founded=fd, owner=own, color=col,
                      rank=rank, p=p_, w=w, d=d, l=l, gf=gf, ga=ga, pts=pts, note=note, league="K2", ppg=pts / p_,
                      pay=pay, paySrc="official-2025" if pay else "na",
                      payNote="2025 연봉 총액(연맹 공식 공지)" if pay else "공개 자료 없음")
    poss_, xg_, xgp_, xg90_, att_, _ = K2_OFFICIAL[tid]
    teams[tid].update(poss=poss_, xg=xg_, xgP=xgp_, xg90=xg90_, att=att_, attSrc="official")
season.payroll(teams)
for t in teams.values():
    # 좌석 점유율 = 정규 라운드 평균 관중 ÷ 실좌석
    t["occ"] = r1(t["att"] / t["cap"] * 100) if t.get("att") and t.get("cap") else None
teams["SSB"]["short"], teams["SFC"]["short"], teams["SEL"]["short"] = "수원삼성", "수원FC", "서울E"
teams["CHA"]["short"], teams["CBC"]["short"], teams["GMH"]["short"] = "천안", "충북청주", "김해"
for _k, _v in {"BIP": "부산", "PAJ": "파주", "ANS": "안산", "JND": "전남", "CNA": "충남아산"}.items():
    teams[_k]["short"] = _v
NAT_KO = {"BRA": "브라질", "JOR": "요르단", "ESP": "스페인", "POR": "포르투갈", "JPN": "일본", "COL": "콜롬비아",
          "NED": "네덜란드", "POL": "폴란드", "SWE": "스웨덴", "CRO": "크로아티아", "MNE": "몬테네그로", "AUS": "호주",
          "SRB": "세르비아", "KOS": "코소보", "ENG": "영국", "GER": "독일", "ITA": "이탈리아", "USA": "미국", "ISR": "이스라엘",
          "NGA": "나이지리아", "UKR": "우크라이나", "LTU": "리투아니아", "FRA": "프랑스", "ISL": "아이슬란드", "ALB": "알바니아",
          "GHA": "가나", "CIV": "코트디부아르", "UZB": "우즈베키스탄", "SVN": "슬로베니아", "ARG": "아르헨티나"}

def new_player(tid, lg, role, ko, en="", nat="?", born=None, no=""):
    return dict(id=f"{tid}-{slug(en) if en else slug(ko)}", team=tid, league=lg, no=no, role=role, group=GROUP[role],
                roleKo=ROLE_KO[role], ko=ko, en=en, nat=nat, born=born or "", age=None, g=0, a=0, est=[], real={}, _ex={})

players = []
# K리그1: 위키백과 명단을 바탕으로 포털 기록을 붙인다
for tid, block in PLAYERS.items():
    for line in block.strip().splitlines():
        no, role, ko, en, nat, born, st, sb, g, a, extra = (line.split("|") + [""])[:11]
        ex = parse_extra(extra)
        tid2 = MOVE.get((tid, ko), tid)
        p = new_player(tid2, "K1", role, ko, en, nat, born.rstrip("~"), no)
        p["id"] = f"{tid}-{slug(en)}"
        p["g"], p["a"], p["_ex"], p["_born_raw"], p["_st"] = int(g), int(a), ex, born, (st, sb)
        p["pko"] = ALIAS.get((tid, ko), ko)
        for k in ("left", "loan", "own"):
            if k in ex:
                p[k] = ex[k]
        p["yc"] = int(ex["yc"]) if "yc" in ex else None
        p["rc"] = int(ex["rc"]) if "rc" in ex else None
        players.append(p)
K2_RAW = {}
for line in K2_PLAYERS.strip().splitlines():
    no, role, ko, en, nat, born, tid, g, a, memo = line.split("|")
    K2_RAW[(tid, ALIAS.get((tid, ko), ko))] = dict(role=role, en=en, nat=nat, memo=memo)

used = set()
for lg in ("K1", "K2"):
    for tid, rows in PORTAL[lg].items():
        for r in rows:
            p = None
            if lg == "K1":
                p = next((x for x in players if x["team"] == tid and x.get("pko") == r["ko"] and x["id"] not in used), None)
            if p is None:
                kr = K2_RAW.get((tid, r["ko"]), {})
                role = kr.get("role") or infer_role(r)
                if role == "GK" and r["pos"] != "GK" or r["pos"] == "GK" and role != "GK":
                    role = infer_role(r)
                p = new_player(tid, lg, role, r["ko"], kr.get("en", ""), kr.get("nat", "?"))
                p["no"] = str(r["no"])
                if kr.get("memo"):
                    p["memo"] = kr["memo"]
                if any(x["id"] == p["id"] for x in players):
                    p["id"] += f"-{r['no']}"
                players.append(p)
            used.add(p["id"])
            p["ko"] = r["ko"]          # 이름은 포털(연맹) 표기를 따른다
            p["_po"] = r
            p["no"] = str(r["no"])
            p["min"], p["g"], p["a"] = r["min"], r["g"], r["a"]

# ---------------------------------------------------------------- 시즌 중 이적 합산
# 포털 기록은 구단별 행이라 시즌 중 팀을 옮긴 선수가 여러 행으로 나뉜다. 같은 이름의 행 가운데
# 현재 등록 구단(선수목록) 행을 현 소속으로 보고, 등록되지 않은 이전 구단 행을 (이름, 생년월일)이 같은 사람일 때 합친다.
# 동명이인이 있으면 등번호까지 같아야 같은 사람으로 본다. 같은 리그 안의 이동만 기록을 합치고(리그 순위는 리그별),
# 다른 리그로 옮긴 경우는 각 리그 행에 서로를 'other'로 남긴다.
NUM_KEYS = [k for k in portal.COLS[3:]] + portal.EXT_COLS[3:]

def person_of(p):
    """(이름, 생년월일) 또는 None. 등록 구단 행이면 바로, 아니면 이름(동명이인은 등번호)으로 찾는다."""
    ko = p["ko"]
    if (p["team"], ko) in REG:
        return (ko, REG[(p["team"], ko)]["born"]), True
    rg = reg_of(p["team"], ko, p["_po"]["no"])
    return ((ko, rg["born"]) if rg else None), False

by_person = {}
for p in players:
    if "_po" not in p:
        continue
    key, cur = person_of(p)
    if key:
        by_person.setdefault(key, []).append((p, cur))
MERGED = []
for key, grp in by_person.items():
    if len(grp) < 2:
        continue
    for lg in ("K1", "K2"):
        rows = [x for x in grp if x[0]["league"] == lg]
        cur = [p for p, c in rows if c]
        old = [p for p, c in rows if not c]
        if len(rows) < 2 or len(cur) != 1:
            continue
        p = cur[0]
        parts = old + [p]
        tot = {k: sum(x["_po"].get(k, 0) for x in parts) for k in NUM_KEYS}
        p["_po_club"] = dict(p["_po"])
        p["_po"] = {**p["_po"], **tot}
        p["split"] = [{"team": x["team"], "min": x["_po_club"]["min"] if x is p else x["_po"]["min"],
                       "g": (x["_po_club"] if x is p else x["_po"])["g"], "a": (x["_po_club"] if x is p else x["_po"])["a"]}
                      for x in parts]
        p["min"], p["g"], p["a"] = tot["min"], tot["g"], tot["a"]
        for o in old:
            o["left"] = f"현 소속 {teams[p['team']]['ko']} · 시즌 기록은 현 소속 행에 합산"
            o["mergedInto"] = p["id"]
        MERGED.append(p)
    lgs = {x[0]["league"] for x in grp}
    if len(lgs) == 2:
        live = [x[0] for x in grp if not x[0].get("mergedInto")]
        for x in live:
            x["other"] = [{"league": y["league"], "team": y["team"], "id": y["id"], "min": y["min"], "g": y["g"], "a": y["a"]}
                          for y in live if y["league"] != x["league"]]

for p in players:
    rg = reg_of(p["team"], p.get("pko", p["ko"]), p["_po"]["no"] if "_po" in p else None) \
        or REG_LEFT.get((p["team"], p.get("pko", p["ko"])))
    if rg:
        p["born"], p["nat"], p["height"], p["weight"] = rg["born"], rg["nat"], rg["height"], rg["weight"]
        p["_pid"] = rg["pid"]
        p["age"] = r1(age_of(rg["born"])[0])
        _b = date.fromisoformat(rg["born"])
        p["_ay"] = TODAY.year - _b.year - ((TODAY.month, TODAY.day) < (_b.month, _b.day))   # 만 나이
    elif p["league"] == "K1" and p.get("_born_raw"):
        age, ok = age_of(p["_born_raw"])
        p["age"] = r1(age)
        if not ok:
            p["est"].append("age")
    else:
        p["age"] = 26.0
        p["est"].append("age")
    if p["nat"] == "?":
        p["nat"] = "KOR" if len(p["ko"]) == 3 else "?"
    p["nat"] = NAT_KO.get(p["nat"], p["nat"])
    if "_po" in p:
        # 포털 기록: 출전시간·득점·도움 실제값, 선발/교체는 출전시간으로 환산
        p["st"] = int(round(p["min"] / 86))
        p["sb"] = 0
        p["est"].append("apps")          # 출장 수는 아래에서 포털 기대득점·골키퍼 기록의 출장으로 채운다
    else:
        st, sb = p.get("_st", ("~", "~"))
        ex = p["_ex"]
        if st != "~":
            p["st"], p["sb"] = int(st), int(sb)
            mins = ex.get("min", min(SEASON_MIN, p["st"] * 86 + p["sb"] * 24))
            if "min" not in ex:
                p["est"].append("min")
        else:
            mins = ex.get("min", 900 if p.get("left") else 60)
            if "min" not in ex:
                p["est"].append("min")
            p["st"], p["sb"] = int(round(mins / 88)), 1
            p["est"].append("apps")
        p["min"] = int(mins)
    p.setdefault("yc", None)
    p.setdefault("rc", None)

# 포털에 없는 위키백과 명단 선수 중 출전 기록이 사실상 없는 선수는 뺀다(포털은 90분 이상만 옮겼다)
players = [p for p in players if "_po" in p or p.get("left") or "min" not in p["est"] or p["min"] >= 300]

# ---------------------------------------------------------------- 포털 지표(90분당)
def shrink(s, a, mu, k=10):
    return 100 * (s + k * mu / 100) / (a + k) if a + k else mu

def portal_metrics(r):
    m90 = max(r["min"], 1) / 90
    f = lambda k: r[k] / m90
    return {"sh90": f("sh"), "sot90": f("sot"), "box90": f("pash"), "drb90": f("drs"), "cc90": f("kp"),
            "fld90": f("fld"), "acp90": f("ps"), "pas": shrink(r["ps"], r["pa"], 80), "prg90": f("fwd"),
            "ftp90": f("ftp"), "lb90": f("lps"), "crs90": f("crs"), "tkl90": f("tks"), "int90": f("int"),
            "clr90": f("clr"), "rec90": f("rec"), "blk90": f("blk"), "aer": shrink(r["aes"], r["aea"], 48),
            "duel": shrink(r["gds"], r["gda"], 50),
            # 2026-12 추가: 볼미스·성공률(시도가 적은 선수는 리그 평균 쪽으로 당긴다)·시도량·세트피스·규율
            "bm90": f("mis"), "drbP": shrink(r["drs"], r["dra"], RATE_MU["drbP"], 5),
            "tklP": shrink(r["tks"], r["tka"], RATE_MU["tklP"], 5), "aer90": f("aea"), "duel90": f("gda"),
            "out90": (r["sh"] - r["pash"]) / m90, "shBlk90": f("shb"), "off90": f("off"),
            "prgP": shrink(r["fwd"], r["fwdA"], RATE_MU["prgP"]), "ftpP": shrink(r["ftp"], r["ftpA"], RATE_MU["ftpP"]),
            "lbP": shrink(r["lps"], r["lpa"], RATE_MU["lbP"]), "crsP": shrink(r["crs"], r["cra"], RATE_MU["crsP"], 5),
            "lat90": f("lat"), "bwd90": f("bwd"), "cut90": f("cut"), "fls90": f("fls"), "fk90": f("fk"), "ck90": f("ck"),
            "ti90": f("ti"),
            "_shotxg": (0.11 * r["pash"] + 0.035 * (r["sh"] - r["pash"])) / m90}

# 성공률 축소 기준: 두 리그 전체 성공 ÷ 시도
_all = [r for lg in PORTAL.values() for rows in lg.values() for r in rows]
RATE_MU = {k: 100 * sum(r[a] for r in _all) / max(1, sum(r[b] for r in _all))
           for k, a, b in (("drbP", "drs", "dra"), ("tklP", "tks", "tka"), ("prgP", "fwd", "fwdA"), ("ftpP", "ftp", "ftpA"),
                           ("lbP", "lps", "lpa"), ("crsP", "crs", "cra"))}

for p in players:
    if "_po" in p:
        p["_pm"] = portal_metrics(p["_po"])

# 슈팅 위치 기반 xG(포털 xG가 없는 선수용)를 포털 K리그1 팀 np-xG 총합에 맞춰 보정
k1_shot = sum(p["_pm"]["_shotxg"] * p["min"] / 90 for p in players if p["league"] == "K1" and "_pm" in p)
XG_SCALE = sum(t["xg"] for t in TEAMS) / k1_shot

# 역할별 분포(포털 실제값, 600분 이상)로 BASE 갱신 → 포털 기록이 없는 선수의 추정 기준
for k in PORTAL_KEYS:
    for role in ("CB", "FB", "DM", "CM", "AM", "W", "ST"):
        v = [p["_pm"][k] for p in players if "_pm" in p and p["role"] == role and p["min"] >= 600]
        if len(v) >= 5:
            mu = sum(v) / len(v)
            sd = (sum((x - mu) ** 2 for x in v) / len(v)) ** .5 or 1
            ld = BASE.get(k, {}).get(role, (0, 0, .4))[2]
            BASE.setdefault(k, {})[role] = (mu, sd, ld)

# 역할별 핵심 지표: 포털 기록으로 본 경기력(평점 보정에 사용)
PERF = {"ST": ["box90", "sot90", "sh90", "aer", "fld90"], "W": ["drb90", "cc90", "crs90", "ftp90", "sh90"],
        "AM": ["cc90", "ftp90", "drb90", "sh90", "acp90"], "CM": ["acp90", "prg90", "cc90", "rec90", "pas"],
        "DM": ["rec90", "int90", "tkl90", "prg90", "pas"], "FB": ["crs90", "rec90", "tkl90", "prg90", "duel"],
        "CB": ["clr90", "int90", "aer", "acp90", "duel"]}
def perf_z(p):
    if "_pm" not in p or p["role"] == "GK":
        return 0.0
    zs = []
    for k in PERF[p["role"]]:
        mu, sd, _ = BASE[k][p["role"]]
        zs.append(clamp((p["_pm"][k] - mu) / sd, -2.5, 2.5))
    return sum(zs) / len(zs) * min(1.0, p["min"] / 1200)

# ---------------------------------------------------------------- 포털 공식 기록 붙이기: np-xG, ADIDAS POINT, 골키퍼
def same_name_n(p):
    return sum(1 for x in players if x["league"] == p["league"] and x["ko"] == p["ko"] and not x.get("mergedInto"))

def pick(lst, p, no_key=None):
    """같은 리그 목록에서 선수 행 찾기. 동명이인이 있으면 현 소속(포털 화면 구단)까지 같아야 한다."""
    c = [r for r in lst if r["ko"] == p["ko"]]
    if not c:
        return None
    if same_name_n(p) > 1 or len(c) > 1:
        c = [r for r in c if r["team"] == p["team"]]
        if len(c) > 1 and no_key:
            c = [r for r in c if r[no_key] == p["_po"]["no"]] or c
    return c[0] if len(c) == 1 else None

for p in players:
    if p.get("mergedInto") or "_po" not in p:
        continue
    lg = p["league"]
    x = pick(PXG[lg], p)
    if x:
        p["apps"] = x["apps"]
        p["real"].update(xg=x["xg"], npg=x["npg"], xgMinutes=x["min"])
        p["_xg90"] = x["xg90"]
        p["_fin"] = x["npg"] / x["xg"] if x["xg"] >= 1 else None
    ap = pick(PAP[lg], p, "no")
    if ap:
        for k in ("ap", "apAtt", "apPas", "apDef", "apGk"):
            p[k] = ap[k]
    if p["role"] == "GK":
        teams_ = [s_["team"] for s_ in p.get("split", [])] or [p["team"]]
        rows = [r for r in PGK[lg] if r["ko"] == p["ko"] and r["team"] in teams_]
        if rows:
            ga, cs, apps = sum(r["ga"] for r in rows), sum(r["cs"] for r in rows), sum(r["apps"] for r in rows)
            p["real"].update(ga=ga, cs=cs)
            p["apps"] = apps
            p["_gk"] = dict(ga90=ga / max(p["min"], 1) * 90, cs=cs, csp=100 * cs / apps if apps else None)
    if "apps" in p and "apps" in p["est"]:
        p["est"].remove("apps")

# 리그·포지션 그룹(GK/DF/MF/FW)별 ADIDAS POINT 90분당 분포(600분 이상): 평점 모델 입력.
# 포인트가 공격 이벤트에 많이 쌓이므로 같은 그룹 안에서만 비교한다.
AP_DIST = {}
for lg in ("K1", "K2"):
    for gr in ("GK", "DF", "MF", "FW"):
        v = [x["ap"] / x["min"] * 90 for x in players if x["league"] == lg and x["group"] == gr
             and x.get("ap") is not None and x["min"] >= 600 and not x.get("mergedInto")]
        mu = sum(v) / len(v)
        AP_DIST[(lg, gr)] = (mu, (sum((y - mu) ** 2 for y in v) / len(v)) ** .5 or 1)
GA_MU = {lg: sum(x["_gk"]["ga90"] * x["min"] for x in players if x["league"] == lg and "_gk" in x) /
             sum(x["min"] for x in players if x["league"] == lg and "_gk" in x) for lg in ("K1", "K2")}

# ---------------------------------------------------------------- 평점(Q)
# 출전 비중·공격 생산·팀 성적·포털 경기력에 K리그 공식 ADIDAS POINT(90분당, 리그 안 표준점수)를 더한 모델 평점.
# 골키퍼는 실점(90분당, 리그 평균 대비)을 쓴다. 외부 평점은 쓰지 않는다.
def model_q(p, t):
    share = p["min"] / SEASON_MIN_LG[p["league"]]
    q = 6.62 + (t["ppg"] - 1.37) * 0.32 + share * 0.28
    per90 = (p["g"] + p["a"]) / max(p["min"], 300) * 90
    exp = {"GK": 0, "CB": .05, "FB": .12, "DM": .1, "CM": .18, "AM": .35, "W": .38, "ST": .5}[p["role"]]
    w = min(1.0, p["min"] / 1200)
    if p["role"] != "GK":
        q += clamp((per90 - exp) * 1.1, -.25, .45)
        q += clamp(perf_z(p) * 0.14, -.18, .22)
    elif "_gk" in p:
        q += clamp((GA_MU[p["league"]] - p["_gk"]["ga90"]) * 0.35, -.25, .25) * w
    if p.get("ap") is not None:
        mu, sd = AP_DIST[(p["league"], p["group"])]
        q += clamp((p["ap"] / max(p["min"], 1) * 90 - mu) / sd * 0.12, -.15, .22) * w
    return q + h(p["ko"] + p["team"], "q") * 0.03

for p in players:
    p["q"] = r2(clamp(model_q(p, teams[p["team"]]), 6.25, 7.6))
    p["est"].append("rt")

# ---------------------------------------------------------------- 세부 지표
for p in players:
    z = (p["q"] - 6.85) / 0.25
    seed = p["ko"] + p["team"]
    m, real = {}, set()
    mins = max(p["min"], 300)
    if p["role"] == "GK":
        for k, (mu, sd, ld) in GK_BASE.items():
            m[k] = mu + sd * (ld * z + 0.6 * h(seed, k))
        if "_po" in p:
            r = p["_po"]
            m["acp90"] = r["ps"] / max(r["min"], 1) * 90
            m["bm90"] = r["mis"] / max(r["min"], 1) * 90
            real |= {"acp90", "bm90"}
            if r["lpa"]:
                m["gkl"] = 100 * r["lps"] / r["lpa"]      # 포털 공식 롱패스 성공률
                real.add("gkl")
        if "_gk" in p:
            for k, v in p["_gk"].items():
                if v is not None:
                    m[k] = v
                    real.add(k)
        if p.get("apGk") is not None:
            m["apGk"] = p["apGk"]
            real.add("apGk")
    else:
        for k, roles in BASE.items():
            if p["role"] not in roles:
                continue
            mu, sd, ld = roles[p["role"]]
            m[k] = mu + sd * (ld * z + 0.6 * h(seed, k))
        if "_pm" in p:
            for k in PORTAL_KEYS:
                m[k] = p["_pm"][k]
                real.add(k)
            shot_xg = p["_pm"]["_shotxg"] * XG_SCALE
            m["xg90"] = 0.7 * shot_xg + 0.3 * (p["g"] * 0.88 / mins * 90)
            m["xa90"] = 0.6 * (p["_pm"]["cc90"] * 0.1) + 0.4 * (p["a"] * 0.85 / mins * 90)
        else:
            m["xg90"] = 0.55 * m["xg90"] + 0.45 * (p["g"] * 0.88 / mins * 90)
            m["xa90"] = 0.55 * m["xa90"] + 0.45 * (p["a"] * 0.85 / mins * 90)
        if "_xg90" in p:                                    # 포털 공식 np-xG
            m["xg90"] = p["_xg90"]; real.add("xg90")
            if p["_fin"] is not None:
                m["fin"] = p["_fin"]; real.add("fin")
        m["rib"] = max(m["rib"], m["xg90"] * 8 if p["role"] in ("ST", "W", "AM") else m["rib"])
        age_adj = clamp((p["age"] - 27) / 6, -1, 1.5)
        m["vmax"] -= age_adj * 0.6
        m["spr"] -= age_adj * 1.5
        m["hsr"] -= age_adj * 50
    for k in m:
        if k in ("gp90", "fin", "apGk"):
            continue
        lo = 0 if k not in ("pas", "aer", "duel", "svp", "gkl") or k in real else 20
        m[k] = max(lo, m[k])
    p["m"] = {k: (r2(v) if abs(v) < 10 else r1(v)) for k, v in m.items() if not k.startswith("_")}
    p["mReal"] = sorted(real)
    if "_po" in p:
        p["yc"], p["rc"] = p["_po"]["yc"], p["_po"]["rc"]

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
        base = max(0.05, p["q"] - 6.2) ** 1.6 * (p["min"] / SEASON_MIN_LG[p["league"]] + 0.25) * (1.7 if p["nat"] != "KOR" else 1.0)
        base *= 1 + clamp((p["age"] - 22) / 20, -0.3, 0.5)
        w.append(base)
    tot = sum(w)
    for p, x in zip(roster, w):
        p["wage"] = r1(t["pay"] * 0.82 * x / tot)   # 명단에 없는 선수 몫 18%
        p["est"].append("wage")
for p in players:
    p.setdefault("wage", None)

# ---------------------------------------------------------------- PV
# 리그별 승점 시장가: 리그 연봉 총액 ÷ 대체 수준을 넘긴 승점 합
LEAGUE_PAY_K2 = 55.0 * 17   # K리그2 연봉 총액 추정(억): 2025 공개 구단(수원삼성 95.7·인천 107.6·수원FC 71.7·
                            # 충남아산 66.6·부천 37.5)이 상위권 위주라 구단 평균을 55억으로 낮춰 잡았다
REPL = {"K1": REPL_PTS, "K2": REPL_PTS * 32 / 38}
LG_T = {lg: [t for t in teams.values() if t["league"] == lg] for lg in ("K1", "K2")}
pts_sum = sum(t["pts"] for t in LG_T["K1"] if t["id"] != "GIM")
PRICE = LEAGUE_PAY / (pts_sum - REPL_PTS * 11)            # K리그1 승점 1점의 시장가(억)
PRICE_LG = {"K1": PRICE, "K2": LEAGUE_PAY_K2 / (sum(t["pts"] for t in LG_T["K2"]) - REPL["K2"] * len(LG_T["K2"]))}

def raw_par(p):
    share = p["min"] / SEASON_MIN_LG[p["league"]]
    return max(0.0, p["q"] - Q_REPL) * share * ROLE_W[p["role"]]

K_LG = {}
for lg in ("K1", "K2"):
    tr = sum(raw_par(p) for p in players if p["league"] == lg and not p.get("left"))
    above = sum(t["pts"] for t in LG_T[lg]) - REPL[lg] * len(LG_T[lg])
    K_LG[lg] = above * 0.85 / tr                          # 명단 선수가 승점 85%를 만든다고 가정
K = K_LG["K1"]

def pv_of(p, calib=1.0):
    gk = p["role"] == "GK"
    lg = p["league"]
    par = raw_par(p) * K_LG[lg]
    annual = par * PRICE_LG[lg]
    years = max(0, p["contract"] - 2026)
    horizon = max(1, years)
    uv, par_t, age = 0.0, par, p["age"]
    for t in range(1, horizon + 1):
        age += 1
        par_t *= 1 + growth(age, gk)
        uv += par_t * PRICE_LG[lg] / (1 + DISC) ** t
    cf = CONTRACT_F.get(years, 1.0)
    export = 1.15 if (p["nat"] == "KOR" and p["age"] <= 24 and p["q"] >= 6.9) else 1.0
    ga_prem = 1.0 if gk else 1 + min(0.4, 0.02 * (p["g"] + p["a"]))   # 공격 포인트 가시성 프리미엄
    ev = annual * mult(p["age"], gk) * calib * cf * export * ga_prem
    op = 0.0
    # 성장 옵션은 만 22세 이하(유망주 기준과 같음, 2026-12-13 사용자 지정). 생년월일이 없으면 소수 나이로 판단한다.
    if p.get("_ay", int(p["age"])) <= 22:
        sigma = min(1.0, p["min"] / SEASON_MIN_LG[lg] + 0.3)
        op = ev * 0.07 * (24 - p["age"]) * sigma
    pv = max(0.3, 0.5 * uv + 0.5 * ev + op)
    return dict(pv=pv, par=par, annual=annual, uv=uv, ev=ev, op=op, cf=cf, export=export, gaPrem=ga_prem,
                mult=mult(p["age"], gk) * calib, years=years)

# 오베르단(전북→오카야마, 2026년 8월, 21억원) 실거래가로 시장 배수 보정
ober = next(p for p in players if p["en"] == "Oberdan")
ober_c = dict(ober); ober_c["contract"] = 2027; ober_c["min"] = int(ober["min"] * 38 / 24)  # 시즌 전체 환산
base = pv_of(ober_c)
CALIB_RAW = (21 - 0.5 * base["uv"] - base["op"]) / (0.5 * base["ev"])
CALIB = clamp(CALIB_RAW, 0.5, 2.5)

for p in players:
    r = pv_of(p, CALIB)
    unc = 0.15 + 0.05 * sum(1 for k in ("rt", "min", "age", "apps") if k in p["est"])
    p["pvAtFloor"] = (r["uv"] + r["ev"]) / 2 + r["op"] < .3
    p["pv"] = r1(r["pv"])
    p["pvLo"] = r1(r["pv"] * (1 - unc))
    p["pvHi"] = r1(r["pv"] * (1 + unc))
    p["pvb"] = {k: (r2(v) if isinstance(v, float) else v) for k, v in r.items()}
    p["pvb"]["unc"] = r2(unc)

season.attach(players, TODAY, REG)

# ---------------------------------------------------------------- 팀 집계
GAME_MODEL = {
 "SEO": ("점유 기반 측면 과부하", "점유율 55.8%와 시즌 np-xG 58.92를 기록했다. 바베츠·로스가 후방 빌드업을 잡고 정승원이 하프스페이스에서 공격을 연결하며, 클리말라가 박스 안에서 마무리한다. 김진수·문선민의 왼쪽 크로스 루트가 빅찬스의 주 공급원이다."),
 "DJN": ("측면 크로스와 다수 스트라이커", "이명재의 왼발(10도움, 크로스 성공 90분당 2.4회)을 축으로 크로스 비중이 높다. 주민규·디오구·정재희 세 명이 8골 이상을 기록해 득점이 한 명에게 쏠리지 않는다. 실점(47)은 상위권 중 가장 많아 수비 전환 속도가 과제."),
 "ULS": ("이동경 중심의 전환 공격", "점유율은 47.5%로 중위권이지만 np-xG는 2위(56.3). 이동경이 키패스 96회로 리그 2위이고, 야고가 90분당 np-xG 0.79로 박스 안 결정력을 책임진다. 실점 56으로 상위 스플릿 중 수비 지표가 가장 약하다."),
 "GWN": ("중앙 블록과 김대원의 세트플레이", "16무로 김천(20무) 다음으로 무승부가 많았다. 수비는 실점 39로 2위권이고, 김대원이 11골 11도움에 키패스 101회(리그 최다)로 공격 대부분을 맡는다. 아부달라가 912분에 8골(90분당 np-xG 0.95)을 넣는 조커 패턴이 뚜렷하다."),
 "JBK": ("높은 점유율과 송범근의 선방", "점유율 54.3%, 실점 39로 리그 2위 수비. 송범근이 클린시트 14경기, 90분당 실점 0.87로 뒤를 받친다. 시즌 49득점, PK 제외 기대득점 54.1을 기록했다."),
 "ICN": ("무고사 타깃 축구", "승격 첫 시즌에 6위. 무고사가 팀 득점의 1/3을 책임지고(16골), 이주용·이청용의 크로스가 주 공급로다. 점유율 52.9%로 볼을 잡는 축구를 하지만 np-xG(41.8)는 8위."),
 "JEJ": ("낮은 블록과 역습", "점유율 46.8%로 볼을 내주고 실점 40으로 버틴다. 네게바가 득점·찬스 메이킹을 함께 맡는 구조라 의존도가 높다. 세레스틴·토비아스의 외국인 센터백 조합이 수비의 축."),
 "ANY": ("마테우스 중심의 공격 전개", "마테우스가 14골 7도움으로 공격 포인트의 절반 가까이를 만든다. 점유율 45.8%의 직선적인 공격과 수비 블록 중심. 실점 51로 하위 스플릿 중 수비가 약하다."),
 "POH": ("기성용 레지스타와 측면 전환", "기성용이 후방에서 롱패스(90분당 성공 4.5회)로 경기를 연다. 시즌 중 이호재가 독일로 떠난 뒤 득점력이 떨어져 37골로 리그 최소 득점권. 황서웅·김호진 등 2005년생 미드필더 기용이 늘었다."),
 "GIM": ("높은 점유의 순환 스쿼드", "병역 복무 선수로 구성돼 시즌 중 전역·입대로 명단이 바뀐다. 점유율 55.8%로 2위지만 20무로 결정력이 부족했다. 연고 협약 종료로 순위와 무관하게 강등."),
 "BUC": ("스리백 저점유 역습", "점유율 39.9%로 리그 최저. 스리백에서 바로 갈레고에게 연결하는 단순한 공격으로 승격 첫 시즌을 치렀다. 실점 60으로 하위권."),
 "GWJ": ("짧은 빌드업과 76실점", "민상기·안영규의 정확한 패스(90분당 성공 54회 안팎)로 후방부터 짧게 푼다. 그러나 실점 76으로 리그 최다이고, 주전 김경민의 90분당 실점 1.75(1,500분 이상 골키퍼 중 최다)가 결정적이었다. 이레데일이 12골로 고군분투."),
}

def player_pub(p):
    return {k: v for k, v in p.items() if not k.startswith("_") and k != "pko"}

# 유망주 기준: 22세 이하(2026-12-13 사용자 지정). 부문은 22세 이하 · 20세 이하 · 데뷔 시즌(2026년에 K리그 첫 출전).
PROSPECT_AGE, YOUNG_AGE = 22, 20
def _prior():
    out = {}
    with open(os.path.join(os.path.dirname(__file__), "portal", "prior_apps_2018_2025.txt"), encoding="utf-8") as f:
        for line in f:
            if line.strip() and not line.startswith("#"):
                ko, ys = line.rstrip("\n").split("|")
                out[ko] = [2000 + int(y) for y in ys.split(".") if y]
    return out
PRIOR = _prior()
def _careers():
    """포털 선수별 통산 기록: 선수 번호 → 2026 이전 K리그1·2 출장이 있는 시즌 목록."""
    out = {}
    with open(os.path.join(os.path.dirname(__file__), "portal", "careers_u22.txt"), encoding="utf-8") as f:
        for line in f:
            if line.strip() and not line.startswith("#"):
                pid, ko, born, rows = line.rstrip("\n").split("|")
                yrs = set()
                for r in filter(None, rows.split(";")):
                    y, _team, k1, k2 = r.split(":")
                    if int(y) < 2026 and (k1 != "-" or k2 != "-"):
                        yrs.add(int(y))
                out[pid] = dict(ko=ko, born=born, prior=sorted(yrs))
    return out
CAREER = _careers()
for p in players:
    if p.get("ageYears") is None or p["ageYears"] > PROSPECT_AGE:
        continue
    c = CAREER.get(p.get("_pid"))
    if c:
        # 포털 선수 번호로 연 본인 통산 기록이므로 같은 이름의 다른 선수와 섞이지 않는다.
        assert c["ko"] == p.get("pko", p["ko"]) and c["born"] == p["born"], (p["id"], c)
        p["debut"] = not c["prior"]
        continue
    # 현재 선수목록에 없는 선수(시즌 중 떠남)는 선수 번호가 없어 이름으로 대조한다.
    by = int(p["born"][:4])
    yrs = [y for y in PRIOR.get(p["ko"], []) if y - by >= 16]
    namesake = any(q["ko"] == p["ko"] and q.get("born") != p.get("born") for q in players)
    p["debut"] = True if not yrs else None if namesake else False

# 포털 기록 팀 합계(90분 이상 출전 선수 합)
def team_sum(tid, lg):
    rows = PORTAL[lg].get(tid, [])
    return {k: sum(r[k] for r in rows) for k in portal.COLS[3:]}

TS = {tid: team_sum(tid, t["league"]) for tid, t in teams.items()}
# 팀 기록 한눈에: 구단별 포털 누계 → 점유율·점유율 보정 수비 행동 두 축 유형(tools/team_profile.py)
from team_profile import from_build
for team_id, profile in from_build(teams, TS, PORTAL).items():
    teams[team_id]["teamProfile"] = profile
for tid, t in teams.items():
    s_ = TS[tid]
    t["_shotxg"] = (0.11 * s_["pash"] + 0.035 * (s_["sh"] - s_["pash"])) * XG_SCALE
    t["_pass"] = s_["pa"] / t["xgP"]

# 점유율·np-xG: K리그1·2 모두 K리그 데이터 포털 공식 팀 기록(raw_k1.py, raw_lower.K2_OFFICIAL)을 쓴다.
# xg는 플레이오프를 포함한 xgP경기 합계라 팀 간 비교는 xg90(90분당)으로 한다.

def josa(word, a, b):
    """받침 있으면 a, 없으면 b (과/와, 이/가, 은/는)."""
    c = word[-1]
    has = 0xAC00 <= ord(c) <= 0xD7A3 and (ord(c) - 0xAC00) % 28 != 0
    return word + (a if has else b)

for tid, t in teams.items():
    s_ = TS[tid]; g = t["xgP"]
    t["_sty"] = {"pass": s_["pa"] / g, "poss": t["poss"], "direct": s_["lpa"] / max(s_["pa"], 1),
                 "cross": s_["cra"] / g, "tilt": s_["ftp"] / max(s_["ps"], 1), "press": (s_["rec"] + s_["tks"] + s_["int"]) / g,
                 "shots": s_["sh"] / g, "box": s_["pash"] / max(s_["sh"], 1)}

# ---------------------------------------------------------------- 게임모델 지표 (2026-12 개편)
# 근거: Fernandez-Navarro 외(2016) 공격·수비 스타일 요인분석(패스·점유·볼 회수 지표를 비율로 정규화),
# Opta 플레이 스타일(직선성·빌드업·하이 턴오버), StatsBomb 팀 스타일 모델(상대 점유로 수비 지표 보정, 공·수 균등 가중).
# 모든 지표는 K리그 데이터 포털 선수 기록 합계에서 같은 방식으로 계산해 K리그1·2 전 구단에 똑같이 적용한다.
# 팀 전력(득점·실점·승점)과 스쿼드 지표는 '어떻게 경기하는가'가 아니므로 넣지 않는다.
GM_DEF = [  # 키, 국면, 설명
    ("pass", "build", "경기당 패스 시도"), ("acc", "build", "패스 성공률"),
    ("gklong", "build", "골키퍼 롱패스 비중"), ("back", "build", "후방(GK·CB) 패스 비중"),
    ("long", "prog", "롱패스 비중"), ("fwd", "prog", "전방 패스 비중"), ("tilt", "prog", "공격지역 패스 비중"),
    ("shotpass", "prog", "패스 100회당 슈팅"), ("aerial", "prog", "공중 경합 비중"),
    ("crossdep", "route", "공격지역 패스 대비 크로스"), ("wide", "route", "측면(풀백·윙어) 키패스 비중"),
    ("drib", "route", "패스 100회당 드리블"), ("box", "route", "박스 안 슈팅 비중"),
    ("intens", "def", "수비 행동(점유율 보정)"), ("deep", "def", "걷어내기·블록 비중"), ("height", "def", "비수비수 수비 행동 지수"),
]
import lineups

def gm_line(p):
    """지표용 포지션 줄: 경기센터 선발 자리(최다)를 쓰고, 선발 기록이 없는 선수만 명단 역할을 쓴다.
    명단 역할은 K리그2에서 크로스·패스 기록으로 추정한 값이라 센터백·측면 구분이 실제 기용과 어긋났다
    (예: 서울E 센터백 출전 합계가 경기당 1.3명분). 2026-12-13 검토에서 교체."""
    return lineups.LINE.get(p["id"]) or {"CB": "CB", "FB": "FB", "W": "W", "ST": "ST", "GK": "GK"}.get(p["role"], "M")

def gm_of(tid):
    t = teams[tid]; g = t["xgP"]
    R = [season.club_row(p) for p in players if p["team"] == tid and "_po" in p]
    S = lambda k, roles=None: sum(p["_po"][k] for p in R if roles is None or gm_line(p) in roles)
    pa, ps = S("pa"), S("ps")
    act = lambda p: p["_po"]["tka"] + p["_po"]["int"] + p["_po"]["cut"]
    da = sum(act(p) for p in R)
    out = [p for p in R if gm_line(p) != "GK"]
    m_out = sum(p["min"] for p in out)
    nd = [p for p in out if gm_line(p) not in ("CB", "FB")]
    forms, back3, two = lineups.usage(tid)
    t["forms"] = forms
    # 비수비수 수비 행동 지수(위치가 아니다): 수비수 아닌 선수의 분당 수비 행동 ÷ 필드 선수 전체의 분당 수비 행동 × 100 (포메이션 영향 제거)
    height = (sum(act(p) for p in nd) / max(sum(p["min"] for p in nd), 1)) / (sum(act(p) for p in out) / m_out) * 100
    return {
        "pass": r1(pa / g), "acc": r1(ps / pa * 100),
        "gklong": r1(S("lpa", {"GK"}) / max(S("pa", {"GK"}), 1) * 100), "back": r1(S("pa", {"GK", "CB"}) / pa * 100),
        "long": r1(S("lpa") / pa * 100), "fwd": r1(S("fwd") / ps * 100), "tilt": r1(S("ftp") / ps * 100),
        "shotpass": r2(S("sh") / pa * 100), "aerial": r1(S("aea") / max(S("aea") + S("gda"), 1) * 100),
        "crossdep": r1(S("cra") / max(S("ftp"), 1) * 100), "wide": r1(S("kp", {"FB", "W"}) / max(S("kp"), 1) * 100),
        "drib": r2(S("dra") / pa * 100), "box": r1(S("pash") / max(S("sh"), 1) * 100),
        # 점유율 보정 수비 행동: team_profile.actions50 하나만 쓴다(계산식이 두 곳에 생기지 않게)
        "intens": r1(t["teamProfile"]["actions50"]),
        "deep": r1((S("clr") + S("blk")) / max(S("clr") + S("blk") + da, 1) * 100), "height": r1(height),
    }

for t in teams.values():
    t["_gm"] = gm_of(t["id"])
for lg, lst in LG_T.items():
    for k, _, _ in GM_DEF:
        v = [x["_gm"][k] for x in lst]
        mu = sum(v) / len(v); sd = (sum((a - mu) ** 2 for a in v) / len(v)) ** .5 or 1
        for x in lst:
            x.setdefault("_gz", {})[k] = clamp((x["_gm"][k] - mu) / sd, -2.5, 2.5)

def gm_profile(t):
    """국면별 z점수로 게임모델을 문장 단위 태그로 정리한다. 기준: 리그 평균에서 ±0.5 표준편차."""
    z = t["_gz"]
    avg = lambda *ks: sum((-z[k[1:]] if k[0] == "-" else z[k]) for k in ks) / len(ks)
    tags = []
    b = avg("pass", "acc", "-gklong")
    tags.append(("build", "짧은 패스 빌드업" if b > .5 else "롱킥 위주 빌드업" if b < -.5 else "혼합형 빌드업",
                 "골키퍼부터 짧게 연결" if z["gklong"] < -.5 else "골키퍼가 길게 차는 편" if z["gklong"] > .5 else "골키퍼 배급은 리그 평균"))
    pr = avg("long", "fwd", "tilt", "shotpass")
    tags.append(("prog", "빠른 직선 전진" if pr > .5 else "점진적 순환 전진" if pr < -.5 else "균형 잡힌 전진",
                 "공중 경합이 많음" if z["aerial"] > .5 else "지상 경합 위주" if z["aerial"] < -.5 else ""))
    routes = sorted([(z["crossdep"], "크로스 루트"), (z["wide"], "측면 창출"), (-z["wide"], "중앙 창출"),
                     (z["drib"], "드리블 돌파"), (z["box"], "박스 안 마무리"), (-z["box"], "중거리 슈팅")], reverse=True)
    rt = [n for v, n in routes if v > .5][:2]
    tags.append(("route", " · ".join(rt) if rt else "특정 루트에 치우치지 않음", ""))
    d = avg("intens", "-deep")
    # 기록 이름 그대로 쓴다. 압박 높이·수비 라인 같은 위치 표현으로 바꾸지 않는다(위치 데이터 없음).
    tags.append(("def", "수비 행동 많음" if d > .5 else "걷어내기·블록 많음" if d < -.5 else "수비 행동 평균권",
                 "비수비수 수비 행동 많음" if z["height"] > .5 else "비수비수 수비 행동 적음" if z["height"] < -.5 else ""))
    back3 = t["form"][0] in "35"
    tags.append(("shape", f"{t['form']} · {'스리백' if back3 else '포백'}",
                 " · ".join(f"{f} {n}회" for f, n in t["forms"][:4])))
    return [{"m": m, "v": v, "s": s} for m, v, s in tags]

GM_NAME = {"짧은 패스 빌드업": "점유", "롱킥 위주 빌드업": "롱볼", "빠른 직선 전진": "직선 전개", "점진적 순환 전진": "순환 점유",
           "크로스 루트": "크로스", "측면 창출": "측면 공략", "중앙 창출": "중앙 공략", "드리블 돌파": "드리블 돌파",
           "박스 안 마무리": "박스 침투", "중거리 슈팅": "중거리", "수비 행동 많음": "많은 수비 행동", "걷어내기·블록 많음": "걷어내기 위주"}

def auto_model(t, lgteams):
    """K리그2: 게임모델 태그에서 두드러진 성향 두 개로 이름을 짓고, 같은 지표로 설명을 만든다."""
    tags = {x["m"]: x for x in gm_profile(t)}
    z = t["_gz"]
    cand = []
    for m in ("build", "prog", "def"):
        if tags[m]["v"] in GM_NAME:
            k = {"build": ("pass", "acc", "-gklong"), "prog": ("long", "fwd", "tilt", "shotpass"), "def": ("intens", "-deep")}[m]
            cand.append((abs(sum((-z[q[1:]] if q[0] == "-" else z[q]) for q in k) / len(k)), GM_NAME[tags[m]["v"]]))
    for part in tags["route"]["v"].split(" · "):
        if part in GM_NAME:
            key = {"크로스 루트": "crossdep", "측면 창출": "wide", "중앙 창출": "wide", "드리블 돌파": "drib", "박스 안 마무리": "box", "중거리 슈팅": "box"}[part]
            cand.append((abs(z[key]), GM_NAME[part]))
    cand.sort(reverse=True)
    names = [n for _, n in cand][:2]
    name = (f"{josa(names[0], '과', '와')} {names[1]}" if len(names) == 2 else f"{names[0]} 중심" if names else "균형형")
    gm = t["_gm"]
    text = (f"{t['form']}. 경기당 패스 {gm['pass']:.0f}회(성공률 {gm['acc']:.0f}%), 롱패스 비중 {gm['long']:.0f}%, "
            f"골키퍼 롱패스 비중 {gm['gklong']:.0f}%로 {tags['build']['v']}에 가깝다. "
            f"전진 방식은 {tags['prog']['v']}(전방 패스 {gm['fwd']:.0f}%, 공격지역 패스 {gm['tilt']:.0f}%), "
            f"공격 루트는 {tags['route']['v']}(크로스 {gm['crossdep']:.0f}%, 측면 키패스 {gm['wide']:.0f}%). "
            f"수비는 {tags['def']['v']}(점유율 보정 수비 행동 {gm['intens']:.0f}회). "
            f"{t['rank']}위로 {t['gf']}득점 {t['ga']}실점.")
    return name, text

import lineups

team_out = []
for tid, t in teams.items():
    lg = t["league"]
    roster = [season.club_row(p) for p in players if p["team"] == tid and not p.get("left")
              and (not p.get("other") or p.get("currentId") == p["id"])]
    known = [p for p in players if p["team"] == tid and "ageYears" in p and "min" not in p["est"]]
    mins = sum(p["clubMin"] for p in known)
    avg_age = sum(p["ageYears"] * p["clubMin"] for p in known) / mins
    foreign = [p for p in roster if p["nat"] not in ("KOR", "?")]
    u22_share = sum(p["clubMin"] for p in known if p["ageYears"] <= PROSPECT_AGE) / mins
    t["ageSample"] = len(known)
    rated = [p for p in roster if not p.get("identityReview")]
    sq_pv = sum(p["pv"] for p in rated)
    form, xi, estimated, evidence = lineups.build(tid, roster)
    key = sorted(rated, key=lambda p: -(p["q"] - 6.5) * p["min"])[:3]
    young = sorted([p for p in rated if p.get("ageYears", 99) <= PROSPECT_AGE], key=lambda p: (-p["pv"], -p["min"]))
    prospects = {"u22": [p["id"] for p in young][:5], "u20": [p["id"] for p in young if p["ageYears"] <= YOUNG_AGE][:5],
                 "debut": [p["id"] for p in young if p.get("debut") is True][:5]}
    sty = t["_sty"]
    style = {
        # 포털 실제값
        "direct": r2(sty["direct"]), "cross": r1(sty["cross"]), "tilt": r1(sty["tilt"] * 100),
        "press": r1(sty["press"]), "shots": r1(sty["shots"]), "box": r1(sty["box"] * 100),
    }
    t["form"] = form
    t["forms"].sort(key=lambda x: (-x[1], x[0] != form))  # 같은 횟수면 대표 진형을 앞에
    if tid in GAME_MODEL:
        model, model_text = GAME_MODEL[tid]
    else:
        model, model_text = auto_model(t, LG_T[lg])
    team_out.append({**{k: v for k, v in t.items() if not k.startswith("_")}, "form": form, "avgAge": r1(avg_age),
                     "foreign": len(foreign), "u22Share": r2(u22_share), "squadPv": r1(sq_pv),
                     "xi": xi, "estimatedXi": estimated, "lineup": evidence, "key": [p["id"] for p in key], "prospects": prospects,
                     "budget": (r1(t["pay"] / (0.6 if "기업" in t["owner"] else 0.55)) if t.get("pay") else None),
                     "style": style, "gm": t["_gm"], "gmTags": gm_profile(t), "model": model, "modelText": model_text, "n": len(roster)})

assert max(LG_T["K1"], key=lambda x: x["d"])["id"] == "GIM"
assert sorted((x["d"], x["id"]) for x in LG_T["K1"])[-2:] == [(16, "GWN"), (20, "GIM")]
assert max(LG_T["K1"], key=lambda x: x["ga"])["id"] == "GWJ"
assert len([x for x in team_out if x.get("pay")]) == 25
from season_verdict import VERDICT
assert set(VERDICT) == {x["id"] for x in team_out}
for x in team_out:
    tone, title, expect, text = VERDICT[x["id"]]
    x["verdict"] = dict(tone=tone, title=title, expect=expect, text=text)
assert all(len({v["pid"] for v in x["xi"]}) == 11 for x in team_out)

def lower(rows, lg):
    return [dict(ko=r[0], en=r[1], rank=r[2], p=r[3], w=r[4], d=r[5], l=r[6], gf=r[7], ga=r[8], pts=r[9], note=r[10], league=lg)
            for r in rows]

out = {
    "built": TODAY.isoformat(),
    "params": {"price": r2(PRICE), "priceK2": r2(PRICE_LG["K2"]), "k": r2(K), "kK2": r2(K_LG["K2"]), "disc": DISC,
               "qRepl": Q_REPL, "replPts": REPL_PTS, "calib": r2(CALIB), "leaguePay": LEAGUE_PAY, "leaguePayK2": LEAGUE_PAY_K2,
               "xgScale": r2(XG_SCALE), "mult": MULT, "growth": AGE_GROWTH, "cf": CONTRACT_F, "roleW": ROLE_W},
    "metrics": METRICS, "gkMetrics": GK_METRICS,
    "teams": team_out,
    "allstars": allstars.build(players, team_out),
    "players": [player_pub(p) for p in players],
    "k3": lower(K3_TABLE, "K3"), "k4": lower(K4_TABLE, "K4"),
    "lowerNote": {"k3": LOWER_NOTE["K3"], "k4": LOWER_NOTE["K4"]},
    "attLeague": {lg.lower(): dict(games=g_, total=t_, avg=a_) for lg, (g_, t_, a_) in ATT_LEAGUE.items()},
}

dst = os.path.join(os.path.dirname(__file__), "..", "js", "data.js")
with open(dst, "w", encoding="utf-8") as f:
    f.write("// 자동 생성 파일: kleague/tools/build_data.py 로 다시 만든다\n")
    f.write("window.KL = ")
    json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
    f.write(";\n")

for lg in ("K1", "K2"):
    ps = [p for p in players if p["league"] == lg]
    print(f"{lg}: players {len(ps)}  price/pt {PRICE_LG[lg]:.2f}억  K {K_LG[lg]:.2f}")
print(f"calib {CALIB:.2f}  xg scale {XG_SCALE:.2f}  merged {len(MERGED)}")
for lg in ("K1", "K2"):
    top = sorted([p for p in players if p["league"] == lg], key=lambda p: -p["pv"])[:10]
    for p in top:
        print(f"{lg} {p['ko']:<8} {p['team']} {p['role']:<2} {p['age']:>4} q{p['q']} min{p['min']} {p['g']}g{p['a']}a PV {p['pv']}억")
print("oberdan", ober["pv"], "q", ober["q"], "calib raw", round(CALIB_RAW, 2))
for t in team_out:
    print(t["league"], t["short"], t["form"], t["squadPv"], t["avgAge"], t["poss"], t["xg"], t["model"], len(t["xi"]))
