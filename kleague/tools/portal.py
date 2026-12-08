# -*- coding: utf-8 -*-
"""K리그 데이터 포털(portal.kleague.com) 수집본 읽기.

수집 경로: 데이터 포털 > 부가기록 > 선수 > 년도별 선수 기록, 2026 시즌, 대회별(K리그1·K리그2), 구단별 조회.
90분 이상 출전한 선수만 옮겼다. 파일 형식은 portal/k1.txt 머리 주석 참고.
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

if __name__ == "__main__":
    d = load()
    for lg, ts in d.items():
        print(lg, len(ts), sum(len(v) for v in ts.values()))
