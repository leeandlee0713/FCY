"""FBref 시즌 출전 표(fbref_collector.js FB.stats 결과) → 표준 형식.

SofaScore가 요청을 막은 뒤 남은 리그·시즌을 FBref의 리그 시즌 'Playing Time' 표로 채운다.
- 표는 선수×구단 한 행(시즌 중 같은 리그 안 이적은 구단별로 나뉨): 출전(MP)·출전 분(Min)·선발(Starts)·교체 투입(Subs).
- 출전 시간은 FBref 기준(추가시간 제외, 경기당 최대 90). SofaScore 기준 시즌과 기준이 다르다.
- 정규 판정: 일정표(Scores & Fixtures)의 Round 값. 비어 있거나 'Regular Season'이면 정규,
  리그별로 승점이 이어지는 스플릿·그룹 라운드(SPLIT_REGULAR)도 정규로 본다.
- 표가 정규만 담는지는 선발 합계로 판정한다.
  A) 선발 합계 = 22 × 정규 종료 경기(보고서 있는 경기)          → 그대로 쓴다
  B) 선발 합계 = 22 × 전체 종료 경기(정규 외 포함)              → 정규 외 경기 보고서를 받아 빼야 함
     (경기 보고서 FB 수집이 있으면 빼고, 없으면 세 항목 conflict)
  X) 그 밖                                                     → 세 항목 conflict(N/A), 원인 기록
"""
import json, pathlib, sys, collections, re
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from leagues import BY_KEY, AS_OF  # noqa: E402

ROOT = pathlib.Path(__file__).resolve().parents[1]
SRC = ROOT / "raw" / "_fbref"

# 승점이 이어지는 스플릿·그룹 라운드(지시서 리그 형식에서 '정규 포함'인 리그)
SPLIT_REGULAR = {
    "SCO1": r"^(championship|relegation) round$",
    "AUT1": r"^(championship|relegation) round$",
    "DEN1": r"^(championship|relegation) round$",
    "SRB1": r"^(championship|relegation) (round|play-?offs?)$",
    "SUI1": r"^(championship|relegation) (round|group)$",
}


def season_of(key, slug):
    if "-" in slug:
        a, b = slug.split("-")
        return f"{a}/{b[2:]}"
    return slug


# 일정표 Round 이름이 정규 단계인 리그(베네수엘라: 1단계 풀리그 = 정규, 이후 결선 단계는 별도)
REGULAR_ROUND = {"VEN1": r"^first stage$"}
COMP = {}  # 리그 키 → FBref 대회 이름(일정표 Round 칸에 대회 이름만 있으면 정규)
INTER = re.compile(r"relegation/promotion", re.I)  # 1·2부 승강 PO는 다른 대회로 묶여 출전 표에 없음
NOT_PLAYED = re.compile(r"suspended|postponed|abandoned|cancel", re.I)


def is_regular(key, rnd):
    r = (rnd or "").strip()
    if r == "" or re.search(r"regular season", r, re.I) or r == COMP.get(key):
        return True
    if REGULAR_ROUND.get(key) and re.search(REGULAR_ROUND[key], r, re.I):
        return True
    pat = SPLIT_REGULAR.get(key)
    return bool(pat and re.search(pat, r, re.I))


def load(files):
    out = {}
    for f in files:
        d = json.loads(pathlib.Path(f).read_text(encoding="utf-8"))
        out.update(d.get("fb", d))
    return out


def sched_rows(sched):
    seen, rows = set(), []
    for r in sched:
        rnd, wk, date, home, away, score, url, notes = r
        if home in ("Home", "") or rnd == "Round":
            continue
        k = url or f"{date}|{home}|{away}"
        if k in seen:
            continue
        seen.add(k)
        rows.append(dict(round=rnd, wk=wk, date=date, home=home, away=away, score=score, url=url, notes=notes))
    return rows


