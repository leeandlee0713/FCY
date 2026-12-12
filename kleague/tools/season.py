"""2026 season overlays. The price models keep the versioned inputs they were fit on."""
import csv
from datetime import date
from pathlib import Path

BASE = Path(__file__).parent / "portal"


def rows(name):
    with (BASE / (name + ".csv")).open(encoding="utf-8", newline="") as src:
        yield from csv.DictReader(src)


def payroll(teams):
    for t in teams.values():
        t.update(pay=None, paySrc="na", payNote="2025 연봉 공개표 미수록")
    teams["GIM"]["payNote"] = "김천상무는 연맹 연봉 공시 제외"
    for r in rows("pay_2025"):
        raw = int(r["thousand"])
        teams[r["team"]].update(payYear=2025, payLeague=r["league"], payThousandKrw=raw,
                                 pay=round(raw / 100000, 1), paySrc="official-2025",
                                 payNote=f"2025년 {r['league']} 소속 · 연맹 공개 총지출액")


def attach(players, today, registry):
    regular = {(r["id"], r["team"]): r for r in rows("regular_2026")}
    po = {r["id"]: r for r in rows("postseason_2026")}
    by_id = {p["id"]: p for p in players}
    # These records appear separately on both official season and xG tables.
    # Never infer the identity of the Yongin player from Suwon's roster.
    separate = {"SSB-김민우", "YGN-김민우"}
    used = set()
    for p in players:
        pid = p["id"]
        if pid in separate:
            p["identityReview"] = True
            p["officialId"] = "20170021" if p["team"]=="YGN" else "20240297"
            if p["team"]=="YGN":
                # Different people, despite a legacy same-name combined row.
                p["left"] = "시즌 중 용인 등록 종료 · 현 소속 미확인"
        if p.get("other"):
            siblings = [p] + [by_id[v["id"]] for v in p["other"]]
            current = [x for x in siblings if (x["team"], x["ko"]) in registry]
            p["currentId"] = current[0]["id"] if len(current) == 1 else None
        if len(p["born"]) == 10 and pid != "YGN-김민우":
            b = date.fromisoformat(p["born"])
            p["ageYears"] = today.year - b.year - ((today.month, today.day) < (b.month, b.day))
        parts = p.get("split", [p])
        if p.get("split"):
            for k in ("min", "g", "a"):
                assert sum(x[k] for x in parts) == p[k], (pid, k)
        part = next(x for x in parts if x["team"] == p["team"])
        p["clubMin"] = part["min"]
        if pid in separate:
            parts = [part]
        records = []
        for seg in parts:
            key = (p.get("mergedInto", pid), seg["team"])
            r = regular.get(key)
            if not r:
                continue
            assert r["name"] == p["ko"]
            used.add(key)
            rec = {k: int(r[k]) for k in ("apps", "g", "a")}
            if len(parts) > 1:
                seg["regular"] = rec
            if seg["team"] == p["team"]:
                p["club"] = rec
            records.append(rec)
        if len(records) == len(parts):
            p["regular"] = {k: sum(r[k] for r in records) for k in ("apps", "g", "a")}
        if pid in po:
            row = po[pid]
            p["postseason"] = {k: int(row[k]) for k in ("apps", "g", "a")}
            p["postseason"]["matchIds"] = [int(n) for n in row["matchIds"].split("+")]
            for k in ("g", "a"):
                assert p["regular"][k] + p["postseason"][k] == p[k], pid
            if p["role"] != "GK" and "apps" in p:
                assert p["regular"]["apps"] + p["postseason"]["apps"] == p["apps"]
    assert used == set(regular)
    assert len(used) == 846 and len(po) == 65
    for order, r in enumerate(rows("leaders_2026")):
        p = by_id[r["id"]]
        assert all(p["regular"][k] == int(r[k]) for k in ("apps", "g", "a")), p["id"]
        assert p.get("officialId", r["officialId"]) == r["officialId"]
        p.setdefault("officialRank", {})[r["key"]] = int(r["rank"])
        p["officialId"] = r["officialId"]
        p.setdefault("officialOrder", {})[r["key"]] = order % 30
    for lg in ("K1", "K2"):
        for k in ("g", "a", "ga"):
            ranks = sorted(p["officialRank"][k] for p in players if p["league"] == lg and k in p.get("officialRank", {}))
            assert len(ranks) == 30 and all(1 <= rank <= i for i, rank in enumerate(ranks, 1)), (lg, k, ranks)


def club_row(p):
    return dict(p, min=p["clubMin"], _po=p.get("_po_club", p.get("_po")))
