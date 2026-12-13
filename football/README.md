# 풋볼 컬러스 (39개 리그 선수 출전 기록)

해외 39개 남자 성인 국내 리그(A 7, B 32)의 최근 5시즌 선수별 **출전시간·선발·교체 투입**을 모은 정적 사이트다.
K리그 컬러스(`../kleague/`)와 같은 BLACK & NEON 결을 쓰고, 상단 메뉴에서 서로 오간다. 빌드 없이 정적 파일만으로 동작한다.

## 화면과 주소

- `#/` 39개 리그 카드. 카드의 다섯 칸은 시즌별 세 항목 확보 비율이다.
- `#/l/ENG1?s=1` 리그·시즌 선수 표. 정렬, 검색, 100명씩 더 보기. 시즌 탭과 상단 리그 선택으로 바꾼다.
- `#/p/ENG1/ss:973556?w=3` 선수 이력. 최근 1~5시즌 구간 합계, 시즌별 행, 시즌 중 이적의 구단별 행, 다른 대상 리그 기록, 정규 외 단계(PO).
- `#/coverage` 195칸 확보표. `#/sources` 정의와 N/A 사유.
- N/A를 누르면 사유와 확인된 부분합이 보인다.

## 자료 흐름과 재실행

```
www.sofascore.com 페이지 안에서 tools/collector.js 실행 (브라우저)  →  FCY.take() 출력
python3 football/tools/ingest_all.py <출력 파일>      # raw/_sofascore/<KEY>/<시즌>__<대회>-<시즌ID>.json
python3 football/tools/convert.py [KEY...]           # 단계 구분 → raw/<KEY>/<시즌>.json (표준 형식)
python3 football/tools/crosscheck.py                 # 같은 공급사 시즌 통계와 대조 → raw/_crosscheck.json
python3 football/tools/build.py                      # 검증 → data/index.json, data/lg/*.json, data/px/*.json, COVERAGE.md
python3 football/tools/test_build.py                 # 검증 규칙 예시 테스트
node football/tools/test_app.cjs                     # 화면 집계 규칙 테스트
python3 football/tools/leagues.py football/tools/leagues-39.json   # 39개·195칸 대상 목록 검사
```

- 리그·시즌 ID는 `tools/sofascore_map.py`. 수집은 대회 시즌 단위로 독립 실행되고, 끝난 칸부터 저장되므로 중단 후 남은 칸만 다시 돌리면 된다.
- 수집 방식: 대회 시즌의 종료 경기 전부(`events/last`)에서 경기별 `lineups`를 읽는다. 선발 = `substitute:false`, 교체 투입 = 벤치에서 실제로 들어간 선수(분이 없으면 `incidents`의 교체 기록으로 확정), 출전 분 = 경기별 `minutesPlayed`. 0분 투입도 1회로 센다.
- 정규 단계: 라운드명이 있는 컵 방식 경기(결승·PO 등)와 리그별 PO 단계(벨기에·그리스)는 정규 합계에서 빼고 `stage_rows`로 따로 보존한다. 승점이 이어지는 스플릿·그룹 라운드는 정규에 넣는다. 규칙은 `tools/convert.py`의 `STAGE_RULES`.
- 경기당 양 팀 선발 11명, 선발 합계 = 22 × 라인업 확인 경기 수, 총출전 = 선발 + 교체를 검사한다.

## 결측 원칙

- 저장은 `null`, 화면은 N/A. 0은 출처가 실제 0으로 확인한 값만.
- 경기별 분이 하나라도 빠진 선수의 시즌 분은 N/A(부분합 표시). 라인업이 없는 경기가 있는 구단의 선수는 세 항목 모두 부분합.
- 등록 명단은 수집하지 않았다. 모집단은 '실제로 출전한 선수'이며, 확인된 미출전 등록 선수는 포함되지 않는다. 그래서 어느 칸도 '전수 완료'로 표시하지 않는다.
- SofaScore 자료는 내부 API이며 공개 재배포 권한이 확인되지 않았다. 공개 배포 전에 사용자 판단이 필요하다.
