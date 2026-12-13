"""원자료(raw/) → 검증 → 화면용 데이터(data/)와 확보율 보고서.

입력: football/raw/<KEY>/<season_slug>.json (수집기가 출처별로 표준 형식에 맞춰 저장)
  {
    "league": "ENG1", "season": "2025/26", "stage": "정규",
    "status": "complete" | "in_progress",          # 진행 중이면 기준일까지 종료 경기만
    "as_of": "2026-12-13",
    "source": {"name": ..., "url": ..., "retrieved": ..., "terms": ...},
    "matches": {"played": int|null, "scheduled": int|null},
    "population": {"registered": int|null, "basis": "..."},   # 등록 명단 수. 모르면 null
    "rows": [ {"pid": "ss:123", "name": ..., "dob": "YYYY-MM-DD"|null,
               "club": ..., "club_id": ..., "kind": "total"|"club",
               "minutes": int|null, "starts": int|null, "subs": int|null, "apps": int|null,
               "derived": {"subs": "apps-starts"},      # 원자료가 아니라 정확 계산한 값의 산식
               "na": {"minutes": "nosrc"} } ]           # null 값의 사유 코드
  }
원자료가 없는 칸은 'notyet'(미수집)으로 남긴다. 값을 추정하지 않는다.
재실행: python3 football/tools/build.py  (리그·시즌 단위로 독립 처리, 실패한 칸은 보고서에 남기고 계속)
"""
import json, pathlib, re, sys, hashlib, collections, traceback

sys.path.insert(0, str(pathlib.Path(__file__).parent))
from leagues import LEAGUES, AS_OF, TZ, check, EXTRA_STAGES  # noqa: E402

ROOT = pathlib.Path(__file__).resolve().parents[1]
RAW = ROOT / "raw"
OUT = ROOT / "data"
F3 = ("minutes", "starts", "subs")
REASONS = {
    "notyet": "아직 수집하지 못함(작업 대기)",
    "partial": "부분 수집: 일부 경기·구단만 확인",
    "nosrc": "출처가 이 항목을 제공하지 않음",
    "notin": "이 시즌 대회에 참가하지 않음",
    "ident": "신원 미확정으로 병합 보류",
    "conflict": "출처 간 값 충돌 또는 등식 불일치",
    "rights": "이용 권한 제한으로 게시 보류",
    "blocked": "출처 접근 차단(봇 확인·로그인)",
}


def slug(season):
    return season.replace("/", "-").replace(" ", "_")


def as_int(v):
    if v is None:
        return None
    if isinstance(v, bool) or not isinstance(v, int) or v < 0:
        raise ValueError(f"정수가 아닌 값: {v!r}")
    return v


def validate_rows(rows):
    """행 단위 검사. (정상 행, 오류 목록) 반환. 오류 행의 해당 값은 null + conflict."""
    errs, seen, out = [], set(), []
    for i, r in enumerate(rows):
        r = dict(r)
        r.setdefault("kind", "total")
        r.setdefault("na", {})
        r.setdefault("derived", {})
        key = (r["pid"], r.get("club_id") or r.get("club"), r["kind"])
        if key in seen:
            errs.append(f"중복 행 {key}")
            continue
        seen.add(key)
        for f in F3 + ("apps",):
            try:
                r[f] = as_int(r.get(f))
            except ValueError as e:
                errs.append(f"{r['pid']} {f}: {e}")
                r[f] = None
                r["na"][f] = "conflict"
        m, s, b, a = r["minutes"], r["starts"], r["subs"], r["apps"]
        if None not in (s, b, a) and s + b != a:
            errs.append(f"{r['pid']} {r.get('name')}: 총출전 {a} ≠ 선발 {s} + 교체 {b}")
            for f in ("starts", "subs"):
                r[f] = None
                r["na"][f] = "conflict"
        if b is None and None not in (s, a) and "subs" not in r["na"]:
            # 동일 범위의 총출전·선발이 확정된 경우에만 정확 계산
            if a - s >= 0:
                r["subs"] = a - s
                r["derived"]["subs"] = "apps-starts"
        if m is not None and a is not None:
            if a == 0 and m > 0:
                errs.append(f"{r['pid']} {r.get('name')}: 출전 0인데 {m}분")
                r["minutes"] = None
                r["na"]["minutes"] = "conflict"
            elif a > 0 and m > a * 130:
                errs.append(f"{r['pid']} {r.get('name')}: {a}경기 {m}분(경기당 130분 초과)")
                r["minutes"] = None
                r["na"]["minutes"] = "conflict"
        if s and m == 0:
            errs.append(f"{r['pid']} {r.get('name')}: 선발 {s}회인데 0분")
            r["minutes"] = None
            r["na"]["minutes"] = "conflict"
        for f in F3:
            if r[f] is None and f not in r["na"]:
                r["na"][f] = "nosrc"
        out.append(r)
    return out, errs


