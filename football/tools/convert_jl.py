"""J리그 공식 데이터 사이트(data.j-league.or.jp) '選手出場記録'(SFPR01) → 표준 형식·대조표.

입력: 브라우저에서 내려받은 fcy39_jl_*.json  {jl: {"연도|대회틀|대회|팀": {team, size, cols, total, players}}, meta}
- players[] = {no, name, apps(出場), min(時間), g, cells{節: 기호}}
- 기호: ○ 풀출전, ▽NN 선발 후 교체 아웃, ▲NN 교체 투입, ◆ 교체 투입 후 교체 아웃, SUB 벤치, × ※ 출장정지
  → 선발 = ○·▽로 시작하는 칸 수, 교체 = ▲·◆로 시작하는 칸 수. 공식 '出場'과 선발+교체가 다르면 conflict.
- 공식 '時間'은 J리그 공식 기록 기준(정규 90분 기준, 추가시간 제외). SofaScore 경기별 분(추가시간 포함)과 기준이 다르다.

쓰임
1) SofaScore 라인업이 없는 시즌(J3 2022·2023)은 공식 기록으로 표준 칸을 만든다(raw/JPN3/<시즌>.json).
2) 나머지 시즌은 구단별 출전자 수·출전 합계를 SofaScore와 대조하고, 등록 선수 수(명단 전원 표시)를 기록한다
   (raw/_jl_check.json).
"""
import json, pathlib, sys, collections, re
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from leagues import AS_OF  # noqa: E402

ROOT = pathlib.Path(__file__).resolve().parents[1]
FRAME = {"1": "JPN1", "2": "JPN2", "3": "JPN3"}
YEAR = {"2026": "2026/27", "2025": "2025", "2024": "2024", "2023": "2023", "2022": "2022"}
FILL = {("JPN3", "2023"), ("JPN3", "2022"), ("JPN2", "2023"), ("JPN2", "2022")}  # SofaScore 라인업 없음 → 공식 기록을 1차 출처로


def num(s):
    s = (s or "").replace(",", "").strip()
    return int(s) if s.isdigit() else None


def count(cells):
    st = sum(1 for v in cells.values() if v.startswith(("○", "▽")))
    sb = sum(1 for v in cells.values() if v.startswith(("▲", "◆")))
    return st, sb


META = {}


def load(files):
    jl = {}
    for f in files:
        d = json.loads(pathlib.Path(f).read_text(encoding="utf-8"))
        jl.update(d["jl"])
        META.update(d.get("meta") or {})
    return jl


def main(files):
    jl = load(files)
    by = collections.defaultdict(list)   # (league, season) → [(team_key, data)]
    for k, v in jl.items():
        y, fr, comp, tid = k.split("|")
        if fr in FRAME and y in YEAR:
            by[(FRAME[fr], YEAR[y])].append((tid, comp, v))
    check = {}
    for (lg, season), teams in sorted(by.items()):
        rows, errs, registered, appeared = [], [], 0, 0
        team_rows = {}
        for tid, comp, v in teams:
            tn = v["team"]
            n_matches = num((v.get("total") or [None, None, None])[2])
            ncols = len(v["cols"])
            t_apps = t_starts = 0
            for p in v["players"]:
                registered += 1
                apps, mins = num(p["apps"]), num(p["min"])
                st, sb = count(p["cells"])
                if ncols < (n_matches or 0):
                    st = sb = None  # 경기별 칸을 다 못 읽음
                if apps:
                    appeared += 1
                t_apps += apps or 0
                t_starts += st or 0
                row = dict(pid=f"jl:{p['name']}", name=p["name"], dob=None, club=tn, club_id=f"jl:{tid}", kind="club",
                           starts=st, subs=sb, apps=apps, minutes=mins, na={}, shirt=p["no"])
                if apps is None or mins is None:
                    for f in ("apps", "minutes"):
                        if row[f] is None:
                            row["na"][f] = "nosrc"
                if st is None:
                    row["na"]["starts"] = row["na"]["subs"] = "partial"
                elif apps is not None and st + sb != apps:
                    errs.append([p["name"], tn, apps, st, sb])
                    row["na"]["starts"] = row["na"]["subs"] = "conflict"
                    row["starts"] = row["subs"] = None
                if apps is not None:  # 출전 0인 등록 선수도 0으로 확인된 기록이라 넣는다(전수 확인)
                    rows.append(row)
            team_rows[tn] = dict(registered=len(v["players"]), apps_total=t_apps, starts_total=t_starts,
                                 matches=n_matches, cols=ncols)
        comp_keys = {f"{y}|{fr}|{comp}" for (tid, comp, v) in teams for y in [k for k in YEAR if YEAR[k] == season]
                      for fr in [f for f in FRAME if FRAME[f] == lg]}
        expected = sum(len(META[k][2]) for k in comp_keys if k in META)
        complete = expected > 0 and len(teams) == expected
        check[f"{lg}|{season}"] = dict(expected_teams=expected, complete=complete,registered=registered, appeared=appeared, teams=team_rows, conflicts=errs)
        if (lg, season) in FILL and not complete:
            print("보류", lg, season, f"구단 {len(teams)}/{expected} 수집 → 표준 칸을 만들지 않음")
        if (lg, season) in FILL and complete:
            exp = sum(t["matches"] or 0 for t in team_rows.values()) * 11
            out = dict(league=lg, season=season, stage="정규", status="complete", as_of=AS_OF,
                       source=dict(name="J리그 공식 데이터 사이트 選手出場記録", url="https://data.j-league.or.jp/SFPR01/",
                                   retrieved=AS_OF, method="구단별 공식 출장 기록의 出場·時間과 경기별 기호(○▽ 선발, ▲◆ 교체)를 합산. "
                                   "출전 시간은 공식 기록 기준(추가시간 제외)으로 SofaScore 기준 시즌과 다름. 선수 구분은 이름 기준(생년월일 없음)",
                                   terms="공식 사이트 공개 기록. 재배포 조건 미확인"),
                       matches=dict(played=sum(t["matches"] or 0 for t in team_rows.values()) // 2),
                       population=dict(registered=registered, basis="공식 출장 기록에 실린 등록 선수 전원(출전 0 포함)"),
                       stages={}, sanity=dict(regular_finished=sum(t["matches"] or 0 for t in team_rows.values()) // 2,
                                              with_lineups=sum(t["matches"] or 0 for t in team_rows.values()) // 2,
                                              starts_total=sum(t["starts_total"] for t in team_rows.values()), starts_expected=exp,
                                              conflicts=len(errs)),
                       anomalies=[], rows=rows, stage_rows=[])
            p = ROOT / "raw" / lg / f"{season.replace('/', '-')}.json"
            p.parent.mkdir(parents=True, exist_ok=True)
            p.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
            print("작성", lg, season, len(rows), "행, 등록", registered, "명, 선발합", out["sanity"]["starts_total"], "/", exp,
                  "충돌", len(errs))
    (ROOT / "raw" / "_jl_check.json").write_text(json.dumps(check, ensure_ascii=False, indent=1), encoding="utf-8")
    for k, c in check.items():
        print(k, "등록", c["registered"], "출전", c["appeared"], "구단", len(c["teams"]), "충돌", len(c["conflicts"]))


if __name__ == "__main__":
    main(sys.argv[1:])
