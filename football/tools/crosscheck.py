"""교차 검증: 경기별 라인업 합산(전 단계) ↔ SofaScore 시즌 통계 엔드포인트의 선수 합계.
두 값은 같은 공급사의 서로 다른 집계 경로다. 정규 단계만 쓰는 화면 값과 달리 여기서는 전 단계를 합해 비교한다.
결과: raw/_crosscheck.json, 보고서용 요약 출력."""
import json, pathlib, collections, sys
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from convert import stage_regular  # noqa: E402
ROOT = pathlib.Path(__file__).resolve().parents[1]
SRC = ROOT / "raw" / "_sofascore"
ST = ROOT / "raw" / "_sofascore_stats"


def main():
    res = {}
    for f in sorted(ST.glob("*/*.json")):
        key = f.parent.name
        ev = SRC / key / f.name
        if not ev.exists():
            continue
        st = json.loads(f.read_text())
        e = json.loads(ev.read_text())
        theirs = st["out"]
        best = None
        for mode in ("all", "regular"):
            mine = collections.defaultdict(lambda: [0, 0, 0, 0])
            for pid, tid, stage, s_, b_, m, mm, a_ in e["rows"]:
                if mode == "regular" and not stage_regular(key, stage):
                    continue
                x = mine[str(pid)]
                x[0] += a_; x[1] += s_; x[2] += m; x[3] += mm
            cmp = collections.Counter()
            diffs = []
            for pid in set(mine) | set(theirs):
                a = mine.get(pid)
                b = theirs.get(pid)
                if not a:
                    cmp["stats_only"] += 1; diffs.append([pid, None, b]); continue
                if not b:
                    cmp["events_only"] += 1; diffs.append([pid, a, None]); continue
                ok_app = a[0] == b[0]
                ok_st = a[1] == b[1]
                cmp["app_ok" if ok_app else "app_diff"] += 1
                cmp["start_ok" if ok_st else "start_diff"] += 1
                if b[2] is not None and a[3] == 0:
                    d = abs(a[2] - b[2])
                    cmp["min_exact" if d == 0 else ("min_within2" if d <= 2 else "min_diff")] += 1
                if not (ok_app and ok_st):
                    diffs.append([pid, a, b])
            if best is None or cmp["app_ok"] > best[1]["app_ok"]:
                best = (mode, cmp, diffs)
        mode, cmp, diffs = best
        res[f"{key}/{f.stem}"] = dict(mode=mode, cmp=dict(cmp), stats_err=st.get("err"), sample=diffs[:15])
    (ROOT / "raw" / "_crosscheck.json").write_text(json.dumps(res, ensure_ascii=False, indent=0))
    for k, v in res.items():
        print(k, v["mode"], v["cmp"], v["stats_err"] or "")


if __name__ == "__main__":
    main()