def season_totals(rows):
    """선수별 시즌 합계. total 행이 있으면 그것을 쓰고, 없으면 club 행을 합산(모든 값이 있을 때만)."""
    by = collections.defaultdict(lambda: {"total": None, "club": []})
    for r in rows:
        if r["kind"] == "total":
            by[r["pid"]]["total"] = r
        else:
            by[r["pid"]]["club"].append(r)
    res = {}
    for pid, g in by.items():
        if g["total"]:
            t = g["total"]
            res[pid] = {f: t[f] for f in F3 + ("apps",)}
            res[pid]["na"] = dict(t["na"])
            res[pid]["clubs"] = [c.get("club") for c in g["club"]] or [t.get("club")]
        else:
            t = {}
            na = {}
            for f in F3 + ("apps",):
                vals = [c[f] for c in g["club"]]
                if all(v is not None for v in vals):
                    t[f] = sum(vals)
                else:
                    t[f] = None
                    na[f] = "partial"
            t["na"] = na
            t["clubs"] = [c.get("club") for c in g["club"]]
            res[pid] = t
    return res


def load_cell(L, season):
    p = RAW / L["key"] / f"{slug(season)}.json"
    if not p.exists():
        return None
    d = json.loads(p.read_text(encoding="utf-8"))
    assert d["league"] == L["key"] and d["season"] == season, f"{p}: 리그·시즌 표기 불일치"
    return d


JL_CHECK = {}


