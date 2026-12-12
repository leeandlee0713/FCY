# -*- coding: utf-8 -*-
"""K리그1 2026 원자료.

출처
- 순위·득점·도움·팀 점유율·팀 기대득점(np-xG)·선수 xG·부가기록·ADIDAS POINT·등록 프로필:
  K리그 데이터 포털(portal.kleague.com), 2026-12-11 조회
- 시즌 개요·감독·실좌석: 나무위키 '하나은행 K리그1 2026'과 각 경기장 문서
- 평균 관중: K리그 공식 관중 기록(kleague.com/record/audience.do), 정규 라운드 228경기 기준
- 연봉: 한국프로축구연맹 2025시즌 연봉 공식 공지(kleague.com news seq=93936). portal/pay_2025.csv의 원문 지출액을 우선 적용한다.
- 선수 행의 추가지표(min·rt 등)는 예전 수집분이다. 포털 기록이 붙는 선수는 포털 값이 우선한다.

선수 행 형식
  no|역할|한글이름|영문|국적|출생|선발|교체|득점|도움|추가지표
  - 출생: YYYY-MM-DD(문서 확인) 또는 YYYY~(공개 프로필 참고 추정, 검증 필요)
  - 선발/교체가 '~'이면 공개 출전 기록을 확보하지 못해 모델이 출전 시간을 추정한다
  - 추가지표 키: min 출전시간, rt 평점, xg, xa, cc 찬스메이킹, bcc 빅찬스메이킹,
    sh 슈팅/90, sot 유효슈팅/90, box 박스 터치/90, drb 드리블 성공/90, acp 정확한 패스/90,
    lb 정확한 롱볼/90, tkl 태클/90, int 인터셉트/90, clr 걷어내기/90, blk 블록/90,
    rec 볼 회수/90, dc 수비 기여/90, cs 클린시트, svp 선방률, spg 선방/90, gp 실점 방지,
    yc 경고, rc 퇴장, own 원소속, left 시즌 중 이적, loan 임대 정보
"""

