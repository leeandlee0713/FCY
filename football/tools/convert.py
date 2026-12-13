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
from convert_fb import FB_PRIMARY  # noqa: E402

ROOT = pathlib.Path(__file__).resolve().parents[1]
SRC = ROOT / "raw" / "_sofascore"
OUT = ROOT / "raw"

# 하위 대회명에 이 패턴이 있으면 라운드제여도 정규에서 뺀다
OFFICIAL_PRIMARY = {("JPN3", "2023"), ("JPN3", "2022"), ("JPN2", "2023"), ("JPN2", "2022")}
EXCLUDE_DEFAULT = r"play[- ]?offs?|playoff|relegation/promotion|promotion/relegation|qualification|liguilla|reclasificaci|repechaje|play[- ]?in|finals?$|championship playoff"
STAGE_RULES = {
    # 벨기에: 정규 30라운드 뒤 챔피언스·유럽·잔류 PO는 별도 단계
    "BEL1": r"championship round|champions' play[- ]?off|europe|relegation|play[- ]?off",
    # 그리스: 정규 뒤 PO 그룹(1~4위, 5~8위, 잔류)은 별도 단계
    "GRE1": r"play[- ]?off|playout|relegation|championship round|qualifying round|europa|conference",
    # 브라질 3부: 1단계 20팀 풀리그가 정규, 2단계 4팀 조별(승격 결정)과 결승은 별도 단계
    "BRA3": r"group|play[- ]?off|final",
    # 체코: 정규 30라운드 뒤 우승·중위·강등 그룹(단계 분리, 지시서)과 유럽·승강 PO는 별도 단계
    "CZE1": r"championship|relegation|middle|group|europ|conference|play[- ]?off|qualification",
    # 콜롬비아: 아페르투라·피날리사시온(클라우수라) 풀리그가 정규, 이후 4팀 조별(cuadrangulares)·결승은 별도 단계
    "COL1": r"group|play[- ]?off|championship|final$",
    # 베네수엘라: 아페르투라·클라우수라 풀리그가 정규, 이후 조별 라운드(Main Round)·결승은 별도 단계
    "VEN1": r"group|main round|libertadores|sudamericana|play[- ]?off|final",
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
        if (key, season) in OFFICIAL_PRIMARY or (key, season) in FB_PRIMARY:
            continue  # SofaScore 라인업이 거의 없어 공식 기록(convert_jl.py)을 1차 출처로 쓴다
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
            # 같은 라운드에 같은 대진이 두 번 끝난 경우(중단 후 재개·재경기 등): 한 경기가 두 번 잡혔을 수 있어
            # 두 구단 선수 기록을 부분합으로 둔다
            seen_fx = collections.defaultdict(list)
            for e in r["events"]:
                if stage_regular(key, e[1]) and e[9] != "nf":
                    seen_fx[(e[1], e[8], e[3], e[4])].append(e[0])
            for (stg, rnd, h, a_), ids in seen_fx.items():
                if len(ids) > 1:
                    team_missing[str(h)] += 1
                    team_missing[str(a_)] += 1
                    anomalies.append([ids, None, "duplicate-fixture", [h, a_, rnd]])
            # 선발이 11명이 아닌 라인업: 그 구단 선수들의 기록은 빠진 사람이 있을 수 있어 부분합으로 둔다
            ev_by_id = {e[0]: e for e in r["events"]}
            for x in r["anomalies"]:
                if x[2] != "starters" or x[0] not in ev_by_id or not stage_regular(key, ev_by_id[x[0]][1]):
                    continue
                e = ev_by_id[x[0]]
                for side, tid in ((0, e[3]), (1, e[4])):
                    if x[3][side] != 11:
                        team_missing[str(tid)] += 1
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
        # 교체 투입 기록이 시즌 전체에 거의 없으면(선발만 실린 라인업) 교체·출전·시간은 확인할 수 없다
        tot_st = sum(v[0] for v in agg.values())
        tot_sb = sum(v[1] for v in agg.values())
        no_subs = tot_st > 0 and tot_sb / tot_st < 0.05
        if no_subs:
            for row in rows:
                for f in ("subs", "apps", "minutes"):
                    row[f] = None
                    row.pop(f + "_partial", None)
                    row["na"][f] = "nosrc"
                row.pop("minutes_partial", None)
                row["note"] = "출처 라인업에 교체 선수 기록이 없음(선발만 확인)"
        stage_rows = [[f"ss:{pid}", teams.get(tid, tid), stage, m if mm == 0 else None, s, b, a]
                      for (pid, tid, stage), (s, b, m, mm, a) in st_agg.items()]
        for (pid, tid, stage) in st_agg:
            if pid not in players:
                continue
        # 진행 중 = 기준일 이후로 잡힌 정규 경기가 남아 있음(연기·취소로 남은 경기는 진행 중으로 보지 않는다)
        in_prog = any(e[9] == "nf" and e[2] > int(datetime.datetime(2026, 12, 13).timestamp()) - 86400 for e in reg_events) \
            or season in ("2026/27",)
        sanity = dict(
            regular_finished=len(fin), with_lineups=len(withl), no_lineup=len(fin) - len(withl),
            starts_total=sum(v[0] for v in agg.values()), starts_expected=22 * len(withl),
            no_sub_data=no_subs,
            starter_anomalies=sum(1 for x in anomalies if x[2] == "starters"), duplicate_fixtures=sum(1 for x in anomalies if x[2] == "duplicate-fixture"),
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


SPECIAL = {"JPN1": "JPN1", "JPN2": "JPN2", "JPN3": "JPN2"}  # J2·J3 특별대회는 한 대회(지역 그룹)


def convert_special(key):
    """J리그 2026 특별대회(百年構想リーグ)는 정규 시즌과 섞지 않고 따로 저장한다.
    J2·J3는 한 대회라서 2026/27 정규 시즌 참가 구단으로 나눈다."""
    srcd = SRC / SPECIAL.get(key, "_")
    parts = sorted(srcd.glob("2026_특별__*.json")) if srcd.exists() else []
    if not parts:
        return None
    clubs = None
    if key in ("JPN2", "JPN3"):
        own = sorted((SRC / key).glob("2026-27__*.json"))
        if not own:
            return None  # 구단 구분 근거가 없으면 만들지 않는다
        clubs = set(json.loads(own[0].read_text(encoding="utf-8"))["teams"])
    st_agg = collections.defaultdict(lambda: [0, 0, 0, 0, 0])
    players, teams, stages, finished = {}, {}, {}, 0
    for p in parts:
        r = json.loads(p.read_text(encoding="utf-8"))
        players.update(r["players"]); teams.update(r["teams"])
        for sname, g in r["stages"].items():
            stages[sname] = g
        for e in r["events"]:
            if e[9] in ("ok", "unconfirmed") and (clubs is None or str(e[3]) in clubs or str(e[4]) in clubs):
                finished += 1
        for pid, tid, stage, s_, b, m, mm, a in r["rows"]:
            if clubs is not None and str(tid) not in clubs:
                continue
            t = st_agg[(str(pid), str(tid), stage)]
            for i, v in enumerate((s_, b, m, mm, a)):
                t[i] += v
    rows = [[f"ss:{pid}", teams.get(tid, tid), "2026 특별대회 · " + stage, m if mm == 0 else None, s_, b, a]
            for (pid, tid, stage), (s_, b, m, mm, a) in st_agg.items()]
    out = dict(league=key, season="2026 특별", stage="특별대회", status="complete", as_of=AS_OF,
               source=dict(name="SofaScore 경기별 라인업", ids=[p.stem.split("__")[1] for p in parts],
                           terms="SofaScore 내부 API. 공개 재배포 권한 미확인(사용자 승인 하에 수집)"),
               matches=dict(with_lineups=finished), stages=stages, stage_rows=rows,
               players={f"ss:{k}": [v[0], dob(v[1])] for k, v in players.items()})
    q = OUT / key / "2026_특별.json"
    q.parent.mkdir(parents=True, exist_ok=True)
    q.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    return len(rows)


if __name__ == "__main__":
    keys = sys.argv[1:] or [L["key"] for L in LEAGUES]
    for k in keys:
        for season, n, s in convert(k):
            print(k, season, n, "행", s)
        n = convert_special(k)
        if n is not None:
            print(k, "2026 특별", n, "행")