def build():
    global JL_CHECK
    jc = ROOT / "raw" / "_jl_check.json"
    JL_CHECK = json.loads(jc.read_text(encoding="utf-8")) if jc.exists() else {}
    check(ROOT / "tools" / "leagues-39.json")
    OUT.mkdir(exist_ok=True)
    (OUT / "lg").mkdir(exist_ok=True)
    index = {"as_of": AS_OF, "tz": TZ, "reasons": REASONS, "leagues": []}
    people = collections.defaultdict(set)
    report = []
    for L in LEAGUES:
        lg_players, lg_rows, lg_po, cells = {}, [], [], []
        for si, season in enumerate(L["seasons"]):
            cell = {"season": season, "status": "notyet", "reason": "notyet"}
            try:
                d = load_cell(L, season)
                if d is not None:
                    rows, errs = validate_rows(d["rows"])
                    tot = season_totals(rows)
                    n = len(tot)
                    cnt = {f: sum(1 for t in tot.values() if t[f] is not None) for f in F3}
                    all3 = sum(1 for t in tot.values() if all(t[f] is not None for f in F3))
                    # 등록 인원은 구단별 명단 기준(이적생은 구단마다 1명)이라 구단 행 단위로 비교한다
                    all3_rows = sum(1 for r in rows if all(r.get(f) is not None for f in F3))
                    club_rows_appeared = sum(1 for r in rows if (r.get("apps") or r.get("apps_partial") or 0) > 0)
                    reg = (d.get("population") or {}).get("registered")
                    cell.update(
                        status=d.get("status", "complete"),
                        reason=None if all3 == n and n else ("partial" if n else "nosrc"),
                        source=d["source"], matches=d.get("matches"),
                        population=d.get("population"),
                        players=n, rows=len(rows), appeared=sum(1 for t in tot.values() if (t["apps"] or 0) > 0),
                        clubs=len({r.get("club_id") or r.get("club") for r in rows}),
                        cov={f: cnt[f] for f in F3}, all3=all3,
                        # 등록 대상 수를 확인하지 못하면 '등록 대비' 확보율은 미확인(null)
                        reg_rate=(round(all3 / reg, 4) if reg else None),
                        errors=errs[:50], n_errors=len(errs),
                        sanity=d.get("sanity"), as_of=d.get("as_of"),
                        stages=[[k, v.get("finished"), v.get("regular")] for k, v in (d.get("stages") or {}).items()],
                        complete_census=bool(reg) and all3_rows == reg == len(rows) and not errs,
                        all3_rows=all3_rows, club_rows_appeared=club_rows_appeared,
                    )
                    oc = JL_CHECK.get(f"{L['key']}|{season}")
                    if oc and d["source"]["name"].startswith("SofaScore"):
                        # J리그 공식 출장 기록과 대조: 출전자 수·등록 인원
                        cell["official_check"] = dict(registered=oc["registered"], appeared=oc["appeared"],
                                                      ours=club_rows_appeared, match=oc["appeared"] == club_rows_appeared)
                    for r in rows:
                        lg_players.setdefault(r["pid"], [r.get("name"), r.get("dob")])
                        people[r["pid"]].add(L["key"])
                        lg_rows.append([r["pid"], si, r.get("club"), r["kind"] == "club",
                                        r["minutes"], r["starts"], r["subs"], r["apps"],
                                        {k: v for k, v in r["na"].items()} or None,
                                        r["derived"] or None,
                                        {f: r[f + "_partial"] for f in F3 + ("apps",) if r.get(f + "_partial") is not None} or None])
                    for pr in d.get("stage_rows", []):
                        lg_po.append([pr[0], si] + pr[1:])
                        people[pr[0]].add(L["key"])
            except Exception as e:  # 한 칸의 실패가 다른 리그를 막지 않게 기록만 하고 계속
                cell.update(status="error", reason="conflict", error=f"{type(e).__name__}: {e}")
                traceback.print_exc()
            cells.append(cell)
            report.append((L, cell))
        extra = [dict(x) for x in EXTRA_STAGES.get(L["key"], [])]
        sp = ROOT / "raw" / L["key"] / "2026_특별.json"
        if sp.exists() and extra:
            d = json.loads(sp.read_text(encoding="utf-8"))
            # 특별대회는 정규 시즌이 아니므로 '정규 외 단계'로만 붙인다(2026/27 칸 바로 앞 대회).
            for pr in d["stage_rows"]:
                lg_po.append([pr[0], 0] + pr[1:])
                people[pr[0]].add(L["key"])
                if pr[0] not in lg_players and pr[0] in d["players"]:
                    lg_players[pr[0]] = d["players"][pr[0]]
            extra[0].update(status="collected", players=len({r[0] for r in d["stage_rows"]}),
                            matches=d["matches"]["with_lineups"], source=d["source"])
        meta = {k: L[k] for k in ("key", "group", "country", "tier", "name", "local", "format", "official")}
        meta.update(seasons=L["seasons"], cells=cells, extra=extra)
        index["leagues"].append(meta)
        (OUT / "lg" / f"{L['key']}.json").write_text(
            json.dumps({"key": L["key"], "seasons": L["seasons"], "players": lg_players, "rows": lg_rows, "po": lg_po},
                       ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    # 리그를 넘나드는 선수 연결: 출처 ID 기준. 16개 조각으로 나눠 필요할 때만 읽는다.
    shards = collections.defaultdict(dict)
    for pid, keys in people.items():
        if len(keys) > 1:
            shards[shard(pid)][pid] = sorted(keys)
    (OUT / "px").mkdir(exist_ok=True)
    for i in range(16):
        (OUT / "px" / f"{i:x}.json").write_text(json.dumps(shards.get(f"{i:x}", {}), ensure_ascii=False,
                                                          separators=(",", ":")), encoding="utf-8")
    (OUT / "index.json").write_text(json.dumps(index, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    write_report(report)
    return index


def shard(pid):
    return hashlib.md5(pid.encode()).hexdigest()[0]


def label(c):
    if c["complete_census"]:
        return "전수 완료"
    if c["players"] and c["all3"] == c["players"] and not c["n_errors"]:
        return "출전자 전원 3종 확인 · 등록 명단 미확인(전수 여부 입증 불가)"
    return "부분 완료" if c["all3"] else "확인 불가"


def pct(a, b):
    return "N/A" if not b else f"{100 * a / b:.1f}%"


def write_report(report):
    lines = [f"# 39개 리그 선수 출전 기록 확보표", "",
             f"기준일 {AS_OF} ({TZ}). `python3 football/tools/build.py`가 생성한다. 손으로 고치지 않는다.", "",
             "- 확보율의 분모는 출처에 나타난 선수(시즌 합계 기준 고유 선수)다. 등록 명단 수를 확인하지 못한 칸은 '등록 대비'를 N/A로 둔다.",
             "- 전수 완료는 등록 명단 수가 확인되고, 그 전원이 세 항목을 모두 갖췄으며 검증 오류가 없을 때만 표시한다.", "",
             "| 리그 | 시즌 | 상태 | 출처 | 선수 | 출전자 | 출전시간 | 선발 | 교체 | 3종 모두 | 등록 대비 | 오류 | 사유 |",
             "|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---|"]
    tot = collections.Counter()
    for L, c in report:
        if c["status"] in ("notyet", "error"):
            lines.append(f"| {L['key']} {L['name']} | {c['season']} | {'미수집' if c['status']=='notyet' else '오류'} | - | N/A | N/A | N/A | N/A | N/A | N/A | N/A | - | {REASONS.get(c['reason'], '')} {c.get('error','')} |")
            tot["cells_missing"] += 1
            continue
        n = c["players"]
        tot["cells"] += 1
        tot["players"] += n
        tot["rows"] += c["rows"]
        tot["all3"] += c["all3"]
        tot["unresolved"] += n - c["all3"]
        st = "진행 중" if c["status"] == "in_progress" else "종료"
        reg = c["reg_rate"]
        lines.append(f"| {L['key']} {L['name']} | {c['season']} | {st} | {c['source']['name']} | {n} | {c['appeared']} | "
                     f"{pct(c['cov']['minutes'], n)} | {pct(c['cov']['starts'], n)} | {pct(c['cov']['subs'], n)} | "
                     f"{c['all3']} ({pct(c['all3'], n)}) | {'N/A' if reg is None else f'{reg*100:.1f}%'} | {c['n_errors']} | "
                     f"{label(c)} |")
    head = [f"요약: 조사 칸 195개 중 데이터 확보 {tot['cells']}칸, 미수집·오류 {tot['cells_missing']}칸. "
            f"선수-시즌 {tot['players']}건(구단별 행 {tot['rows']}건) 중 필수 3종 모두 확인 {tot['all3']}건, 미해결 {tot['unresolved']}건.", ""]
    (ROOT / "COVERAGE.md").write_text("\n".join(lines[:2] + head + lines[2:]) + "\n", encoding="utf-8")


if __name__ == "__main__":
    idx = build()
    done = sum(1 for L in idx["leagues"] for c in L["cells"] if c["status"] not in ("notyet", "error"))
    print(f"ok: {done}/195 칸 반영")
