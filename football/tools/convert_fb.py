"""FBref 경기 보고서(fbref_collector.js 결과) → 표준 형식.

SofaScore 라인업이 없거나 교체 기록이 빠진 시즌만 이 출처를 1차로 쓴다(FB_PRIMARY).
- 경기 보고서의 선수 기록표(summary)에 실린 선수 = 그 경기 출전자. 들여쓰기 된 선수 = 교체 투입.
- 출전 시간은 FBref 기준(추가시간 제외, 최대 90). SofaScore 기준 시즌과 다르다.
- 선수 구분은 FBref 선수 ID(fb:). 다른 출처 시즌과는 자동으로 이어지지 않는다.
- 결과가 없는(점수 없는) 경기는 미종료로 보고, 선수 기록표가 없는 종료 경기는 라인업 없음으로 세어
  그 두 구단 선수 기록을 부분합으로 둔다.
"""
import json, pathlib, sys, collections
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from leagues import AS_OF  # noqa: E402

ROOT = pathlib.Path(__file__).resolve().parents[1]
# (리그, 시즌) → FBref 수집 태그. 태그는 수집기에서 쓴 이름.
FB_PRIMARY = {("VEN1", "2022"): "VEN1|2022", ("VEN1", "2023"): "VEN1|2023"}


def main(files):
    fb = {}
    for f in files:
        fb.update(json.loads(pathlib.Path(f).read_text(encoding="utf-8"))["fb"])
    by = collections.defaultdict(list)
    for k, v in fb.items():
        by[v["tag"]].append(v)
    for (lg, season), tag in FB_PRIMARY.items():
        ms = by.get(tag)
        if not ms:
            continue
        agg = collections.defaultdict(lambda: [0, 0, 0, 0, 0])  # (pid, tid) → starts, subs, minutes, min_missing, apps
        names, teams = {}, {}
        team_missing = collections.Counter()
        fin = [m for m in ms if m["status"] != "nf"]
        withl = [m for m in fin if m["status"] == "ok"]
        anomalies = []
        for m in fin:
            if m["status"] != "ok":
                team_missing[m["home"]] += 1
                team_missing[m["away"]] += 1
                continue
            starters = collections.Counter()
            for pid, name, tid, team, start, mins in m["players"]:
                pid = pid or f"{team}:{name}"
                names[pid] = name
                teams[tid] = team
                a = agg[(pid, tid)]
                if start:
                    a[0] += 1
                    starters[tid] += 1
                else:
                    a[1] += 1
                a[4] += 1
                if mins is None:
                    a[3] += 1
                else:
                    a[2] += mins
            if sorted(starters.values()) != [11, 11]:
                anomalies.append([m["url"], None, "starters", dict(starters)])
                for tid, n in starters.items():
                    if n != 11:
                        team_missing[teams[tid]] += 1
        rows = []
        for (pid, tid), (s, b, mi, mm, a) in agg.items():
            row = dict(pid=f"fb:{pid}", name=names[pid], dob=None, club=teams[tid], club_id=f"fb:{tid}", kind="club",
                       starts=s, subs=b, apps=a, minutes=mi if mm == 0 else None, na={})
            if mm:
                row["na"]["minutes"] = "partial"
                row["minutes_partial"] = mi
            if team_missing.get(teams[tid]):
                for f in ("starts", "subs", "apps", "minutes"):
                    if row[f] is not None:
                        row[f + "_partial"] = row[f]
                    row[f] = None
                    row["na"][f] = "partial"
                row["missing_team_matches"] = team_missing[teams[tid]]
            rows.append(row)
        st_total = sum(v[0] for v in agg.values())
        out = dict(league=lg, season=season, stage="정규", status="complete", as_of=AS_OF,
                   source=dict(name="FBref 경기 보고서", url="https://fbref.com/", retrieved=AS_OF,
                               method="정규 단계 경기 보고서의 선수 기록표(선발·교체 들여쓰기·출전 분)를 합산. 출전 시간은 FBref 기준(추가시간 제외)",
                               terms="Sports Reference 이용 조건: 공개 재배포 권한 미확인"),
                   matches=dict(played=len(fin), scheduled=len(ms), with_lineups=len(withl)),
                   population=dict(registered=None, basis="등록 명단 미수집: 경기 출전자만 포함"),
                   stages={}, sanity=dict(regular_finished=len(fin), with_lineups=len(withl), no_lineup=len(fin) - len(withl),
                                          starts_total=st_total, starts_expected=22 * len(withl),
                                          starter_anomalies=len(anomalies)),
                   anomalies=anomalies[:200], rows=rows, stage_rows=[])
        p = ROOT / "raw" / lg / f"{season.replace('/', '-')}.json"
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        print("작성", lg, season, len(rows), "행", out["sanity"])


if __name__ == "__main__":
    main(sys.argv[1:])
