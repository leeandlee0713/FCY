"""FBref 시즌 출전 표(X: 태그)와 SofaScore 기반 시즌 자료를 선수별로 대조한다.

선수 ID 체계가 달라 이름(악센트·대소문자·구두점 제거)으로 맞춘다. 같은 이름이 둘 이상이면 대조에서 뺀다.
결과는 raw/_crosscheck_fb.json(build가 화면에 쓰지 않음, 보고용)과 표준 출력.
"""
import json, pathlib, sys, collections, unicodedata, re

ROOT = pathlib.Path(__file__).resolve().parents[1]


def norm(s):
    s = unicodedata.normalize("NFKD", s or "").encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z ]", "", s).strip()


def season_of(slug):
    if "-" in slug:
        a, b = slug.split("-")
        return f"{a}/{b[2:]}"
    return slug


def main(files):
    fb = {}
    for f in files:
        fb.update(json.loads(pathlib.Path(f).read_text(encoding="utf-8"))["fb"])
    out = {}
    for k, v in fb.items():
        if not k.startswith("S#X:"):
            continue
        key, slug = v["tag"][2:].split("|")
        season = season_of(slug)
        p = ROOT / "raw" / key / f"{season.replace('/', '-')}.json"
        if not p.exists():
            continue
        ss = json.loads(p.read_text(encoding="utf-8"))
        a = collections.defaultdict(lambda: [0, 0, 0, 0])  # name → starts, subs, apps, minutes
        cnt_a = collections.Counter()
        for r in ss["rows"]:
            n = norm(r["name"])
            x = a[n]
            x[0] += r["starts"] or 0
            x[1] += r["subs"] or 0
            x[2] += r["apps"] or 0
            x[3] += r["minutes"] or 0
            cnt_a[(n, r["pid"])] += 1
        dup_a = collections.Counter(n for n, _ in cnt_a)
        b = collections.defaultdict(lambda: [0, 0, 0, 0])
        ids_b = collections.defaultdict(set)
        for fbid, name, tid, team, games, mins, starts, subs, *_ in v["pt"]:
            if not games:
                continue
            n = norm(name)
            ids_b[n].add(fbid)
            y = b[n]
            y[0] += starts or 0
            y[1] += subs or 0
            y[2] += games
            y[3] += mins or 0
        common = [n for n in a if n in b and dup_a[n] == 1 and len(ids_b[n]) == 1]
        eq = {f: sum(1 for n in common if a[n][i] == b[n][i]) for i, f in enumerate(["starts", "subs", "apps"])}
        md = [a[n][3] - b[n][3] for n in common]
        per_app = [(a[n][3] - b[n][3]) / a[n][2] for n in common if a[n][2]]
        res = dict(league=key, season=season, sofascore_players=len(a), fbref_players=len(b), matched=len(common),
                   only_sofascore=len([n for n in a if n not in b]), only_fbref=len([n for n in b if n not in a]),
                   equal=eq, minutes_diff_total=sum(md), minutes_diff_per_app_avg=round(sum(per_app) / len(per_app), 2) if per_app else None,
                   starts_total=[sum(x[0] for x in a.values()), sum(y[0] for y in b.values())],
                   mismatch_examples=[[n, a[n], b[n]] for n in common if a[n][:3] != b[n][:3]][:15])
        out[f"{key}|{season}"] = res
        print(json.dumps({k2: v2 for k2, v2 in res.items() if k2 != "mismatch_examples"}, ensure_ascii=False))
        for e in res["mismatch_examples"][:6]:
            print("   ", e)
    (ROOT / "raw" / "_crosscheck_fb.json").write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")


if __name__ == "__main__":
    main(sys.argv[1:])
