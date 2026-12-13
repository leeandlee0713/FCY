"""raw/_sofascore/<KEY>/<season>__<ut>-<s>.json (경기별 집계 원본) → raw/<KEY>/<season>.json (build.py 표준 형식).

정규시즌 단계 규칙(STAGE_RULES): SofaScore 경기의 '하위 대회명|라운드명'으로 단계를 나눈다.
- 라운드명이 있는 경기(결승, 4강, 플레이오프 등 컵 방식 라운드)는 정규에서 뺀다.
- 리그별 규칙으로 하위 대회명이 플레이오프인 라운드제 단계(벨기에 PO, 그리스 PO 등)를 뺀다.
- 승점이 이어지는 스플릿·그룹 라운드(스코틀랜드·오스트리아·덴마크·스위스·세르비아·체코 등)는 정규에 넣는다.
정규에서 뺀 단계는 버리지 않고 stage_rows로 따로 보존한다.
"""
import json, pathlib, re, sys, collections, datetime
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from leagues import LEAGUES, BY_KEY, AS_OF  # noqa: E402

ROOT = pathlib.Path(__file__).resolve().parents[1]
SRC = ROOT / "raw" / "_sofascore"
OUT = ROOT / "raw"

# 하위 대회명에 이 패턴이 있으면 라운드제여도 정규에서 뺀다
EXCLUDE_DEFAULT = r"play-?offs?|playoff|relegation/promotion|promotion/relegation|qualification|liguilla|reclasificaci|repechaje|play-?in|finals?$|championship playoff"
STAGE_RULES = {
    # 벨기에: 정규 30라운드 뒤 챔피언스·유럽·잔류 PO는 별도 단계
    "BEL1": r"championship round|champions' play-?off|europe|relegation|play-?off",
    # 그리스: 정규 뒤 PO 그룹(1~4위, 5~8위, 잔류)은 별도 단계
    "GRE1": r"play-?off|playout|relegation|championship round|europa|conference",
}


def stage_regular(key, stage):
    sub, rnd = stage.rsplit("|", 1)
    if rnd != "R":
        return False
    pat = STAGE_RULES.get(key, EXCLUDE_DEFAULT)
    return not re.search(pat, sub, re.I)


def dob(ts):
    if ts is None:
        return None
    return (datetime.datetime(1970, 1, 1) + datetime.timedelta(seconds=ts)).date().isoformat()


def convert(key):
    L = BY_KEY[key]
    d = SRC / key
    if not d.exists():
        return []
    files = collections.defaultdict(list)
    for p in sorted(d.glob("*.json")):
        season_slug = p.stem.split("__")[0]
        files[season_slug].append(p)
    done = []
    for season in L["seasons"]:
        sl = season.replace("/", "-")
        parts = files.get(sl)
        if not parts:
            continue
        agg = collections.defaultdict(lambda: [0, 0, 0, 0, 0])   # (pid,tid) → starts, subs, minutes, min_missing, apps
        st_agg = collections.defaultdict(lambda: [0, 0, 0, 0, 0])  # (pid,tid,stage)
        players, teams, stages, src_ids = {}, {}, {}, []
        team_missing = collections.Counter()
        reg_events = []
        anomalies = []
        retrieved = None
        for p in parts:
            r = json.loads(p.read_text(encoding="utf-8"))
            src_ids.append(f"{r['ut']}/{r['s']}")
            retrieved = r["retrieved"][:10]
            for pid, v in r["players"].items():
                players.setdefault(pid, v)
            teams.update(r["teams"])
            for sname, g in r["stages"].items():
                reg = stage_regular(key, sname)
                stages[f"{r['ut']}:{sname}"] = dict(g, regular=reg)
            for e in r["events"]:
                if stage_regular(key, e[1]):
                    reg_events.append(e)
                    if e[9] == "nolineup":
                        team_missing[str(e[3])] += 1
                        team_missing[str(e[4])] += 1
            for pid, tid, stage, s, b, m, mm, a in r["rows"]:
                tgt = agg[(str(pid), str(tid))] if stage_regular(key, stage) else st_agg[(str(pid), str(tid), stage)]
                for i, v in enumerate((s, b, m, mm, a)):
                    tgt[i] += v
            anomalies += [x for x in r["anomalies"] if x[2] == "starters"]
        fin = [e for e in reg_events if e[9] != "nf"]
        withl = [e for e in fin if e[9] != "nolineup"]
        rows = []
        for (pid, tid), (s, b, m, mm, a) in agg.items():
            name, birth = players.get(pid, [None, None])
            row = dict(pid=f"ss:{pid}", name=name, dob=dob(birth), club=teams.get(tid, tid), club_id=f"ss:{tid}", kind="club",
                       starts=s, subs=b, apps=a, minutes=m if mm == 0 else None, na={})
            if mm:
                row["na"]["minutes"] = "partial"
                row["minutes_partial"] = m
                row["minutes_missing_matches"] = mm
            if team_missing.get(tid):
                # 이 구단의 정규 경기 중 라인업이 없는 경기가 있어 세 항목 모두 부분합
                for f in ("starts", "subs", "apps", "minutes"):
                    if row[f] is not None:
                        row[f + "_partial"] = row[f]
                    row[f] = None
                    row["na"][f] = "partial"
                row["missing_team_matches"] = team_missing[tid]
            rows.append(row)
        stage_rows = [[f"ss:{pid}", teams.get(tid, tid), stage, m if mm == 0 else None, s, b, a]
                      for (pid, tid, stage), (s, b, m, mm, a) in st_agg.items()]
        for (pid, tid, stage) in st_agg:
            if pid not in players:
                continue
        in_prog = any(e[9] == "nf" and e[2] > int(datetime.datetime(2026, 12, 13).timestamp()) - 86400 for e in reg_events) \
            or season in ("2026/27",) or (season == "2026" and any(e[9] == "nf" for e in reg_events))
        sanity = dict(
            regular_finished=len(fin), with_lineups=len(withl), no_lineup=len(fin) - len(withl),
            starts_total=sum(v[0] for v in agg.values()), starts_expected=22 * len(withl),
            starter_anomalies=len(anomalies),
        )
        out = dict(league=key, season=season, stage="정규", status="in_progress" if in_prog else "complete", as_of=AS_OF,
                   source=dict(name="SofaScore 경기별 라인업", url=f"https://www.sofascore.com/api/v1/unique-tournament/{parts[0].stem.split('__')[1].split('-')[0]}/season/{parts[0].stem.split('-')[-1]}",
                               retrieved=retrieved, ids=src_ids,
                               method="경기별 lineups의 선발 여부·교체 투입·minutesPlayed를 정규 단계 경기만 합산",
                               terms="SofaScore 내부 API. 공개 재배포 권한 미확인(사용자 승인 하에 수집)"),
                   matches=dict(played=len(fin), scheduled=len(reg_events), with_lineups=len(withl)),
                   population=dict(registered=None, basis="등록 명단 미수집: 출전자(경기 라인업에 들어가 실제 뛴 선수)만 포함"),
                   stages=stages, sanity=sanity, anomalies=anomalies[:200], rows=rows, stage_rows=stage_rows)
        p = OUT / key / f"{sl}.json"
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        done.append((season, len(rows), sanity))
    return done


if __name__ == "__main__":
    keys = sys.argv[1:] or [L["key"] for L in LEAGUES]
    for k in keys:
        for season, n, s in convert(k):
            print(k, season, n, "행", s)