TEAMS = [
  # id, 한글, 약칭, 영문, 연고, 경기장, 수용, 감독, 창단, 운영형태, 색, 순위, 경기, 승, 무, 패, 득, 실, 승점, np-xG(포털), 점유율(포털), 90분당 np-xG, 2025 연봉총액(억, 출처구분), 평균관중(공식)
  dict(id="SEO", ko="FC서울", short="서울", en="FC Seoul", city="서울", stadium="서울월드컵경기장", cap=66704, manager="김기동", founded=1983, owner="기업(GS)", color="#ff4d5e",
       rank=1, p=38, w=22, d=8, l=8, gf=68, ga=34, pts=74, xg=58.92, poss=55.81, xg90=1.37, pay=153.0, paySrc="official-2025", payNote="2025 연봉 총액 153.0억원(연맹 공식 공지)", att=21352, attSrc="official"),
  dict(id="DJN", ko="대전하나시티즌", short="대전", en="Daejeon Hana Citizen", city="대전", stadium="대전월드컵경기장", cap=40903, manager="황선홍", founded=1997, owner="기업(하나금융)", color="#b18cff",
       rank=2, p=38, w=16, d=11, l=11, gf=62, ga=47, pts=59, xg=51.65, poss=51.51, xg90=1.21, pay=199.3, paySrc="official-2025", payNote="2025 연봉 총액 199.3억원(연맹 공식 공지)", att=7920, attSrc="official"),
  dict(id="ULS", ko="울산HD", short="울산", en="Ulsan HD", city="울산", stadium="울산문수축구경기장", cap=37119, manager="김현석", founded=1983, owner="기업(HD현대)", color="#3da5ff",
       rank=3, p=38, w=17, d=6, l=15, gf=59, ga=56, pts=57, xg=56.32, poss=47.52, xg90=1.32, pay=206.5, paySrc="official-2025", payNote="2025 연봉 총액 206.5억원(연맹 공식 공지)", att=11675, attSrc="official"),
  dict(id="GWN", ko="강원FC", short="강원", en="Gangwon FC", city="강원", stadium="강릉하이원아레나", cap=21416, manager="정경호", founded=2008, owner="도민구단", color="#ff9a3d",
       rank=4, p=38, w=13, d=16, l=9, gf=50, ga=39, pts=55, xg=43.91, poss=52.1, xg90=1.03, pay=92.6, paySrc="official-2025", payNote="2025 연봉 총액 92.6억원(연맹 공식 공지)", att=5825, attSrc="official"),
  dict(id="JBK", ko="전북현대", short="전북", en="Jeonbuk Hyundai Motors", city="전주", stadium="전주월드컵경기장", cap=34357, manager="정정용", founded=1994, owner="기업(현대자동차)", color="#2fe39a",
       rank=5, p=38, w=14, d=13, l=11, gf=49, ga=39, pts=55, xg=54.06, poss=54.3, xg90=1.25, pay=201.4, paySrc="official-2025", payNote="2025 연봉 총액 201.4억원(연맹 공식 공지)", att=14608, attSrc="official"),
  dict(id="ICN", ko="인천유나이티드", short="인천", en="Incheon United", city="인천", stadium="인천축구전용경기장", cap=18912, manager="윤정환", founded=2003, owner="시민구단", color="#4dd2ff",
       rank=6, p=38, w=14, d=10, l=14, gf=48, ga=44, pts=52, xg=41.76, poss=52.89, xg90=0.97, pay=107.6, paySrc="official-2025", payNote="2025 K리그2 시즌 연봉 총액 107.6억원(연맹 공식 공지)", att=10048, attSrc="official"),
  dict(id="JEJ", ko="제주SK", short="제주", en="Jeju SK", city="제주", stadium="제주월드컵경기장", cap=29791, manager="세르지우 코스타", founded=1982, owner="기업(SK에너지)", color="#ff7a3d",
       rank=7, p=38, w=14, d=12, l=12, gf=45, ga=40, pts=54, xg=44.52, poss=46.81, xg90=1.04, pay=113.3, paySrc="official-2025", payNote="2025 연봉 총액 113.3억원(연맹 공식 공지)", att=5009, attSrc="official"),
  dict(id="ANY", ko="FC안양", short="안양", en="FC Anyang", city="안양", stadium="안양종합운동장", cap=15234, manager="류병훈", founded=2013, owner="시민구단", color="#c9a6ff",
       rank=8, p=38, w=13, d=14, l=11, gf=45, ga=51, pts=53, xg=37.57, poss=45.84, xg90=0.87, pay=70.9, paySrc="official-2025", payNote="2025 연봉 총액 70.9억원(연맹 공식 공지)", att=6941, attSrc="official"),
  dict(id="POH", ko="포항스틸러스", short="포항", en="Pohang Steelers", city="포항", stadium="포항스틸야드", cap=15546, manager="김성재(대행)", founded=1973, owner="기업(포스코)", color="#ff5a5a",
       rank=9, p=38, w=11, d=12, l=15, gf=37, ga=51, pts=45, xg=40.65, poss=49.16, xg90=0.96, pay=95.9, paySrc="official-2025", payNote="2025 연봉 총액 95.9억원(연맹 공식 공지)", att=7076, attSrc="official"),
  dict(id="GIM", ko="김천상무", short="김천", en="Gimcheon Sangmu", city="김천", stadium="김천종합운동장", cap=11000, manager="주승진", founded=2021, owner="군경(국군체육부대)", color="#e8e36b",
       rank=10, p=38, w=8, d=20, l=10, gf=41, ga=45, pts=44, xg=45.42, poss=55.75, xg90=1.07, pay=None, paySrc="na", payNote="국군체육부대 소속으로 연봉 공개 대상 제외", att=1993, attSrc="official", note="연고 협약 종료로 순위와 무관하게 강등"),
  dict(id="BUC", ko="부천FC1995", short="부천", en="Bucheon FC 1995", city="부천", stadium="부천종합운동장", cap=34456, manager="이영민", founded=2007, owner="시민구단", color="#ff6fae",
       rank=11, p=38, w=7, d=12, l=19, gf=38, ga=60, pts=33, xg=33.12, poss=39.85, xg90=0.77, pay=37.5, paySrc="official-2025", payNote="2025 K리그2 시즌 연봉 총액 37.5억원(연맹 공식 공지)", att=6274, attSrc="official"),
  dict(id="GWJ", ko="광주FC", short="광주", en="Gwangju FC", city="광주", stadium="광주월드컵경기장", cap=40245, manager="이정규", founded=2010, owner="시민구단", color="#ffd23d",
       rank=12, p=38, w=5, d=14, l=19, gf=40, ga=76, pts=29, xg=37.27, poss=48.46, xg90=0.88, pay=73.8, paySrc="official-2025", payNote="2025 연봉 총액 73.8억원(연맹 공식 공지)", att=3268, attSrc="official", note="최하위, 승강 플레이오프"),
]

