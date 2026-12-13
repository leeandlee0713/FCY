"""SofaScore 시즌 통계 기반 수집(collector_stats.js) → 표준 형식.

경기별 라인업을 모두 받으면 SofaScore가 요청을 막아서, 남은 시즌은 요청을 줄인 방식으로 받는다.
- 시즌 선수 통계(구단별 appearances·matchesStarted·minutesPlayed)
- 경기 목록(단계·상태)
- 정규 외 단계 경기의 라인업
정규 기록 = 시즌 통계 − 정규 외 경기 라인업. 단, 시즌 통계가 정규 외 경기를 포함하는지는 시즌마다 선발 합계로 판정한다.
  A) 통계 선발 합계 = 22 × 정규 종료 경기            → 통계가 정규만 담음, 빼지 않는다
  B) 통계 선발 합계 = 22 × 정규 + 정규 외 라인업 선발 → 통계가 전부 담음, 정규 외를 뺀다
  그 밖) 판정 불가 → 세 항목 모두 conflict(N/A)로 두고 경기별 라인업 재수집 대상으로 남긴다.
시즌 통계는 선수당 한 행이라(시즌 중 같은 리그 안 이적은 합산, 구단은 최종 소속) 구단별 분리는 하지 않는다.
교체 투입 수는 출전 − 선발로 계산하고 derived로 표시한다(같은 범위의 확정값끼리만).
선발 기록은 시즌 통계의 matchesStarted. 0분 교체(추가시간 투입)는 통계의 appearances를 따른다.
"""
import json, pathlib, sys, collections, datetime
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from leagues import LEAGUES, BY_KEY, AS_OF  # noqa: E402
from convert import stage_regular, dob, OFFICIAL_PRIMARY  # noqa: E402
from convert_fb import FB_PRIMARY  # noqa: E402

ROOT = pathlib.Path(__file__).resolve().parents[1]
SRC = ROOT / "raw" / "_sofascore_s2"