def convert(item, reports):
    key, slug = item["tag"].split("|")
    season = season_of(key, slug)
    L = BY_KEY[key]
    if season not in L["seasons"]:
        return None
    # SofaScore 경기별 라인업 자료가 있는 시즌은 그쪽을 쓴다(경기 단위 단계 구분·추가시간 포함 분)
    if list((ROOT / "raw" / "_sofascore" / key).glob(f"{season.replace('/', '-')}__*.json")):
        return None
    t = item.get("title") or ""
    COMP[key] = re.sub(r"^\d{4}(-\d{4})?\s+|\s+Playing Time$", "", t).strip()
    sc = sched_rows(item["sched"])
    halted = [r for r in sc if r["score"] and NOT_PLAYED.search(r["notes"] or "")]
    for r in halted:
        r["score"] = None  # 중단·연기 경기는 종료 경기로 세지 않는다(출전 표에도 없음)
    # 몰수 경기(awarded): 경기 도중 중단 뒤 몰수면 출전자가 있고, 경기 자체가 없었으면 없다.
    # 출전 표 선발 합계가 어느 쪽과 맞는지로 판정한다(모두 포함 → 모두 제외 순).
    awarded = [r for r in sc if r["score"] and re.search(r"awarded", r["notes"] or "", re.I)]
    pt0 = [x for x in (item["pt"] or []) if x[4]]
    st0 = sum(x[6] or 0 for x in pt0)
    def _n(rows):
        return sum(1 for r in rows if r["score"] and is_regular(key, r["round"]))
    if awarded and st0 != 22 * _n(sc) and st0 == 22 * (_n(sc) - sum(1 for r in awarded if is_regular(key, r["round"]))):
        for r in awarded:
            r["score"] = None
        halted += awarded
    stages = collections.OrderedDict()
    for r in sc:
        g = stages.setdefault(r["round"] or "정규", dict(finished=0, other=0, regular=is_regular(key, r["round"])))
        g["finished" if r["score"] else "other"] += 1
    fin = [r for r in sc if r["score"]]
    reg = [r for r in fin if is_regular(key, r["round"])]
    non = [r for r in fin if not is_regular(key, r["round"])]
    pt = [x for x in (item["pt"] or []) if x[4]]  # 출전 1경기 이상
    st_tot = sum(x[6] or 0 for x in pt)
    sub_tot = sum(x[7] or 0 for x in pt)
    sub = {}
    need = []
    mode = None
    if st_tot == 22 * len(reg):
        mode = "A"
    elif non and st_tot == 22 * (len(reg) + len(inside := [r for r in non if not INTER.search(r["round"])])):
        # 출전 표가 정규 외 단계(같은 대회 안 그룹·PO)까지 담음 → 그 경기 보고서로 빼기
        got = [reports.get(f"{item['tag']}#{r['url'].split('/')[3]}") for r in inside if r["url"]]
        if all(g and g["status"] == "ok" for g in got) and len(got) == len(inside):
            mode = "B"
            for g in got:
                for pid, name, tid, team, start, mins in g["players"]:
                    s = sub.setdefault((pid, tid), [0, 0, 0, 0])
                    s[0] += 1
                    s[1] += start
                    s[2] += 1 - start
                    s[3] += mins or 0
        else:
            mode = f"B?(정규 외 {len(inside)}경기 보고서 미수집)"
            need = [r["url"] for r in inside if r["url"]]
    else:
        # 일정표가 일부 빠진 경우: 구단별 선발 합이 모두 11의 배수이고 구단 경기 수가 모두 같으면(완료 시즌) 출전 표를 그대로 쓴다
        tm = collections.Counter()
        for x in pt:
            tm[x[2]] += x[6] or 0
        g = {v // 11 for v in tm.values()} if all(v % 11 == 0 for v in tm.values()) else set()
        mode = None
        unplayed = any(not r["score"] and r not in halted for r in sc if is_regular(key, r["round"]))
        nt = len(tm)
        if len(g) == 1 and st_tot % 22 == 0 and st_tot // 22 > len(reg) and not unplayed and st_tot // 22 == nt * (nt - 1):
            mode = f"A*(일정표 {len(reg)}경기만 읽힘, 출전 표는 {len(tm)}개 구단 모두 {g.pop()}경기 × 선발 11명으로 일관)"
    if mode is None:
        mode = f"X(선발 합계 {st_tot}, 정규 종료 {len(reg)}경기×22={22 * len(reg)}, 전체 종료 {len(fin)}경기)"
    ok = mode in ("A", "B") or mode.startswith("A*")
    n_reg = st_tot // 22 if mode.startswith("A*") else len(reg)
    rows = []
    for fbid, name, tid, team, games, mins, starts, subs, unused, by, pos in pt:
        if mode == "B" and (fbid, tid) in sub:
            s = sub[(fbid, tid)]
            games -= s[0]
            starts = (starts or 0) - s[1]
            subs = (subs or 0) - s[2]
            mins = None if mins is None else mins - s[3]
            if games <= 0:
                continue
        row = dict(pid=f"fb:{fbid}", name=name, dob=None, birth_year=by, club=team, club_id=f"fb:{tid}", kind="club",
                   starts=starts if starts is not None else 0, subs=subs if subs is not None else 0, apps=games, minutes=mins, na={})
        if row["starts"] + row["subs"] != row["apps"]:
            row["na"]["apps"] = "conflict"
        if not ok:
            for f in ("starts", "subs", "apps", "minutes"):
                row[f] = None
                row["na"][f] = "conflict"
        rows.append(row)
    in_prog = season in ("2026/27",) or any(not r["score"] and r not in halted for r in sc if is_regular(key, r["round"]))
    out = dict(league=key, season=season, stage="정규", status="in_progress" if in_prog else "complete", as_of=AS_OF,
               source=dict(name="FBref 시즌 출전 표(Playing Time)", url=f"https://fbref.com/en/comps/{item['comp']}/{slug}/playingtime/",
                           retrieved=item["retrieved"][:10], ids=[f"fbref:{item['comp']}/{slug}"],
                           method="리그 시즌 Playing Time 표(선수×구단: 출전·분·선발·교체)를 그대로 사용. 일정표 라운드로 정규 경기 수를 세어 "
                                  "선발 합계 = 22 × 정규 경기인지 확인. 출전 시간은 FBref 기준(추가시간 제외). 판정: " + mode,
                           terms="Sports Reference 이용 조건: 공개 재배포 권한 미확인"),
               matches=dict(played=n_reg, scheduled=sum(1 for r in sc if is_regular(key, r["round"]))),
               population=dict(registered=None, basis="등록 명단 미수집: 출전자만 포함"),
               stages=stages,
               sanity=dict(regular_finished=n_reg, with_lineups=n_reg if ok else None, no_lineup=0,
                           starts_total=sum(r["starts"] or 0 for r in rows), starts_expected=22 * n_reg,
                           subs_total=sub_tot, method_check=[mode], nonreg_matches=len(non),
                           minutes_basis="FBref(추가시간 제외)"),
               anomalies=[[r["url"], None, "awarded" if "awarded" in (r["notes"] or "").lower() else "halted", r["notes"]] for r in halted], rows=rows, stage_rows=[])
    p = ROOT / "raw" / key / f"{season.replace('/', '-')}.json"
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    NEED.extend([item["tag"], u] for u in need)
    return key, season, len(rows), mode, {k: (v["finished"], v["other"], v["regular"]) for k, v in stages.items()}


NEED = []


def main(files):
    fb = load(files)
    reports = {k: v for k, v in fb.items() if not k.startswith("S#")}
    for k, v in sorted(fb.items()):
        if k.startswith("S#") and not v["tag"].startswith("X:"):
            r = convert(v, reports)
            if r:
                print(*r)
    pathlib.Path("/tmp/fb_need.json").write_text(json.dumps(NEED))
    print("정규 외 경기 보고서 필요:", len(NEED))


if __name__ == "__main__":
    main(sys.argv[1:])