PLAYERS = {
"SEO": """
25|GK|구성윤|Gu Sung-yun|KOR|1994-06-27|33|0|0|0|min=3420 rt=7.25 cs=14 svp=74.8 spg=2.7 gp=7.7 rec=7.4
1|GK|임준섭|Lim Jun-sub|KOR|2003-08-22|0|0|0|0|
5|CB|야잔|Yazan Al-Arab|JOR|1996-01-31|27|2|1|0|dc=8.6 int=1.8 clr=4.7 blk=0.6 lb=4.0 acp=51.7 yc=7 rc=1
37|CB|후안 안토니오 로스|Juan Antonio Ros|ESP|1999-07-28|32|0|2|0|acp=58.1 clr=5.3 blk=0.9 dc=8.3
4|CB|이상민|Lee Sang-min|KOR|1998-01-01|1|0|0|0|
20|CB|이한도|Lee Han-do|KOR|1994-03-16|0|9|0|0|
40|CB|박성훈|Park Seong-hoon|KOR|2003-01-27|6|6|0|0|
16|FB|최준|Choi Jun|KOR|1999-04-17|29|3|0|0|dc=7.2 tkl=2.0 int=1.7 clr=3.2
22|FB|김진수|Kim Jin-su|KOR|1992-06-13|29|2|1|0|xa=5.8 bcc=10 lb=3.9 int=1.5 yc=9
66|FB|박수일|Park Soo-il|KOR|1996-02-22|8|3|0|0|
6|DM|바베츠|Hrvoje Babec|CRO|1996-03-15|30|1|2|0|min=3054 rt=7.19 acp=56.1 lb=4.3 rc=1
8|CM|이승모|Lee Seung-mo|KOR|1998-03-30|15|16|6|0|xg=5.4 tkl=2.4 blk=0.5
42|CM|손정범|Son Jeong-beom|KOR|2007-09-28|21|9|3|0|drb=1.2 tkl=2.1 rc=1
41|CM|황도윤|Hwang Do-yoon|KOR|2003-04-09|4|11|1|0|
7|AM|정승원|Jeong Seung-won|KOR|1997-02-27|29|5|9|10|min=3081 rt=7.33 xg=8.9 xa=8.1 cc=59 bcc=8 rec=4.6
10|W|안데르손|Anderson Oliveira|BRA|1998-07-16|25|3|3|6|xa=4.5 cc=42 drb=1.9 rec=4.8
27|W|문선민|Moon Seon-min|KOR|1992-06-09|12|18|4|8|xa=5.6 cc=51 bcc=14 box=4.3 drb=1.2
18|W|조영욱|Cho Young-wook|KOR|1999-02-05|9|11|3|0|sot=0.9
14|W|정현우|Jeong Hyeon-woo|KOR|2004-09-02|0|3|0|0|
9|ST|클리말라|Patryk Klimala|POL|1998-08-05|26|4|16|1|xg=18.2 sh=3.7 sot=1.5 box=6.8 yc=8
11|ST|아세베도|Leonardo Acevedo|BRA|1996-04-18|9|2|3|0|
19|ST|천성훈|Cheon Seong-hoon|KOR|2000-09-21|0|3|0|0|
34|ST|송민규|Song Min-kyu|KOR|1999-09-12|17|8|5|0|left=CD 나시오날(포르투갈), 8월
""",
"ULS": """
21|GK|조현우|Jo Hyeon-woo|KOR|1991-09-25|36|0|0|0|min=3240 cs=6 svp=66.5 spg=2.9 gp=-4.7 rec=6.9
26|FB|조현택|Cho Hyun-taek|KOR|2001-08-02|34|1|0|0|min=3103 rt=7.22 cc=42 xa=3.8 int=1.5
15|CB|정승현|Jung Seung-hyun|KOR|1994-04-03|31|2|4|0|acp=44.7 lb=3.0 clr=5.3 blk=1.0 dc=8.8 yc=6
19|CB|김영권|Kim Young-gwon|KOR|1990-02-27|23|5|4|0|acp=52.4 lb=4.4
4|CB|서명관|Seo Myung-gwan|KOR|2002-11-23|14|5|1|0|dc=11.5 int=2.1 clr=6.4
55|CB|토마스 오우데 코테|Thomas Oude Kotte|NED|1996-03-20|18|2|0|0|
66|CB|트로야크|Miłosz Trojak|POL|1994-05-05|11|10|1|0|tkl=3.2 dc=9.2
28|CB|이재익|Lee Jae-ik|KOR|1999-05-21|17|5|0|0|clr=4.4 blk=0.8
96|FB|최석현|Choi Seok-hyeon|KOR|2003-01-13|16|4|2|0|tkl=2.8 blk=0.7
33|FB|장시영|Jang Si-young|KOR|2002-03-31|12|11|0|0|tkl=2.8 int=1.8 drb=1.0
2|FB|윤종규|Yoon Jong-gyu|KOR|1998-03-20|5|4|0|0|
77|FB|심상민|Sim Sang-min|KOR|1993-05-21|8|12|1|0|
6|DM|보야니치|Darijan Bojanić|SWE|1994-12-28|23|12|0|4|acp=54.1 cc=41 lb=2.8 rec=6.5
24|CM|이규성|Lee Kyu-seong|KOR|1994-05-10|24|10|0|4|xa=4.3 bcc=4
14|CM|이진현|Lee Jin-hyun|KOR|1997-08-26|27|6|2|0|
10|AM|이동경|Lee Dong-gyeong|KOR|1997-09-20|32|4|13|13|min=2804 rt=7.61 xg=10.0 xa=11.4 cc=107 bcc=17 sh=3.2 box=5.2
17|W|강상우|Kang Sang-woo|KOR|1993-10-07|9|11|1|0|sh=2.4 sot=1.0 box=4.2
8|W|이희균|Lee Hui-gyun|KOR|1998-04-29|15|12|1|0|drb=1.1
11|W|에릭|Erick Farias|BRA|1997-01-03|15|3|3|0|
27|W|페드링요|Pedrinho|BRA|2002-02-20|4|3|0|0|
99|ST|야고|Yago Cariello|BRA|1999-07-27|17|11|17|1|rt=7.00 xg=21.3 sh=4.4 sot=2.3 box=7.3 rc=1
9|ST|마테우스 마르캉|Marcão|BRA|1994-06-17|6|6|5|2|xg=5.5
91|ST|벤지 미셸|Benji Michel|USA|1997-10-23|1|12|0|0|
72|CM|백인우|Baek In-woo|KOR|2006-11-29|1|1|0|0|
""",
"JBK": """
31|GK|송범근|Song Bum-keun|KOR|1997-10-15|35|0|0|0|min=3150 rt=7.26 cs=14 svp=76.5 spg=3.3 gp=9.9 rec=7.6
2|CB|김영빈|Kim Young-bin|KOR|1991-09-20|30|0|2|0|min=2704 acp=58.3 clr=4.1 yc=8
4|CB|조위제|Cho Wi-je|KOR|2001-08-25|27|1|2|0|acp=55.8 lb=3.8 dc=9.2 clr=5.6 yc=9
23|FB|김태환|Kim Tae-hwan|KOR|1989-07-24|26|2|0|0|
66|FB|최우진|Choi Woo-jin|KOR|2004-07-18|22|7|1|0|tkl=2.0 drb=0.8
77|FB|김태현|Kim Tae-hyun|KOR|1996-12-19|14|5|0|0|
15|FB|김하준|Kim Ha-jun|KOR|2002-07-17|8|8|1|0|
5|CB|박지수|Park Ji-soo|KOR|1994-06-13|8|4|1|0|
6|DM|맹성웅|Maeng Seong-ung|KOR|1998-02-04|10|10|0|0|dc=8.3 tkl=3.0 int=1.8
97|CM|김진규|Kim Jin-gyu|KOR|1997-02-24|31|2|2|2|min=2294 acp=55.4 cc=70 bcc=8 xa=7.0 lb=4.6
13|CM|강상윤|Kang Sang-yoon|KOR|2004-05-31|28|2|1|2|cc=37
28|CM|이영재|Lee Yeong-jae|KOR|1994-09-13|6|20|1|7|rt=7.22 xa=4.1 bcc=9 cc=43 lb=4.9 int=1.6
16|DM|감보아|João Gamboa|POR|1996-08-31|3|13|0|0|blk=1.4
10|AM|이승우|Lee Seung-woo|KOR|1998-01-06|14|19|8|4|xg=9.4 xa=5.4 drb=1.2 yc=7
11|W|김승섭|Kim Seung-sub|KOR|1996-11-01|18|12|1|0|
7|W|이동준|Lee Dong-jun|KOR|1997-02-01|30|2|3|8|xg=8.3
9|ST|티아고 오로보|Tiago Orobó|BRA|1993-10-28|9|19|13|1|xg=9.7 sot=1.5 sh=3.4
99|ST|브루노 모타|Bruno Mota|BRA|1996-02-10|18|8|4|1|sh=3.5 loan=FC안양에서 시즌 임대
81|ST|파울라우스카스|Gytis Paulauskas|LTU|1999-09-27|4|2|1|0|loan=제주SK에서 임대
96|ST|콤파뇨|Andrea Compagno|ITA|1996-04-22|0|2|0|0|
8|DM|오베르단|Oberdan|BRA|1995-07-03|21|0|1|0|rt=7.47 tkl=2.7 int=1.5 rec=5.4 left=파지아노 오카야마(일본), 8월, 이적료 21억원
""",
"GWN": """
1|GK|박청효|Park Cheong-hyo|KOR|1990-02-13|38|0|0|0|min=3420 cs=14 svp=71.7 spg=2.6 gp=6.6 rec=6.4
23|CB|투치|Marko Tući|MNE|1998-12-04|24|0|3|0|clr=5.7 dc=8.3 yc=8
47|CB|신민하|Shin Min-ha|KOR|2005-09-15|14|9|0|0|dc=9.3 int=1.8 clr=5.5 blk=0.6
13|CB|이기혁|Lee Ki-hyuk|KOR|2000-07-07|26|1|0|0|acp=48.4 lb=5.5 clr=4.1
99|FB|강준혁|Kang Jun-hyuk|KOR|1999-10-20|27|1|0|2|rt=7.21 tkl=2.5 int=1.7 dc=7.5 yc=7
96|FB|최병찬|Choi Byeong-chan|KOR|1996-04-04|20|3|5|2|box=4.6
27|FB|김도현|Kim Do-hyun|KOR|2000-02-12|8|12|0|0|drb=0.7
33|FB|홍철|Hong Chul|KOR|1990-09-17|3|3|0|0|
4|DM|서민우|Seo Min-woo|KOR|1998-03-12|22|5|0|1|cc=32 tkl=1.9 rec=5.3 lb=2.6
97|CM|이유현|Lee You-hyeon|KOR|1997-02-08|25|1|2|3|min=2858 tkl=2.0
8|CM|이승원|Lee Seung-won|KOR|2003-03-06|6|14|0|0|acp=49.3 int=2.1 blk=0.9 rec=5.8
6|DM|김동현|Kim Dong-hyun|KOR|1997-06-11|7|9|2|0|acp=46.4 lb=3.6
14|CM|강윤구|Kang Yun-gu|KOR|2002-04-08|3|7|0|1|
11|AM|고영준|Goh Young-jun|KOR|2001-07-09|25|2|1|1|xa=2.8 loan=구르니크 자브제(폴란드)에서 임대
7|W|김대원|Kim Dae-won|KOR|1997-02-10|29|0|11|11|min=3160 rt=7.56 xg=9.1 xa=10.8 cc=114 bcc=18 yc=8
10|W|모재현|Mo Jae-hyeon|KOR|1996-09-24|22|3|2|9|rt=7.18 xg=6.7 xa=5.5 cc=32 bcc=6
70|W|세키디카|Jesse Sekidika|NGA|1996-07-14|4|6|1|0|
77|ST|훌레일|Abdallah Hleihel|ISR|2001-01-11|2|24|8|0|xg=8.1 sh=4.4 sot=2.3 box=7.1
19|ST|박상혁|Park Sang-hyeok|KOR|2002-06-13|8|12|1|0|sh=3.4 sot=1.6 box=5.9
9|ST|김건희|Kim Gun-hee|KOR|1995-02-22|3|18|0|1|
""",
"POH": """
21|GK|황인재|Hwang In-jae|KOR|1994-04-22|23|0|0|0|cs=8 svp=70.6 spg=2.7 gp=-5.1 rec=7.4
29|GK|홍성민|Hong Sung-min|KOR|2006-09-29|15|0|0|0|
20|CB|박찬용|Park Chan-yong|KOR|1996-01-27|33|1|0|0|min=2635 acp=51.5 lb=2.9 clr=5.1 rc=1
4|CB|전민광|Jeon Min-gwang|KOR|1993-01-17|29|1|0|0|dc=9.9 clr=7.6 blk=0.7
13|CB|강민준|Kang Min-jun|KOR|2003-04-08|13|7|0|0|tkl=2.1 clr=3.3
2|FB|어정원|Eo Jeong-won|KOR|1999-07-08|29|4|0|2|min=2389 xa=2.7 tkl=1.8
14|FB|이창우|Lee Chang-woo|KOR|2006-03-12|4|8|0|0|
16|FB|김동진|Kim Dong-jin|KOR|2003-07-30|32|5|0|3|min=2277 int=1.4
40|CM|기성용|Ki Sung-yueng|KOR|1989-01-24|19|11|0|1|acp=55.5 lb=4.1 cc=29 xa=3.0
8|CM|김승호|Kim Seung-ho|KOR|1998-10-01|15|17|1|0|acp=51.4
31|CM|니시야 겐토|Kento Nishiya|JPN|1999-11-07|24|8|5|0|int=1.3 loan=사간 도스에서 시즌 임대
70|CM|황서웅|Hwang Seo-woong|KOR|2005-01-22|25|7|1|0|drb=1.1 rec=4.7
36|CM|김호진|Kim Ho-jin|KOR|2005-09-25|14|3|0|0|
77|W|완델손|Wanderson|BRA|1995-07-03|20|11|5|4|rt=7.32 xa=3.7 cc=30 bcc=9 tkl=3.5 int=1.9 dc=7.9
11|W|주닝요|Juninho Rocha|BRA|1997-11-05|13|13|4|0|yc=6
10|ST|트란지스카|Jakob Tranziska|GER|2001-06-25|15|12|5|1|xg=4.9 drb=1.6 bcc=6
18|ST|조상혁|Cho Sang-hyeok|KOR|2004-01-23|11|12|2|0|sh=3.0 sot=1.1
25|ST|조르지|Jorge Luiz|BRA|1999-06-21|11|8|1|0|xg=4.8
7|ST|원기종|Won Ki-jong|KOR|1996-01-06|7|4|1|0|
19|ST|이호재|Lee Ho-jae|KOR|2000-10-14|18|2|8|0|rt=7.00 xg=9.4 left=다름슈타트(독일), 7월, 이적료 비공개
""",
"DJN": """
1|GK|이창근|Lee Chang-geun|KOR|1993~|~|~|0|0|min=3330 cs=10 svp=72.1 spg=3.2 gp=2.9 rec=7.2
4|CB|조성권|Cho Sung-gwon|KOR|2001~|~|~|0|0|dc=8.3 clr=4.9 blk=1.0 yc=6
26|CB|이정택|Lee Jung-taek|KOR|1998~|~|~|0|0|acp=58.9 lb=3.4 clr=4.0 dc=7.3 yc=7 rc=1
98|CB|크리보추크|Anton Kryvotsyuk|AZE|1998~|~|~|0|0|acp=51.9 clr=5.0 dc=8.2
33|FB|김문환|Kim Moon-hwan|KOR|1995~|~|~|0|1|min=2521 int=1.6
6|FB|강윤성|Kang Yoon-sung|KOR|1997~|~|~|0|0|tkl=2.0
16|FB|이명재|Lee Myung-jae|KOR|1993~|~|~|2|10|rt=7.34 xa=7.5 cc=66 bcc=16 lb=3.6
44|DM|이순민|Lee Soon-min|KOR|1994~|~|~|0|0|int=2.4 lb=3.0 blk=0.7
30|CM|김봉수|Kim Bong-soo|KOR|1999~|~|~|1|1|min=2952 rt=7.23 acp=52.5 tkl=2.2 rec=5.7
8|CM|빅토르 봅신|Victor Bobsin|BRA|2000~|~|~|1|1|drb=1.0 rec=5.8
14|CM|김준범|Kim Jun-beom|KOR|1998~|~|~|0|1|
17|W|루드빅손|Gustav Ludwigson|SWE|1993~|~|~|7|6|rt=7.08 xg=7.6 xa=5.5 cc=38 tkl=2.0
19|W|서진수|Seo Jin-su|KOR|2000~|~|~|4|5|xa=4.8 cc=37 bcc=8 drb=1.0
11|W|엄원상|Um Won-sang|KOR|1999~|~|~|3|3|box=6.2
7|W|이시다 마사토시|Masatoshi Ishida|JPN|1995~|~|~|5|1|sh=3.6 sot=1.6
77|W|주앙 빅토르|João Victor|BRA|1998~|~|~|2|1|drb=0.8
9|ST|디오구|Diogo|BRA|1996~|~|~|9|5|xg=8.7 sh=3.7 box=6.7 rc=1
10|ST|주민규|Joo Min-kyu|KOR|1990~|~|~|8|2|xg=9.3 box=6.1
27|ST|정재희|Jeong Jae-hee|KOR|1994~|~|~|8|1|
""",
"ICN": """
1|GK|김동헌|Kim Dong-heon|KOR|1997~|~|~|0|0|cs=7 svp=68.3 spg=2.6 gp=-5.3 rec=7.2
2|CB|후안 이비자|Juan Ibiza|ESP|1995~|~|~|0|0|min=3134 acp=61.9 clr=4.8 dc=7.1 yc=8 rc=1 loan=부리람 유나이티드에서 임대
4|CB|김건희|Kim Geon-hui|KOR|1995~|~|~|0|0|acp=62.4 lb=4.3 clr=5.7 dc=8.3 rc=1
39|CB|김명순|Kim Myung-soon|KOR|1995~|~|~|0|0|
32|FB|이주용|Lee Ju-yong|KOR|1992~|~|~|1|5|min=3144 rt=7.15 cc=54 xa=5.7 bcc=5 tkl=2.2
13|FB|최승구|Choi Seung-gu|KOR|1998~|~|~|0|2|drb=1.4 rec=5.6
25|FB|정태욱|Jeong Tae-wook|KOR|1997~|~|~|0|0|
15|DM|서재민|Seo Jae-min|KOR|1997~|~|~|1|1|min=3102 rt=7.21 acp=49.3 lb=2.9 int=1.3 rec=6.9
5|CM|이명주|Lee Myung-joo|KOR|1990~|~|~|1|1|int=1.2 yc=6
8|CM|운다바레나|Iker Undabarrena|ESP|1995~|~|~|0|1|
23|CM|정치인|Jung Chi-in|KOR|1997~|~|~|1|1|drb=1.5 tkl=1.9
72|AM|이청용|Lee Chung-yong|KOR|1988~|~|~|2|3|cc=46 xa=4.8 bcc=5
17|W|김성민|Kim Seong-min|KOR|1999~|~|~|1|2|
30|W|이민혁|Lee Min-hyuk|KOR|2002~|~|~|1|3|tkl=2.6 sot=1.1 loan=울산HD에서 임대
11|W|제르소|Gerso Fernandes|GNB|1991~|~|~|6|1|xg=6.0 drb=1.2
9|ST|무고사|Stefan Mugoša|MNE|1992~|~|~|16|2|xg=14.6 sh=3.3 sot=1.4
99|ST|페리어|Morgan Ferrier|GUY|1994~|~|~|8|2|xg=8.2 box=6.1
77|ST|박승호|Park Seung-ho|KOR|2003~|~|~|1|0|
""",
"JEJ": """
1|GK|김동준|Kim Dong-jun|KOR|1994~|~|~|0|0|min=3150 rt=7.02 cs=11 svp=72.1 spg=2.9 gp=-2.2 rec=8.2
3|CB|셀레스틴|Julien Célestine|FRA|1997~|~|~|0|0|min=2547 rt=7.02 int=1.4 clr=5.9 dc=8.9 yc=8
2|CB|피게이레두|Tobias Figueiredo|POR|1994~|~|~|0|0|acp=45.6 lb=3.6 clr=5.5 blk=1.0
6|CB|권기민|Kwon Gi-min|KOR|2001~|~|~|0|0|dc=9.2 clr=6.2
41|CB|김재우|Kim Jae-woo|KOR|1998~|~|~|0|0|acp=41.3 lb=3.2
40|FB|김륜성|Kim Ryun-seong|KOR|2002~|~|~|0|3|cc=30 xa=2.8
17|FB|유인수|Yu In-soo|KOR|1994~|~|~|0|0|
8|CM|이창민|Lee Chang-min|KOR|1994~|~|~|1|1|
55|CM|강동휘|Kang Dong-hwi|KOR|2001~|~|~|0|0|
5|CM|이탈로|Italo|BRA|1998~|~|~|1|1|bcc=3
24|W|최병욱|Choi Byeong-wook|KOR|1999~|~|~|1|1|tkl=2.7 drb=1.2
7|W|박창준|Park Chang-jun|KOR|2003~|~|~|2|1|xg=4.8 drb=1.5 tkl=2.6
94|W|네게바|Emerson Negueba|BRA|1995~|~|~|11|3|rt=7.12 xg=10.4 xa=4.5 cc=34 bcc=8 sh=3.5 yc=6 rc=1
11|W|신상은|Shin Sang-eun|KOR|1999~|~|~|1|0|
10|ST|이건희|Lee Kun-hee|KOR|1998~|~|~|6|2|xg=8.4 yc=7
9|ST|마테우스 아이아스|Matheus Aiás|BRA|1996~|~|~|4|4|
18|ST|김신진|Kim Sin-jin|KOR|2001~|~|~|3|0|sh=3.1 sot=1.2
""",
"ANY": """
23|GK|김정훈|Kim Jeong-hoon|KOR|2001~|~|~|0|0|min=2790 cs=5 svp=70.0 spg=3.4 gp=3.1 rec=8.2
4|CB|이창용|Lee Chang-yong|KOR|1990~|~|~|0|0|acp=48.7 lb=2.8 clr=5.1 dc=8.1 rc=1
21|CB|권경원|Kwon Kyung-won|KOR|1992~|~|~|0|0|min=2499 acp=44.9 lb=3.3 clr=6.3 dc=8.8 yc=8
5|CB|김영찬|Kim Young-chan|KOR|1993~|~|~|0|0|clr=6.3 blk=1.4 dc=9.4
32|FB|이태희|Lee Tae-hee|KOR|1995~|~|~|0|1|rt=6.97 xa=2.2 int=1.4
17|FB|강지훈|Kang Ji-hoon|KOR|1997~|~|~|0|0|rt=6.98 tkl=2.8
22|FB|김동진|Kim Dong-jin|KOR|1992~|~|~|0|2|cc=25
8|DM|김정현|Kim Jeong-hyun|KOR|1993~|~|~|0|0|acp=44.6 tkl=2.2 int=1.5 rec=5.1 rc=1
18|CM|크네제비치|Branislav Knežević|SRB|1996~|~|~|0|0|int=1.2
26|CM|이진용|Lee Jin-yong|KOR|2001~|~|~|0|0|tkl=2.5
24|CM|김보경|Kim Bo-kyung|KOR|1989~|~|~|1|1|
7|AM|마테우스|Matheus Oliveira|BRA|1998~|~|~|14|7|min=2640 rt=7.38 xg=8.5 xa=5.3 cc=59 bcc=10 drb=1.3 sh=2.7
10|W|유키치|Ivan Jukić|BIH|1996~|~|~|1|5|xa=2.2
19|W|김운|Kim Woon|KOR|1990~|~|~|1|3|bcc=5
71|W|채현우|Chae Hyun-woo|KOR|2004~|~|~|1|1|drb=0.8
11|ST|아일톤|Airton|BRA|1997~|~|~|7|0|xg=5.3 sot=1.1
27|ST|최건주|Choi Geon-ju|KOR|1999~|~|~|5|1|xg=6.9
9|ST|브루노 헤르쿨라누|Breno Herculano|BRA|1999~|~|~|3|3|
""",
"GIM": """
1|GK|백종범|Baek Jong-bum|KOR|2001-01-21|~|~|0|0|min=2250 cs=6 svp=67.7 spg=2.5 gp=3.2 rec=6.5 own=FC서울
45|CB|변준수|Byeon Jun-soo|KOR|2001-11-30|~|~|0|0|acp=56.6 lb=4.0 clr=5.5 dc=8.2 rc=1
4|CB|김현우|Kim Hyun-woo|KOR|1999~|~|~|0|0|
33|CB|박진성|Park Jin-seong|KOR|2001~|~|~|0|0|
62|FB|김태환|Kim Tae-hwan|KOR|2000~|~|~|0|0|min=2279 int=1.1 clr=3.0 dc=6.3
42|FB|홍시후|Hong Si-hoo|KOR|2001~|~|~|0|0|
63|FB|송준석|Song Jun-seok|KOR|2001-02-06|~|~|0|0|own=강원FC
55|CM|박태준|Park Tae-joon|KOR|1999~|~|~|1|2|min=2589 rt=7.04 cc=52 xa=4.6 rec=4.9
66|DM|오재혁|Oh Jae-hyeok|KOR|2002~|~|~|1|1|rt=7.01 drb=1.1
46|DM|이수빈|Lee Soo-bin|KOR|2000-05-07|~|~|0|0|acp=58.2 lb=4.1 rec=6.0 rc=1 own=전북현대
56|CM|이강현|Lee Kang-hyun|KOR|1998~|~|~|0|0|acp=51.2 lb=4.3
70|W|박철우|Park Cheol-woo|KOR|1997~|~|~|1|2|rt=7.05 cc=36 xa=3.0 yc=6
48|W|홍윤상|Hong Yun-sang|KOR|2002-03-19|~|~|2|2|xg=4.2 own=포항스틸러스
47|W|이상헌|Lee Sang-heon|KOR|1998-02-26|~|~|1|1|own=강원FC
50|W|강주혁|Kang Ju-hyeok|KOR|2006-08-27|~|~|2|0|own=FC서울
57|ST|정재민|Jeong Jae-min|KOR|2002~|~|~|4|1|
21|ST|김인균|Kim In-gyun|KOR|1998~|~|~|2|0|sh=3.8 sot=1.7
10|ST|고재현|Go Jae-hyun|KOR|1999~|~|~|8|3|xg=7.1 bcc=7 sh=2.6
""",
"BUC": """
1|GK|김형근|Kim Hyung-geun|KOR|1994~|~|~|0|0|cs=5 svp=66.2 spg=2.9 gp=-5.1 rec=7.7
20|CB|홍성욱|Hong Sung-wook|KOR|2002~|~|~|0|0|min=2430 int=1.5 clr=5.9 dc=9.3
3|CB|패트릭|Patrick William|BRA|1997~|~|~|0|0|min=1944 lb=2.5 clr=5.0 blk=1.1 dc=8.3
29|CB|백동규|Baek Dong-kyu|KOR|1991~|~|~|0|0|clr=6.7 blk=1.1 dc=9.3
26|FB|안태현|An Tae-hyun|KOR|1993~|~|~|0|1|tkl=1.7 xa=1.7 yc=5
7|FB|티아고지뉴|Thiaguinho Santos|BRA|1995~|~|~|1|3|rt=6.90 tkl=1.7
8|CM|윤빛가람|Yoon Bit-garam|KOR|1990~|~|~|1|1|acp=39.4 rec=4.4
23|DM|다카하시 가즈키|Kazuki Takahashi|JPN|1997~|~|~|0|0|acp=35.3 lb=2.7 tkl=1.7 rec=4.3
6|CM|정호진|Jeong Ho-jin|KOR|1999~|~|~|0|0|acp=31.6
16|CM|김상준|Kim Sang-jun|KOR|2001~|~|~|1|0|lb=2.4 int=1.1
14|CM|김종우|Kim Jong-woo|KOR|1993~|~|~|2|1|drb=0.6
13|W|김민준|Kim Min-jun|KOR|2000~|~|~|1|1|
10|W|바사니|Rodrigo Bassani|BRA|1997~|~|~|2|5|rt=7.00 xa=4.3 cc=36 drb=1.8 rc=1
18|W|이의형|Lee Eui-hyung|KOR|1998~|~|~|2|0|
11|ST|갈레고|Jefferson Galego|BRA|1995~|~|~|11|3|min=2160 rt=7.13 xg=8.4 sh=3.0 sot=1.2 rc=1
63|ST|비토르 가브리엘|Vitor Gabriel|BRA|2000~|~|~|5|1|yc=6
9|ST|박정인|Park Jung-in|KOR|2000~|~|~|1|0|
""",
"GWJ": """
1|GK|김경민|Kim Kyeong-min|KOR|1991~|~|~|0|0|cs=3 svp=60.9 spg=3.1 gp=-9.1 rec=7.6
6|CB|안영규|Ahn Young-kyu|KOR|1989~|~|~|0|0|acp=58.3 lb=2.7 clr=6.3 dc=8.3 rc=1
39|CB|민상기|Min Sang-gi|KOR|1991~|~|~|0|0|acp=59.0 int=1.2 clr=4.6 blk=0.8
4|CB|판 흐룬스벤|Teun van Grunsven|NED|2000~|~|~|0|0|
3|FB|이민기|Lee Min-ki|KOR|1993~|~|~|0|1|tkl=2.1 lb=2.3
22|FB|권성윤|Kwon Seong-yun|KOR|2001~|~|~|0|0|min=1984 blk=0.6 yc=9
26|FB|공배현|Kong Bae-hyeon|KOR|2004~|~|~|0|0|
8|CM|주세종|Joo Se-jong|KOR|1990~|~|~|0|1|acp=48.2 lb=5.4 tkl=2.1 int=1.2 rec=5.6
10|CM|최경록|Choi Kyoung-rok|KOR|1995~|~|~|1|1|tkl=2.2
14|CM|유제호|Yu Je-ho|KOR|2000~|~|~|0|0|yc=5
16|CM|정지훈|Jung Ji-hun|KOR|2004~|~|~|0|0|
88|AM|문민서|Moon Min-seo|KOR|2004~|~|~|6|1|min=2273 xg=6.4
50|W|바 루아|Adriel Ba Loua|CIV|1996~|~|~|3|6|rt=7.17 xa=4.1 cc=32 bcc=8
40|W|신창무|Sin Chang-moo|KOR|1992~|~|~|5|1|cc=27 xa=3.4 drb=1.1
19|W|안혁주|An Hyuk-joo|KOR|1998~|~|~|1|0|drb=1.3
9|ST|하승운|Ha Seung-un|KOR|1998~|~|~|1|2|min=2063
18|ST|이레데일|John Iredale|AUS|1999~|~|~|12|2|rt=7.23 xg=9.7 sh=3.3 sot=1.9
11|ST|홀름베르트|Hólmbert Friðjónsson|ISL|1993~|~|~|2|0|
""",
}