def convert(key):
    L = BY_KEY[key]
    d = SRC / key
    if not d.exists():
        return []
    files = collections.defaultdict(list)
    for p in sorted(d.glob("*.json")):
        files[p.stem.split("__")[0]].append(p)
    done = []
    for season in L["seasons"]:
        sl = season.replace("/", "-")
        parts = files.get(sl)
        if not parts or (key, season) in OFFICIAL_PRIMARY or (key, season) in FB_PRIMARY:
            continue
        # 경기별 라인업 방식 자료가 이미 있으면 그쪽을 우선한다
        if list((ROOT / "raw" / "_sofascore" / key).glob(f"{sl}__*.json")):
            continue
        rows_all = collections.defaultdict(lambda: [0, 0, 0, 0])  # (pid,tid) → apps, starts, minutes, minutes_missing
        names, teams, players = {}, {}, {}
        stage_rows = collections.defaultdict(lambda: [0, 0, 0, 0, 0])
        reg_fin = non_fin = non_missing = 0
        non_starts = 0
        mode_parts, src_ids, retrieved, stages = [], [], None, {}
        team_missing = collections.Counter()
        for p in parts:
            r = json.loads(p.read_text(encoding="utf-8"))
            src_ids.append(f"{r['ut']}/{r['s']}")
            retrieved = r["retrieved"][:10]
            ev = {e[0]: e for e in r["events"]}
            for e in r["events"]:
                teams[str(e[3])] = e[10]
                teams[str(e[4])] = e[11]
                g = stages.setdefault(f"{r['ut']}:{e[1]}", dict(finished=0, other=0, regular=stage_regular(key, e[1])))
                g["finished" if e[9] == "fin" else "other"] += 1
            p_reg = sum(1 for e in r["events"] if e[9] == "fin" and stage_regular(key, e[1]))
            p_non = [x for x in r["nonreg"]]
            sub = collections.defaultdict(lambda: [0, 0, 0, 0])
            p_non_starts = 0
            p_missing = 0
            for eid, ps in p_non:
                e = ev.get(eid)
                if ps is None:
                    p_missing += 1
                    continue
                for pid, tid, start, mins in ps:
                    x = sub[str(pid)]  # 시즌 통계는 선수당 한 행(이적 시 최종 소속)이라 선수 기준으로 뺀다
                    x[0] += 1
                    x[1] += start
                    p_non_starts += start
                    if mins is None:
                        x[3] += 1
                    else:
                        x[2] += mins
                    sr = stage_rows[(str(pid), str(tid), e[1] if e else "?")]
                    sr[0] += start
                    sr[1] += 1 - start
                    sr[2] += mins or 0
                    sr[3] += mins is None
                    sr[4] += 1
            for pid, v in r["players"].items():
                players[str(pid)] = v
            st_tot = sum((x[5] or 0) for x in r["stats"])
            if st_tot == 22 * p_reg:
                mode = "A"
            elif p_missing == 0 and st_tot == 22 * p_reg + p_non_starts:
                mode = "B"
            else:
                mode = f"X(통계 선발 {st_tot}, 정규 {p_reg}경기, 정규 외 선발 {p_non_starts}, 라인업 없는 정규 외 {p_missing})"
            mode_parts.append(mode)
            for pid, name, tid, team, ap, stt, mi in r["stats"]:
                k = (str(pid), str(tid))
                names[str(pid)] = name
                if team:
                    teams[str(tid)] = team
                a = rows_all[k]
                if mode == "B" and str(pid) in sub:
                    s_ = sub[str(pid)]
                    ap = None if ap is None else ap - s_[0]
                    stt = None if stt is None else stt - s_[1]
                    if mi is not None:
                        mi = mi - s_[2]
                    if s_[3]:
                        a[3] += s_[3]
                a[0] += ap if ap is not None else 0
                a[1] += stt if stt is not None else 0
                if mi is None:
                    a[3] += 1
                else:
                    a[2] += mi
            reg_fin += p_reg
            non_fin += len(p_non)
            non_missing += p_missing
            non_starts += p_non_starts
        ok = all(m in ("A", "B") for m in mode_parts)
        rows = []
        for (pid, tid), (ap, stt, mi, mm) in rows_all.items():
            if ap == 0 and stt == 0 and mi == 0:
                continue  # 정규 외 경기에만 나온 선수
            nm, birth = players.get(pid, [names.get(pid), None])
            row = dict(pid=f"ss:{pid}", name=names.get(pid) or nm, dob=dob(birth), club=teams.get(tid, tid), club_id=f"ss:{tid}",
                       kind="total", club_note="시즌 통계의 소속(시즌 중 이적 시 구단별 분리 불가)", starts=stt, subs=None, apps=ap, minutes=mi if mm == 0 else None, na={})
            if mm:
                row["na"]["minutes"] = "partial"
                row["minutes_partial"] = mi
            if not ok:
                for f in ("starts", "subs", "apps", "minutes"):
                    row[f] = None
                    row["na"][f] = "conflict"
            rows.append(row)
        srows = [[f"ss:{pid}", teams.get(tid, tid), stage, None if mm else m, s_, b_, a_]
                 for (pid, tid, stage), (s_, b_, m, mm, a_) in stage_rows.items()]
        in_prog = season in ("2026/27",) or (season == "2026" and any(not v["finished"] or v["other"] for v in stages.values() if v["regular"]))
        out = dict(league=key, season=season, stage="정규", status="in_progress" if in_prog else "complete", as_of=AS_OF,
                   source=dict(name="SofaScore 시즌 선수 통계", url="https://www.sofascore.com/", retrieved=retrieved, ids=src_ids,
                               method="시즌 선수 통계(구단별 출전·선발·출전 분)에서 정규 외 단계 경기의 라인업 기록을 뺀 값. "
                                      "교체 투입 = 출전 − 선발(계산값). 판정: " + ", ".join(mode_parts),
                               terms="SofaScore 내부 API. 공개 재배포 권한 미확인(사용자 승인 하에 수집)"),
                   matches=dict(played=reg_fin),
                   population=dict(registered=None, basis="등록 명단 미수집: 출전자만 포함"),
                   stages=stages,
                   sanity=dict(regular_finished=reg_fin, with_lineups=reg_fin if ok else None, no_lineup=0,
                               starts_total=sum(r["starts"] or 0 for r in rows), starts_expected=22 * reg_fin,
                               method_check=mode_parts, nonreg_matches=non_fin, nonreg_missing=non_missing),
                   anomalies=[], rows=rows, stage_rows=srows)
        p = ROOT / "raw" / key / f"{sl}.json"
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        done.append((season, len(rows), mode_parts))
    return done


if __name__ == "__main__":
    for k in sys.argv[1:] or [L["key"] for L in LEAGUES]:
        for season, n, m in convert(k):
            print(k, season, n, "행", m)
