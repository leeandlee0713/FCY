# HEYJUN Korean

외국인 대상 한국어 강사 이혜준의 1인 교육 사이트. 무료 학습 자료·한글 게임·커뮤니티로 방문자를 모으고 1:1 수업 신청으로 잇는다.
빌드 없는 정적 사이트다. 저장소 루트에서 `python3 -m http.server 8000`을 띄우고 `http://localhost:8000/heyjun/`을 연다.

## 두 가지 동작 방식

| | 실제 운영 (기본) | 데모 모드 |
|---|---|---|
| 조건 | `js/config.js`에 Supabase URL·publishable key가 있음 | 주소 끝에 `?demo=1`을 붙이거나 `js/config.js`를 비움 |
| 저장 | Supabase (로그인·Postgres·파일 저장소) | 이 브라우저에만 (localStorage, IndexedDB) |
| 권한 | 서버의 RLS·저장소 정책이 강제 | 화면과 브라우저 코드에서만 흉내 |
| 표시 | 일반 화면 | 화면 맨 위에 「데모 모드」 띠, 로그인 화면에 예시 계정 |

데모 모드의 권한은 보안 장치가 아니다. 역할별 화면을 미리 보는 용도로만 쓴다.

## Supabase

프로젝트 「HEYJUN Korean」(ref `reccmjdcnmpqkplagiiz`, 서울 리전)에 연결되어 있다. `supabase/schema.sql`과 `supabase/seed.sql`이 적용된 상태다.
새 프로젝트로 옮길 때는 SQL Editor에서 두 파일을 차례로 실행하고 `js/config.js`의 URL과 publishable key를 바꾼다. service_role 키는 넣지 않는다.

- 강사 계정: `private.admin_emails`에 등록된 이메일(schema.sql 참고)로 회원가입하고 인증 메일의 링크를 누르면 자동으로 강사(관리자)가 된다. 관리자 계정을 따로 만들지 않는다.
- Supabase 대시보드 Authentication → URL Configuration의 Site URL을 사이트 주소(`https://leeandlee0713.github.io/FCY/heyjun/`)로 맞춰야 인증 메일의 링크가 사이트로 돌아온다.
- 기본 메일 발송은 시간당 몇 통으로 제한된다. 가입자가 늘면 Supabase에 SMTP(메일 발송 서비스)를 연결한다.

## 역할과 권한

| | 방문자 | 회원 | 학생 | 강사 |
|---|---|---|---|---|
| 학습실·커뮤니티 읽기, 게임, 수업 신청 | ○ | ○ | ○ | ○ |
| 커뮤니티 글·댓글 쓰기, 신고, 게임 기록 계정 저장 | | ○ | ○ | ○ |
| 본인 수업실(수업자료 1~3, 파일) 보기 | | | ○ | ○ |
| 학생·수업자료·학습 자료·신청·신고·강사 소개 관리 | | | | ○ |

학생은 강사가 「관리 → 학생 · 수업실」에서 학생을 만들고 그 학생이 가입한 이메일을 연결하면 생긴다.
수업자료 파일은 `lesson-files` 저장소의 `<학생 id>/<자료 번호>/` 아래에 들어가고, 강사와 해당 학생만 내려받을 수 있다.

## 파일

- `index.html`, `css/style.css` — 뼈대와 디자인 토큰(색·폰트·간격·모서리는 `:root`에서 고친다)
- `js/app.js` 메뉴와 화면 전환 · `js/views.js` 화면 · `js/admin.js` 강사 관리 화면 · `js/games.js` 게임 3종
- `js/content.js` — 예시 학습 자료와 게임 문제(여기서 검수·교체)
- `js/store-local.js` 데모 저장소 · `js/store-supabase.js` 실제 저장소 · `js/store.js` 둘 중 선택
- `supabase/schema.sql` 테이블·권한 · `supabase/seed.sql` 예시 자료(`node supabase/make-seed.mjs`로 다시 만든다)

## 검증

```bash
node --test heyjun/tests/hangul.test.mjs
```

한글 조합과 게임 문제 형식을 확인한다.

```bash
node heyjun/tests/flows.cjs
```

```bash
node heyjun/tests/games.cjs
```

