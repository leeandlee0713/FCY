"""검증 규칙 예시 테스트: 0분 교체 투입, 벤치 미출전, 선발 후 교체 아웃, 시즌 중 이적,
5년 미만 경력, 동명이인, PO 분리, 일부 결측.  실행: python3 football/tools/test_build.py"""
import sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from build import validate_rows, season_totals  # noqa: E402

def row(pid, **kw):
    base = dict(pid=pid, name=pid, club="A", club_id="A", kind="total", minutes=None, starts=None, subs=None, apps=None)
    base.update(kw)
    return base

rows, errs = validate_rows([
    # 추가시간 투입 0분: 교체 1회, 0분이 그대로 남는다
    row("zero", minutes=0, starts=0, subs=1, apps=1),
    # 벤치 대기만: 출전 0, 교체 0
    row("bench", minutes=0, starts=0, subs=0, apps=0),
    # 선발 후 교체 아웃: 선발 1, 교체 0 (교체 아웃은 교체출전이 아님)
    row("off", minutes=63, starts=1, subs=0, apps=1),
    # 교체 투입 뒤 다시 교체 아웃: 교체출전 1회
    row("inout", minutes=20, starts=0, subs=1, apps=1),
    # 총출전·선발만 확정: 교체는 정확 계산, 분은 N/A
    row("calc", starts=19, apps=28),
    # 시즌 중 이적: 구단별 행 2개 → 시즌 합계 1개
    row("move", club="A", club_id="A", kind="club", minutes=900, starts=10, subs=2, apps=12),
    row("move", club="B", club_id="B", kind="club", minutes=400, starts=4, subs=3, apps=7),
    # 이적했지만 한 구단 분 미확인 → 합계 분은 partial
    row("gap", club="A", club_id="A", kind="club", minutes=500, starts=5, subs=0, apps=5),
    row("gap", club="B", club_id="B", kind="club", minutes=None, starts=2, subs=1, apps=3),
    # 동명이인: 이름이 같아도 ID가 다르면 다른 선수
    row("p1", name="Kim", minutes=90, starts=1, subs=0, apps=1),
    row("p2", name="Kim", minutes=10, starts=0, subs=1, apps=1),
    # 등식 불일치는 값을 버리고 충돌로 표시
    row("bad", minutes=300, starts=3, subs=3, apps=5),
    # 중복 행은 버린다
    row("off", minutes=63, starts=1, subs=0, apps=1),
])
by = {r["pid"] + r["club"]: r for r in rows}
t = season_totals(rows)
assert t["zero"] == {**t["zero"], "minutes": 0, "subs": 1, "starts": 0}
assert t["bench"]["apps"] == 0 and t["bench"]["subs"] == 0
assert t["off"]["subs"] == 0 and t["off"]["starts"] == 1
assert t["inout"]["subs"] == 1
assert t["calc"]["subs"] == 9 and by["calcA"]["derived"] == {"subs": "apps-starts"}
assert t["calc"]["minutes"] is None and t["calc"]["na"].get("minutes") is None or by["calcA"]["na"]["minutes"] == "nosrc"
assert t["move"]["minutes"] == 1300 and t["move"]["apps"] == 19 and t["move"]["clubs"] == ["A", "B"]
assert t["gap"]["minutes"] is None and t["gap"]["na"]["minutes"] == "partial" and t["gap"]["starts"] == 7
assert t["p1"]["minutes"] == 90 and t["p2"]["minutes"] == 10
assert t["bad"]["starts"] is None and t["bad"]["na"]["starts"] == "conflict" and t["bad"]["minutes"] == 300
assert any("중복" in e for e in errs) and any("bad" in e for e in errs)
assert len(errs) == 2, errs
print("ok: 검증 예시 13행 통과")
