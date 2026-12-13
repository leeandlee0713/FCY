"""39개 대상 리그와 조사 시즌 창.

조사 기준일: 2026-12-13 (Asia/Seoul). 리그마다 공식 경기가 시작된 가장 최근 정규시즌과
그 직전 4개 시즌을 최신순으로 둔다. 자료가 없다고 창을 과거로 밀지 않는다.
시즌명은 원문 표기(연도제 '2026', 추춘제 '2026/27')를 보존한다.
"""
import json, pathlib

AS_OF = "2026-12-13"
TZ = "Asia/Seoul"

SPLIT = ["2026/27", "2025/26", "2024/25", "2023/24", "2022/23"]   # 추춘제
CAL = ["2026", "2025", "2024", "2023", "2022"]                      # 연도제
# J리그: 2026/27부터 추춘제(2026-08-07 개막). 2026년 상반기 특별 대회는 정규시즌이 아니므로 별도 단계로 둔다.
JPN = ["2026/27", "2025", "2024", "2023", "2022"]

# key: (그룹, 협회, 단계, 대회명(한글), 원어 대회명, 시즌 창, 형식 메모, 공식 기록 사이트, 섹션 색)
_RAW = [
 ("ENG1","A","잉글랜드",1,"프리미어리그","Premier League",SPLIT,"38라운드 단일 리그","https://www.premierleague.com/stats"),
 ("ENG2","A","잉글랜드",2,"EFL 챔피언십","EFL Championship",SPLIT,"46라운드. 승격 PO는 별도 단계","https://www.efl.com/competitions/sky-bet-championship/"),
 ("ESP1","A","스페인",1,"라리가","LaLiga EA Sports",SPLIT,"38라운드 단일 리그","https://www.laliga.com/estadisticas"),
 ("GER1","A","독일",1,"분데스리가","Bundesliga",SPLIT,"34라운드. 승강 PO는 별도 단계","https://www.bundesliga.com/de/bundesliga/statistiken"),
 ("ITA1","A","이탈리아",1,"세리에 A","Serie A",SPLIT,"38라운드. 순위 결정전은 별도 단계","https://www.legaseriea.it/it/serie-a/statistiche"),
 ("FRA1","A","프랑스",1,"리그 1","Ligue 1",SPLIT,"2023/24부터 18팀 34라운드(2022/23은 20팀 38라운드). 승강 PO 별도","https://ligue1.com/fr/stats"),
 ("POR1","A","포르투갈",1,"프리메이라리가","Liga Portugal Betclic",SPLIT,"34라운드. 승강 PO 별도","https://www.ligaportugal.pt/pt/liga/estatisticas/"),
 ("BEL1","B","벨기에",1,"프로리그","Jupiler Pro League",SPLIT,"정규 30라운드 + 챔피언스·유럽·잔류 PO. 정규와 PO 단계를 분리","https://www.proleague.be/"),
 ("JPN1","B","일본",1,"J1리그","明治安田J1リーグ",JPN,"2026/27부터 추춘제. 2026년 특별 대회(百年構想リーグ)는 별도 단계","https://data.j-league.or.jp/"),
 ("JPN2","B","일본",2,"J2리그","明治安田J2リーグ",JPN,"승격 PO 별도. 2026 특별 대회 별도","https://data.j-league.or.jp/"),
 ("JPN3","B","일본",3,"J3리그","明治安田J3リーグ",JPN,"승강 PO 별도. 2026 특별 대회 별도","https://data.j-league.or.jp/"),
 ("BRA1","B","브라질",1,"세리이 A","Campeonato Brasileiro Série A",CAL,"38라운드 단일 리그","https://www.cbf.com.br/futebol-brasileiro/tabelas/campeonato-brasileiro/serie-a"),
 ("BRA2","B","브라질",2,"세리이 B","Campeonato Brasileiro Série B",CAL,"38라운드 단일 리그","https://www.cbf.com.br/futebol-brasileiro/tabelas/campeonato-brasileiro/serie-b"),
 ("BRA3","B","브라질",3,"세리이 C","Campeonato Brasileiro Série C",CAL,"1단계 19라운드 + 2단계 조별. 단계 분리","https://www.cbf.com.br/futebol-brasileiro/tabelas/campeonato-brasileiro/serie-c"),
 ("ARG1","B","아르헨티나",1,"프리메라 디비시온","Liga Profesional de Fútbol",CAL,"아페르투라·클라우수라 조별 정규 + 결선 토너먼트. 단계 분리","https://www.ligaprofesional.ar/"),
 ("COL1","B","콜롬비아",1,"프리메라 A","Liga BetPlay Dimayor",CAL,"아페르투라·피날리사시온 정규 + 4강 조별·결승. 단계 분리","https://dimayor.com.co/"),
 ("VEN1","B","베네수엘라",1,"프리메라 디비시온","Liga FUTVE",CAL,"정규 + 최종 단계. 단계 분리","https://www.ligafutve.org/"),
 ("ECU1","B","에콰도르",1,"세리에 A","LigaPro Serie A",CAL,"1단계 + 2단계(그룹). 단계 분리","https://ligapro.ec/"),
 ("CHI1","B","칠레",1,"프리메라 디비시온","Liga de Primera",CAL,"30라운드 단일 리그","https://www.anfp.cl/"),
 ("PER1","B","페루",1,"리가 1","Liga 1",CAL,"아페르투라·클라우수라 + 결승. 단계 분리","https://liga1.pe/"),
 ("URU1","B","우루과이",1,"프리메라 디비시온","Campeonato Uruguayo",CAL,"아페르투라·인테르메디오·클라우수라 + 결정전. 단계 분리","https://www.auf.org.uy/"),
 ("MEX1","B","멕시코",1,"리가 MX","Liga MX",SPLIT,"아페르투라(가을)+클라우수라(봄) 각 17라운드. 플레이인·리길라 별도","https://ligamx.net/"),
 ("USA1","B","미국",1,"MLS","Major League Soccer",CAL,"정규 34라운드. MLS컵 PO 별도. 2027년 단축 시즌 뒤 추춘제 전환","https://www.mlssoccer.com/stats/"),
 ("AUS1","B","호주",1,"A리그 멘","Isuzu UTE A-League Men",SPLIT,"정규 라운드 + 결선 시리즈 별도","https://aleagues.com.au/a-league-men/"),
 ("SCO1","B","스코틀랜드",1,"프리미어십","William Hill Premiership",SPLIT,"33라운드 + 스플릿 5라운드(정규 포함). 승강 PO 별도","https://spfl.co.uk/league/premiership/"),
 ("NED1","B","네덜란드",1,"에레디비시","Eredivisie",SPLIT,"34라운드. 유럽대항전 PO·승강 PO 별도","https://eredivisie.nl/"),
 ("AUT1","B","오스트리아",1,"분데스리가","ADMIRAL Bundesliga",SPLIT,"정규 22라운드 + 우승·강등 그룹 10라운드(정규 포함). 유럽대항전 PO 별도","https://www.bundesliga.at/"),
 ("DEN1","B","덴마크",1,"수페르리가","3F Superliga",SPLIT,"정규 22라운드 + 상·하위 그룹 10라운드(정규 포함). 유럽대항전 PO 별도","https://superliga.dk/"),
 ("SWE1","B","스웨덴",1,"알스벤스칸","Allsvenskan",CAL,"30라운드. 승강 PO 별도","https://allsvenskan.se/"),
 ("NOR1","B","노르웨이",1,"엘리테세리엔","Eliteserien",CAL,"30라운드. 승강 PO 별도","https://www.eliteserien.no/"),
 ("UKR1","B","우크라이나",1,"프리미어리그","Ukrainian Premier League",SPLIT,"30라운드. 승강 PO 별도","https://upl.ua/"),
 ("UZB1","B","우즈베키스탄",1,"슈퍼리그","Uzbekistan Super League",CAL,"단일 리그. 승강 PO 별도","https://pfl.uz/"),
 ("POL1","B","폴란드",1,"엑스트라클라사","PKO BP Ekstraklasa",SPLIT,"34라운드 단일 리그","https://www.ekstraklasa.org/"),
 ("SRB1","B","세르비아",1,"수페르리가","Mozzart Bet Superliga",SPLIT,"정규 + 상·하위 플레이오프 라운드(정규 포함)","https://www.superliga.rs/"),
 ("CZE1","B","체코",1,"1부리그","Chance Liga",SPLIT,"정규 라운드 + 그룹 단계. 단계 분리","https://www.chanceliga.cz/"),
 ("CRO1","B","크로아티아",1,"HNL","SuperSport HNL",SPLIT,"36라운드. 승강 PO 별도","https://hnl.hr/"),
 ("GRE1","B","그리스",1,"수페르리가","Stoiximan Super League",SPLIT,"정규 + PO 그룹. 단계 분리","https://www.slgr.gr/"),
 ("TUR1","B","튀르키예",1,"쉬페르리그","Trendyol Süper Lig",SPLIT,"단일 리그","https://www.tff.org/"),
 ("SUI1","B","스위스",1,"슈퍼리그","Credit Suisse/Brack.ch Super League",SPLIT,"정규 33라운드 + 그룹 5라운드(정규 포함). 승강 PO 별도","https://www.sfl.ch/"),
]