로컬 서버를 띄운 상태에서 Playwright로 역할별 접근, 자료 등록·수정·삭제, 커뮤니티, 신청, 게임 완주를 확인한다(데모 저장소 기준, `?demo=1`).

`tests/live.cjs`는 같은 흐름을 실서버에서 확인한다. 인증된 테스트 계정 4개가 필요하며 파일 머리말에 적혀 있다.

`tests/rls.sql`은 빈 로컬 Postgres에 `schema.sql`을 올리고 방문자·회원·학생 A/B·강사 권한 40가지를 확인한다. heyjun 폴더에서 `psql -f tests/rls.sql`로 실행한다.

## 아직 채워야 하는 것

강사 사진·소개 문장·경력·교육 철학·수업 방식과 수업료·후기·문의 정보는 「입력 대기」로 표시된다. 강사가 「관리 → 강사 소개 · 운영 정보」에서 입력한다.
학습 자료 8편과 데모 커뮤니티 글은 「예시」로 표시되며 관리 화면에서 고치거나 지운다.
게임 그림은 기기의 이모지를 쓴다. 블록 조립의 선택적 음성 힌트만 브라우저 한국어 음성을 사용한다. 문장 만들기는 음성 설치 없이 실행된다.


## 2026-11 수정: 게임·동화책·이메일 인증

- `js/content.js`: 짝 맞추기/블록 조립의 Beginner, Intermediate, Advanced 어휘 각 10개 이상, 문장 만들기 12문제. 한 판은 무작위 10문제. 이전 `#/games/listen` 링크도 문장 만들기로 열린다.
- 짝 맞추기/블록 기록은 기존처럼 각 게임의 모든 레벨을 합산해 회원 DB에 저장한다. 새 문장 만들기 기록은 이 브라우저의 localStorage에 계정 ID별로 분리 저장한다(비회원은 별도 키). 기존 듣기 기록을 덮어쓰지 않으며 다른 기기로 동기화하지 않는다. 화면에 이 범위를 표시한다.
- 학습실은 문법/표현/동화책. 동화책이 없을 때 학습용 창작 예시 원본을 제공한다. 강사는 원본을 수정·저장해 본인 자료로 등록한 후 수정/삭제할 수 있다. 일반 자료와 같은 작성 양식에서 동화 본문을 `한국어 | English` 줄 단위로 작성한다.
- 기존 운영 DB의 category CHECK를 변경하지 않고 호환되도록 `js/resources.js`에서 동화책을 `category=expression`, `examples[0]._heyjun_kind=storybook_v1` 표식으로 직렬화한다. 화면/관리에서는 storybook으로 복원한다. 원래 문법/표현 자료는 변경하지 않는다. 기존 resources RLS가 그대로 쓰기·공개 권한을 검사한다. 이 방식에는 DB 관리자 설정이나 마이그레이션이 필요 없다.
- `js/auth.js`의 복귀 주소는 실제 GitHub Pages 경로로 고정했다. `#/verify`에서 메일 재발송 및 복사한 원본 인증 링크를 Supabase `verifyOtp`로 확인할 수 있다. 다른 프로젝트/비밀번호 재설정 링크는 거절하고 링크를 저장하거나 그 주소로 이동하지 않는다. 인증 완료 시 Supabase 세션으로 로그인한다. 관리자 승격은 기존 서버 트리거가 인증된 `hyejunlee23@gmail.com`에만 적용한다. 프런트엔드에서 역할을 부여하지 않는다.

### 인증 서버에 남아 있는 설정

2026-11-16 실서버의 가짜 만료 토큰 진단 요청은 HTTP 303과 `http://localhost:3000` 복귀 주소를 반환했다. 배포 주소를 redirect_to로 지정해도 같았다. 현재 연결된 Supabase 계정에는 HEYJUN 프로젝트 권한이 없으며 FCY MAP 프로젝트만 보인다. 따라서 서버 설정을 변경했다고 주장할 수 없다.

HEYJUN 프로젝트 소유자가 Authentication → URL Configuration에서 다음 **두 항목**을 설정해야 메일 링크 클릭만으로 복귀한다:

- Site URL: `https://leeandlee0713.github.io/FCY/heyjun/`
- Redirect URLs: `https://leeandlee0713.github.io/FCY/heyjun/`

