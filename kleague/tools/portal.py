# -*- coding: utf-8 -*-
"""K리그 데이터 포털(portal.kleague.com) 수집본 읽기.

수집 경로(모두 2026 시즌, 파일 머리 주석에 메뉴와 조회일을 적었다)
- k1.txt·k2a.txt·k2b.txt: 부가기록 > 선수 > 년도별 선수 기록, 대회별·구단별, 90분 이상 출전
- ext.txt: 같은 화면의 나머지 열(차단된 슈팅·오프사이드·세트피스·패스 방향·파울), k1/k2 파일과 행 순서가 같다
- xg_k1.txt·xg_k2.txt: 부가기록 > 기대득점 > 선수별 기대득점(np, 시즌 중 이적 선수는 한 행으로 합산)
- ap_k1.txt·ap_k2.txt: 부가기록 > ADIDAS POINT > 일자(라운드)별, 1~38라운드 누적
- gk.txt: 공식기록 > 기록실 > 팀별 개인기록(골키퍼) 실점·클린시트
"""
import os

COLS = ["ko", "pos", "no", "min", "g", "a", "sh", "sot", "pash", "dra", "drs", "pa", "ps", "kp", "fwd", "ftp",
        "lpa", "lps", "cra", "crs", "gda", "gds", "aea", "aes", "tka", "tks", "clr", "int", "cut", "rec", "blk", "mis", "fld"]

# 포털 구단 코드 → 대시보드 구단 id
TEAM = {
    "K01": "ULS", "K03": "POH", "K04": "JEJ", "K05": "JBK", "K09": "SEO", "K10": "DJN", "K18": "ICN", "K21": "GWN",
    "K22": "GWJ", "K26": "BUC", "K27": "ANY", "K35": "GIM",
    "K02": "SSB", "K06": "BIP", "K07": "JND", "K08": "SNM", "K17": "DGU", "K20": "GNM", "K29": "SFC", "K31": "SEL",
    "K32": "ANS", "K34": "CNA", "K36": "GMP", "K37": "CBC", "K38": "CHA", "K39": "HWS", "K40": "PAJ", "K41": "GMH",
    "K42": "YGN",
}

def load():
    """{'K1': {team_id: [row, ...]}, 'K2': {...}}"""
    out = {"K1": {}, "K2": {}}
    d = os.path.join(os.path.dirname(__file__), "portal")
    for fn in ("k1.txt", "k2a.txt", "k2b.txt"):
        cur = None
        with open(os.path.join(d, fn), encoding="utf-8") as f:
            for line in f:
                line = line.strip()
                if not line or line.startswith("# "):
                    continue
                if line.startswith("#"):
                    meet, rest = line[1:].split("_", 1)
                    code = rest.split("|")[0]
                    lg = "K1" if meet == "1" else "K2"
                    cur = out[lg].setdefault(TEAM[code], [])
                    continue
                parts = line.split(",")
                assert len(parts) == len(COLS), (fn, line)
                row = {k: (v if k in ("ko", "pos") else int(v)) for k, v in zip(COLS, parts)}
                cur.append(row)
    return out

EXT_COLS = ["ko", "no", "min", "shb", "off", "fk", "ck", "ti", "fwdA", "bwd", "lat", "ftpA", "fls", "yc", "rc"]

def _dir():
    return os.path.join(os.path.dirname(__file__), "portal")