LEAGUES = [dict(key=k, group=g, country=c, tier=t, name=n, local=l, seasons=s, format=f, official=o)
           for k, g, c, t, n, l, s, f, o in _RAW]
BY_KEY = {L["key"]: L for L in LEAGUES}

# 2026 상반기 J리그 특별 대회: 5개 창에 넣지 않고 별도 단계로 둔다.
EXTRA_STAGES = {k: [{"season": "2026 특별", "label": "明治安田J리그 百年構想リーグ(2026.2~6)", "regular": False}]
                for k in ("JPN1", "JPN2", "JPN3")}


def check(path=None):
    """대상 목록 자동 검사: A 7, B 32, 총 39, 협회 34, 단계 1부 34·2부 3·3부 2, 195칸."""
    assert len(LEAGUES) == 39, len(LEAGUES)
    assert sum(L["group"] == "A" for L in LEAGUES) == 7
    assert sum(L["group"] == "B" for L in LEAGUES) == 32
    assert len({L["country"] for L in LEAGUES}) == 34
    tiers = [L["tier"] for L in LEAGUES]
    assert (tiers.count(1), tiers.count(2), tiers.count(3)) == (34, 3, 2)
    assert len({L["key"] for L in LEAGUES}) == 39
    assert sum(len(L["seasons"]) for L in LEAGUES) == 195
    if path:
        ref = json.loads(pathlib.Path(path).read_text(encoding="utf-8"))["leagues"]
        assert [r["key"] for r in ref] == [L["key"] for L in LEAGUES], "leagues-39.json 순서·키 불일치"
        for r in ref:
            L = BY_KEY[r["key"]]
            assert (r["group"], r["tier"], r["league_ko"], r["association_ko"]) == (L["group"], L["tier"], L["name"], L["country"]), r["key"]
    return True


if __name__ == "__main__":
    import sys
    check(sys.argv[1] if len(sys.argv) > 1 else None)
    print("ok: 39개 리그, 195개 조사 칸")