[설정 화면](https://supabase.com/dashboard/project/reccmjdcnmpqkplagiiz/auth/url-configuration)

그 전에도 사이트의 **이메일 인증 도움** 화면에서 메일의 링크 주소를 복사해 인증 요청을 보낼 수 있다. 이미 링크를 눌렀다면 인증 자체는 끝났을 수 있으므로 먼저 로그인하고, 만료 오류가 나면 재발송한다. 실제 Gmail 수신과 유효한 링크로 완료하는 전체 과정은 해당 메일함 접근 없이 검증할 수 없다.

### 추가 검증

```bash
node --test heyjun/tests/*.test.mjs
node heyjun/tests/games.cjs
node heyjun/tests/flows.cjs
node heyjun/tests/revision.cjs
```

Playwright와 Chromium이 필요하다. `CHROMIUM_PATH`로 브라우저 경로를 지정할 수 있다. 게임 검증은 7개 게임/레벨 조합 70문제 완주, 터치·드래그, 오답·정답, 결과·재시작을 확인한다. revision 검증은 동화책 CRUD(데모), 390/768/1440px 화면, 실제 인증 서버의 무효 토큰 거절 및 만료 콜백 처리를 확인한다. 데모 권한 검증 결과는 운영 DB의 계정별 RLS 검증을 대신하지 않는다.

### 2026-11-17 초급·중급 난이도 조정

- 짝맞추기 초급: 익숙한 1~2글자 단어, 첫 5문제 그림 2개 → 이후 3개.
- 짝맞추기 중급: 초급과 겹치지 않는 2~3글자 단어 12개. 동물/의류/음식별 네 그림을 함께 제시하여 같은 주제 안에서 뜻을 구별한다.
- 블록 초급: 받침 없는 1~2글자, 필요한 블록만 제공한다.
- 블록 중급: 받침이 있는 2~3글자 단어 12개(거북이·운동화·달걀 등), 여분 블록 3개를 제공한다. 모든 중급 단어는 초급 단어보다 조립할 블록 수가 많다.
- 고급 어휘와 선택지·여분 블록 규칙은 유지한다. 시작 화면에서 각 레벨의 차이를 한국어·영어로 안내한다.

### 2026-11-21 개인 수업실 학습 자료

강사 로그인 → **1:1 수업 → 학생 이름 → 새 자료 작성**에서 학생 전용 자료를 등록한다. 카테고리는 **수업내용 / 일기 / 대화**이며 개인 수업실에는 학습 수준 입력·필터·저장 필드가 없다. 공개 학습실의 수준 기능은 유지한다.

- 학습실과 같은 카테고리 버튼·검색·자료 개수·카드 목록을 제공한다. 상세 화면은 설명 → 예문 → 연습 순서다.
- 기존 수업자료 1~3의 파일·이미지·링크는 목록 아래에 보존한다.
- **학생에게 표시**를 해제하면 강사만 보는 초안으로 저장된다. 표시하더라도 해당 학생과 강사만 볼 수 있고 공개 학습실에는 올라가지 않는다. 등록·수정·삭제는 강사만 한다.
- 저장소는 `public.classroom_notes`. 학생 삭제 시 해당 자료도 삭제된다. URL뿐 아니라 Postgres RLS가 학생별 읽기·강사 전용 쓰기 권한을 검사한다.
- 기존 DB에는 `supabase/migrations/20261121131554_classroom_notes.sql`을 한 번 적용한다(현재 HEYJUN 운영 DB 적용 완료). 새 설치용 `schema.sql`에도 동일 정의가 포함되어 있으므로 새 설치에서 두 파일을 중복 적용하지 않는다.
- `js/classroom-notes.js`가 목록, `views.js`의 공통 자료 편집·상세 화면이 작성/읽기를 담당한다. 개인 자료 URL은 `#/lessons/<student-id>/notes/<note-id>`이다.

검증: `node heyjun/tests/classroom.cjs`는 데모 저장소에서 세 카테고리 CRUD, 검색, 연습, 재접속, 초안 숨김, 역할별 화면, 직접 URL 차단, 오류 상태, 390/768/1440px 화면을 확인한다. `tests/classroom-rls.sql`은 실제 DB에서 격리된 임시 데이터로 강사 CRUD·학생 A/B 격리·일반 회원/방문자 거절·초안 숨김·학생 쓰기 거절을 확인하고 전부 롤백한다. SQL 도구에서는 파일 전체를 하나의 요청으로 실행한다. psql에서는 `psql -v ON_ERROR_STOP=1 -f tests/classroom-rls.sql`로 실행한다.

DB advisor에 새 테이블 관련 경고는 없었다. 기존 [강사 확인이 있는 계정 연결 RPC 경고](https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable)와 [유출 비밀번호 검사 미설정 경고](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection)는 이번 변경 범위 밖이며 변경하지 않았다.

### 개인 수업실 대화 읽기 디자인

`대화` 카테고리의 상세 화면은 동화책처럼 왼쪽 세이지색 선, 굵은 한국어 대사, 아래 영어 번역을 문장별로 배치한다. 작성 화면의 `대화 내용`에 한 줄씩 `화자: 한국어 | Speaker: English`로 입력한다. 대화 상황과 연습은 선택 입력이며, 내용이 없으면 상세 화면에서 해당 영역을 생략한다. 기존 설명·예문·연습 데이터와 학생별 권한은 유지한다. 수업내용·일기·공개 학습실 화면은 기존 형태를 유지한다.

### 기존 ‘수업자료 2 — 대화’에도 적용

개인 수업실의 기존 수업자료 1~3 중 제목에 `대화`, `conversation`, `dialogue`가 있는 자료는 `js/material-dialogue.js`에서 설명을 대사별로 표시한다. 흰 카드 대신 크림 배경 위 세이지 세로선·굵은 대사·문장 간 여백을 적용한다. `자기소개`처럼 화자가 없는 첫 줄 뒤에 화자 대사가 이어지면 주제 제목으로 표시한다. 번역은 `한국어 | English` 또는 한국어 바로 다음의 영어 줄을 아래에 표시한다. 원문에 없는 번역을 생성하지 않는다. 기존 설명 원본과 첨부파일은 변경하지 않는다.

`node heyjun/tests/material-dialogue.cjs`는 새 notes 페이지가 아니라 기존 **#mat-2**를 직접 편집해 저장·재접속·학생 보기·반응형·원문 보존을 검증한다. 실제 배포 주소 검증은 `HEYJUN_BASE=https://leeandlee0713.github.io/FCY/heyjun/`을 붙인다(데모 저장소만 사용).

### 학생별 수업진도

강사는 **1:1 수업 → 학생 이름 → 수업진도 → 진도 추가**에서 수업 한 회를 기록한다. 수업일(한국 시간), 상태, 수업 내용은 필수다. 수업 자료 링크, 숙제 유형과 내용, 메모, 질문은 선택 사항이다. 수업 제목을 누르면 등록한 링크가 열린다. **수정**에서 기록을 변경하거나 삭제할 수 있다.

- 저장한 기록은 강사와 해당 학생에게만 보인다. 학생은 조회만 할 수 있다. 날짜가 최신인 수업부터 표시하며 기간과 상태로 필터링하거나 검색할 수 있다.
- 주소는 `#/lessons/<student-id>?cat=progress`다. 구글 시트에서는 양식만 참고했다. 학생별 기록은 `public.lesson_progress`에 저장되며 수업실을 삭제하면 함께 삭제된다.
- 기존 설치에는 `supabase/migrations/20261219071028_lesson_progress.sql`을 한 번 적용한다. 운영 DB에는 적용했다. 새 설치는 `schema.sql`에 포함돼 있다.
- `node heyjun/tests/progress.cjs`로 데모 화면을 검증한다. `tests/classroom-rls.sql`은 진도와 수업자료의 학생별 접근 및 쓰기 권한을 검사한 뒤 테스트 데이터를 롤백한다.

### 수업내용정리 (Gemini)

학생 수업실의 **수업내용정리 Lesson Summary** 탭(`#/lessons/<student-id>?cat=summary`)에서 수업 원고를 올리면 Gemini가 일차(파일)별로 **① 핵심 문법 및 문형 ② 주제별 어휘 및 표현(표) ③ 실전 예문 및 회화 ④ 표현 노트** 4개 섹션으로 정리한다.

- 원고 불러오기: **파일**(`.txt` `.md` `.docx` `.pdf` 여러 개), **폴더**(하위 폴더 포함, 숨김 파일 제외), 끌어다 놓기, **붙여넣기**. 목록은 파일명순(숫자 크기순)·수정일순으로 정렬하고 하나씩 뺄 수 있다. 텍스트는 UTF-8이 깨지면 EUC-KR로 다시 읽는다. `.docx`는 브라우저에서 본문만 꺼내고, `.pdf`는 Gemini에 파일 그대로 보낸다(15MB까지). 외부 라이브러리는 쓰지 않는다.
- 작은 텍스트 파일은 약 24,000자씩 묶어 한 번에 요청하고 각 파일 앞에 `[파일: 이름]`과 `---`를 넣어 파일별 일차로 나뉘게 한다. PDF는 파일마다 한 번 요청한다. 일부가 실패해도 나머지 결과는 남기고 실패한 파일을 표시한다.
- 결과는 먼저 **미리보기**로 보이고 **저장**해야 보관된다. 저장본은 **수정**(문법·예문·노트는 빈 줄로 항목 구분, 어휘는 `주제 | 한국어 | 뜻 | 참고`), **마크다운 복사**, **인쇄·PDF**, **삭제**를 지원한다. 원본 파일은 저장하지 않는다.
- 저장소는 `public.lesson_summaries`(수업실마다 여러 개, `days`는 JSON). 강사와 **해당 수업실 학생**이 읽고 만들고 고치고 지울 수 있다. 다른 학생·회원·방문자는 읽을 수 없다. 작성자·작성 시각·수업실은 서버 트리거가 정해 바꿀 수 없다. 수업실을 지우면 함께 지워진다.
- 기존 설치에는 `supabase/migrations/20261219074513_lesson_summaries.sql`을 한 번 적용한다. 새 설치는 `schema.sql`에 포함돼 있다. 표가 없으면 화면에 안내가 뜨고 정리·복사·인쇄만 된다.

**Gemini 모델과 키**

- 모델은 `js/config.js`의 `GEMINI_MODEL`(기본 `gemini-3.8-flash`)과 `GEMINI_MODELS` 목록에서 정한다. 사용자는 화면의 **Gemini 설정**에서 바꿀 수 있다(예: `gemini-3.5-flash-lite`).
- 호출은 `https://generativelanguage.googleapis.com/v1beta/models/<모델>:generateContent`에 `x-goog-api-key` 헤더로 보내고, `responseMimeType: application/json` + `responseSchema`로 고정 구조를 받는다(`js/gemini-summary.js`).
- 기본(`GEMINI_PROXY = false`): 사이트 코드에는 키가 없다. 각 사용자가 **Gemini 설정**에 입력한 키를 이 브라우저 localStorage에 **계정별로** 저장해 호출한다. 공용 컴퓨터에서는 **키 삭제**를 누른다.
- 서버 키로 바꾸려면(학생이 키 없이 쓰게 하려면) `supabase/functions/lesson-summary`를 배포한다. 이 함수는 로그인한 강사·학생만 받고, 서버 시크릿 `GEMINI_API_KEY`로 Gemini를 부른다.

```bash
supabase secrets set GEMINI_API_KEY=발급받은_키 --project-ref reccmjdcnmpqkplagiiz
```

```bash
supabase functions deploy lesson-summary --project-ref reccmjdcnmpqkplagiiz
```

  배포 후 `js/config.js`의 `GEMINI_PROXY`를 `true`로 바꿔 푸시한다.

검증:

```bash
node --test heyjun/tests/summary.test.mjs
```

```bash
node heyjun/tests/summary.cjs
```

`summary.test.mjs`는 형식 변환·마크다운·docx/EUC-KR 읽기·묶음·Gemini 요청 모양과 오류 문구를, `summary.cjs`는 데모 저장소에서 Gemini 응답을 가짜로 바꿔 탭·키 설정·파일/폴더/끌어다 놓기/붙여넣기·정렬·미리보기·저장·수정·복사·인쇄·권한·390~1440px 화면을 확인한다. `tests/classroom-rls.sql`에 정리본의 학생 A/B 격리, 학생 본인 수업실 쓰기 허용, 다른 수업실·회원 쓰기 거절, 작성자 위조 방지 검사를 더했다.
