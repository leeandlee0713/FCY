"""브라우저 출력 {ev:{tag:경기집계}, st:{tag:시즌통계}} → raw/_sofascore, raw/_sofascore_stats. 저장한 태그를 출력한다."""
import json, pathlib, sys, re
ROOT = pathlib.Path(__file__).resolve().parents[1]
saved = []
for f in sys.argv[1:]:
    raw = pathlib.Path(f).read_text(encoding="utf-8")
    obj = json.loads(raw, strict=False)
    if isinstance(obj, list):  # 도구 결과 파일 [{"text": "..."}]
        s, _ = json.JSONDecoder(strict=False).raw_decode(obj[0]["text"])
        s = re.sub(r"x{1000,}$", "", s)
        obj = json.loads(s, strict=False)
    elif isinstance(obj, str):
        obj = json.loads(re.sub(r"x{1000,}$", "", obj), strict=False)
    for sub, base in (("ev", "_sofascore"), ("st", "_sofascore_stats")):
        for tag, v in (obj.get(sub) or {}).items():
            if v is None or "__" not in tag:
                continue
            key, rest = tag.split("|", 1)
            b2 = "_sofascore_s2" if sub == "ev" and isinstance(v, dict) and v.get("kind") == "stats" else base
            p = ROOT / "raw" / b2 / key / (rest + ".json")
            p.parent.mkdir(parents=True, exist_ok=True)
            p.write_text(json.dumps(v, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
            saved.append(sub + ":" + tag)
print(json.dumps(saved, ensure_ascii=False))