def _rows(fn):
    with open(os.path.join(_dir(), fn), encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if line and not line.startswith("#"):
                yield line

def load_ext():
    """{('K1'|'K2', team_id): [row, ...]} - k1/k2 파일과 같은 행 순서."""
    out, cur = {}, None
    with open(os.path.join(_dir(), "ext.txt"), encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if not line or line.startswith("# "):
                continue
            if line.startswith("#"):
                meet, code = line[1:].split("_", 1)
                cur = out.setdefault(("K1" if meet == "1" else "K2", TEAM[code.split("|")[0]]), [])
                continue
            parts = line.split(",")
            assert len(parts) == len(EXT_COLS), line
            cur.append({k: (v if k == "ko" else int(v)) for k, v in zip(EXT_COLS, parts)})
    return out

# 포털 화면의 구단 표기(현 소속, 약칭) → 대시보드 구단 id
TEAM_NAME = {
    "강원": "GWN", "경남": "GNM", "광주": "GWJ", "김천": "GIM", "김포": "GMP", "김해": "GMH", "대구": "DGU", "대전": "DJN",
    "부산": "BIP", "부천": "BUC", "서울": "SEO", "서울E": "SEL", "성남": "SNM", "수원": "SSB", "수원FC": "SFC", "안산": "ANS",
    "안양": "ANY", "용인": "YGN", "울산": "ULS", "인천": "ICN", "전남": "JND", "전북": "JBK", "제주": "JEJ", "천안": "CHA",
    "충남아산": "CNA", "충북청주": "CBC", "파주": "PAJ", "포항": "POH", "화성": "HWS",
}

def team_id(name):
    n = name.replace(" ", "")
    if n in TEAM_NAME:
        return TEAM_NAME[n]
    if n.startswith("서울이랜드"):
        return "SEL"
    if n == "수원FC":
        return "SFC"
    for k in sorted(TEAM_NAME, key=len, reverse=True):
        if n.startswith(k) and k not in ("수원", "서울"):
            return TEAM_NAME[k]
    return TEAM_NAME.get(n[:2])

def load_xg():
    """{'K1': [{ko, team, apps, min, sh, npg, xg, xg90}], 'K2': [...]} 선수별 np-xG (이적 선수는 시즌 합산 한 행)."""
    out = {}
    for lg, fn in (("K1", "xg_k1.txt"), ("K2", "xg_k2.txt")):
        out[lg] = []
        for line in _rows(fn):
            ko, tm, apps, mins, sh, g, xg, fin, x90 = line.split(",")
            out[lg].append(dict(ko=ko, team=team_id(tm), apps=int(apps), min=int(mins), sh=int(sh), npg=int(g),
                                xg=float(xg), xg90=float(x90)))
    return out

def load_ap():
    """{'K1': [{ko, team, no, pos, ap, apAtt, apPas, apDef, apDefGk, apGk, apEtc}], 'K2': [...]} 1~38라운드 누적."""
    out = {}
    for lg, fn in (("K1", "ap_k1.txt"), ("K2", "ap_k2.txt")):
        out[lg] = []
        for line in _rows(fn):
            tm, ko, no, pos, pt, at, pa, de, dg, gk, etc = line.split(",")
            out[lg].append(dict(ko=ko, team=team_id(tm), no=int(no) if no.isdigit() else None, pos=pos, ap=int(pt),
                                apAtt=int(at), apPas=int(pa), apDef=int(de), apDefGk=int(dg), apGk=int(gk), apEtc=int(etc)))
    return out

def load_gk():
    """{'K1': [{ko, team, apps, sub, ga, cs}], 'K2': [...]} 정규리그 골키퍼 실점·클린시트 (구단별 행)."""
    out = {"K1": [], "K2": []}
    for line in _rows("gk.txt"):
        lg, rest = line.split("|", 1)
        ko, tm, apps, sub, ga, cs = rest.split(",")
        out[lg].append(dict(ko=ko, team=team_id(tm), apps=int(apps), sub=int(sub), ga=int(ga), cs=int(cs)))
    return out

if __name__ == "__main__":
    d = load()
    for lg, ts in d.items():
        print(lg, len(ts), sum(len(v) for v in ts.values()))
    e = load_ext()
    for (lg, tid), rows in e.items():
        base = d[lg][tid]
        assert len(rows) == len(base) and all(a["ko"] == b["ko"] and a["min"] == b["min"] for a, b in zip(rows, base)), (lg, tid)
    for name, f in (("xg", load_xg), ("ap", load_ap), ("gk", load_gk)):
        x = f()
        bad = [r for lg in x for r in x[lg] if r["team"] is None]
        print(name, {lg: len(v) for lg, v in x.items()}, "unmapped", len(bad), bad[:3])
