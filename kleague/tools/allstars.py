"""시즌 올스타: 리그별 1·2·3군, 22세 이하(K리그1·2 통합) 1·2군.

점수 = 시즌 모델 평점(q) + 맥락 보정. 보정값은 이 사이트가 정한 판단 기준이라 README에 그대로 적는다.
- 출전: 시즌 출전시간 비중이 75%보다 낮으면 모자란 비중만큼 뺀다(50%면 −0.25).
- 팀 성적: 리그 순위가 높을수록 최대 +0.15(1위 +0.15, 꼴찌 0).
- 역할: 공격형(AM·W·ST)은 공격 포인트 1개당 +0.01(최대 +0.2), 중앙 미드필더(DM·CM)는 같은 방식으로 최대 +0.1,
  골키퍼·수비수(GK·CB·FB)는 팀 실점 순위가 낮을수록 최대 +0.15.
- 22세 이하 통합 선정에서는 K리그2 선수에게 −0.2(평점이 리그 안 표준점수라 리그 수준 차이를 맞춘다).
진형은 4-3-3(GK, 왼쪽 풀백, 센터백 2, 오른쪽 풀백, 중앙 미드필더 3, 왼쪽 윙, 스트라이커, 오른쪽 윙)이다.
자리는 선수가 이번 시즌 실제로 선발로 선 위치(포털 선발 명단, lineups.games)로 정한다.
- 묶음: 왼쪽 풀백 = LB·LWB, 오른쪽 풀백 = RB·RWB, 센터백 = CB, 중앙 = DM·CM·AM, 왼쪽 윙 = LW·LM,
  오른쪽 윙 = RW·RM, 스트라이커 = ST.
- 선수는 선발 횟수가 가장 많은 묶음(주 위치)에 들어간다. 주 위치 후보만으로 자리를 못 채울 때만
  선발의 30% 이상을 선 다른 묶음의 선수로 채운다. 선발 기록이 없으면 포지션(role)으로 정한다.
- 중앙 3명 중 공격형(그 선수가 중앙에서 가장 많이 선 칸이 AM)은 2명까지다.
"""

from collections import Counter, defaultdict

import lineups

SEASON_MIN = {"K1": 38 * 90, "K2": 32 * 90}
# (자리, 인원) — 화면 배치 순서와 같다
SLOTS = [("GK", 1), ("LB", 1), ("CB", 2), ("RB", 1), ("MF", 3), ("LW", 1), ("ST", 1), ("RW", 1)]
ZONE = {"GK": "GK", "LB": "LB", "LWB": "LB", "RB": "RB", "RWB": "RB", "CB": "CB",
        "DM": "MF", "CM": "MF", "AM": "MF", "LW": "LW", "LM": "LW", "RW": "RW", "RM": "RW", "ST": "ST"}
ROLE_ZONE = {"GK": ("GK",), "FB": ("LB", "RB"), "CB": ("CB",), "DM": ("MF",), "CM": ("MF",), "AM": ("MF",),
             "W": ("LW", "RW"), "ST": ("ST",)}
SECOND = 0.3
LEVEL_K2 = 0.2

STARTS = defaultdict(Counter)  # 선수 → 실제 선발 칸별 횟수
for _fx in lineups.games.values():
    for _, _, _, _xi in _fx:
        for (_s, _), _pid in _xi.items():
            if _pid:
                STARTS[_pid][_s] += 1


def zones(pid, role):
    """(주 위치 묶음들, 선발 30% 이상 묶음들, 묶음별 가장 많이 선 칸, 선발 기록 문구)"""
    c = STARTS.get(pid)
    if not c:
        z = set(ROLE_ZONE[role])
        return z, z, {}, ""
    zc, label = Counter(), {}
    for s, n in c.most_common():
        zc[ZONE[s]] += n
        label.setdefault(ZONE[s], s)
    tot, top = sum(zc.values()), max(zc.values())
    main = {z for z, n in zc.items() if n == top}
    second = {z for z, n in zc.items() if n >= SECOND * tot}
    return main, second, label, " ".join(f"{s} {n}" for s, n in c.most_common(3))

# 2026 K리그 대상 시상식(2026-12-07) 공식 수상. 선정 점수에는 쓰지 않고 맥락 표시로만 쓴다.
# 출처: https://supple.kr/news/cmxd1hxgfbab3dgw0yvc3pd44
AWARDS = {
    "ULS-lee-dong-gyeong": ["MVP", "도움상", "베스트11"], "ULS-yago-cariello": ["득점상", "베스트11"],
    "SEO-son-jeong-beom": ["영플레이어상"], "SEO-gu-sung-yun": ["베스트11"], "SEO-kim-jin-su": ["베스트11"],
    "SEO-juan-antonio-ros": ["베스트11"], "SEO-yazan-al-arab": ["베스트11"], "SEO-choi-jun": ["베스트11"],
    "SEO-hrvoje-babec": ["베스트11"], "SEO-patryk-klimala": ["베스트11"], "GWN-kim-dae-won": ["베스트11"],
    "DJN-kim-bong-soo": ["베스트11"],
    "SEL-euller": ["MVP", "베스트11"], "SSB-고종현": ["영플레이어상", "베스트11"], "SSB-luis-mina": ["득점상", "베스트11"],
    "CBC-rafael-bandeira": ["도움상", "베스트11"], "SSB-김준홍": ["베스트11"], "SFC-이현용": ["베스트11"],
    "SFC-서재민": ["베스트11"], "CNA-데니손": ["베스트11"], "DGU-cesinha": ["베스트11"], "SSB-정호연": ["베스트11"],
    "SEL-park-jae-yong": ["베스트11"],
}

# 1군 선수의 맥락 한 줄(데이터와 시상식 발표로 확인한 사실만 적는다)
NOTES = {
    "SEO-gu-sung-yun": "리그 최소 실점(34) 팀의 골문을 38경기 모두 지켰다",
    "DJN-lee-myung-jae": "공식 베스트11에선 빠졌지만 풀백 중 공격 포인트 최다(12), 도움 리그 3위",
    "SEO-kim-jin-su": "34세에 3,384분, 최소 실점 수비의 왼쪽",
    "SEO-yazan-al-arab": "로스와 함께 우승팀 최소 실점의 중앙을 맡았다",
    "SEO-juan-antonio-ros": "야잔과 함께 우승팀 최소 실점의 중앙을 맡았다",
    "ULS-lee-dong-gyeong": "공격 포인트 26개로 리그 최다, 2년 연속 MVP",
    "SEO-jeong-seung-won": "우승팀 공격 포인트 1위(19)",
    "SEO-hrvoje-babec": "우승팀 중원에서 3,449분, 공식 베스트11",
    "ULS-yago-cariello": "2,101분에 17골, 득점왕",
    "GWN-kim-dae-won": "키패스 101회로 리그 최다, 저예산 강원의 4위를 이끈 11골 11도움",
    "ANY-matheus-oliveira": "8위 팀에서 팀 득점 45골 중 14골",
    "SSB-김준홍": "리그 최소 실점(28) 우승팀의 골키퍼",
    "SEL-오인표": "3위 서울 이랜드의 오른쪽에서 2골 5도움",
    "SFC-lee-si-young": "곧바로 승격한 수원FC의 측면에서 도움 6개",
    "SFC-이현용": "22세에 공식 베스트11, 승격팀 수비의 중심",
    "SSB-고종현": "20세에 우승팀 주전 센터백, 영플레이어상과 베스트11",
    "HWS-leonard-pllana": "연봉 하위권 화성의 5위를 이끈 13골 9도움",
    "DGU-cesinha": "37세에 10골 10도움, 한 시즌 만의 승격",
    "SSB-정호연": "우승팀 중원, 공식 베스트11",
    "SSB-luis-mina": "김포 10골 + 수원삼성 7골로 득점왕, 시즌 중 이적 후에도 우승에 기여",
    "SEL-euller": "14골 7도움으로 K리그2 MVP",
    "DGU-matheus-serafim": "공격 포인트 25개로 K리그2 최다",
    "DGU-한태희": "22세에 3,403분, 무실점 10경기",
    "HWS-김대환": "22세에 3,092분, 실점 2위로 적은 화성의 측면",
    "SEL-백지웅": "22세에 2,934분, 3위 팀 중원",
    "SEO-son-jeong-beom": "19세에 우승팀 주전, 영플레이어상",
    "SSB-lee-geon-hee": "21세에 우승팀 2,854분, 도움 6개",
    "SFC-ha-jeong-woo": "21세에 10골, 22세 이하 득점 공동 1위",
    "GNM-kim-hyeon-oh": "19세에 10골, 팀 득점 34골 중 10골",
}


def _clamp(x, lo, hi):
    return max(lo, min(hi, x))


def score(p, team, n_teams, ga_rank, u22=False):
    share = p["min"] / SEASON_MIN[p["league"]]
    s = p["q"] - 1.0 * max(0.0, 0.75 - share)
    s += 0.15 * (n_teams - team["rank"]) / (n_teams - 1)
    pts = p["g"] + p["a"]
    if p["role"] in ("AM", "W", "ST"):
        s += min(0.2, 0.01 * pts)
    elif p["role"] in ("DM", "CM"):
        s += min(0.1, 0.01 * pts)
    else:
        s += 0.15 * (n_teams - ga_rank) / (n_teams - 1)
    if u22 and p["league"] == "K2":
        s -= LEVEL_K2
    return round(s, 3)


def why(p, team, ga_rank, n_teams):
    bits = [f"{team['rank']}위 {team['short']}"]
    if p["role"] == "GK":
        r = p.get("real", {})
        if r.get("cs") is not None:
            bits.append(f"무실점 {r['cs']}경기")
    elif p["role"] in ("CB", "FB"):
        bits.append(f"팀 실점 {team['ga']}({ga_rank}번째로 적음)" if ga_rank <= 3 else f"팀 실점 {team['ga']}")
        if p["g"] + p["a"]:
            bits.append(f"{p['g']}골 {p['a']}도움")
    else:
        bits.append(f"{p['g']}골 {p['a']}도움")
    bits.append(f"{p['min']:,}분")
    return " · ".join(bits)


def pick(pool, tiers):
    """pool: 점수 내림차순. 자리마다 주 위치 선수를 점수 순으로 먼저 넣고, 빈자리만 30% 이상 선 선수로 채운다."""
    used, out = set(), []
    for _ in range(tiers):
        got = {slot: [] for slot, _ in SLOTS}
        for key in ("main", "second"):
            for slot, n in SLOTS:
                for c in pool:
                    if len(got[slot]) == n:
                        break
                    if c["pid"] in used or slot not in c[key]:
                        continue
                    lab = c["label"].get(slot, c["role"] if slot == "MF" else slot)
                    if slot == "MF" and lab == "AM" and sum(x["slot"] == "AM" for x in got["MF"]) == 2:
                        continue
                    used.add(c["pid"])
                    x = {k: v for k, v in c.items() if k not in ("main", "second", "label")}
                    got[slot].append(dict(x, pos=slot, slot=lab if slot == "MF" else slot))
        for slot, n in SLOTS:
            assert len(got[slot]) == n, (slot, len(out))
        out.append([x for slot, _ in SLOTS for x in got[slot]])
    return out


def build(players, teams):
    by_t = {t["id"]: t for t in teams}
    n_lg = {lg: sum(t["league"] == lg for t in teams) for lg in ("K1", "K2")}
    ga_rank = {}
    for lg in ("K1", "K2"):
        lt = sorted([t for t in teams if t["league"] == lg], key=lambda t: (t["ga"], -t["pts"]))
        for i, t in enumerate(lt):
            ga_rank[t["id"]] = i + 1

    def cand(p, u22):
        t = by_t[p["team"]]
        n = n_lg[p["league"]]
        main, second, label, starts = zones(p["id"], p["role"])
        c = dict(pid=p["id"], role=p["role"], league=p["league"], score=score(p, t, n, ga_rank[t["id"]], u22),
                 why=why(p, t, ga_rank[t["id"]], n), main=main, second=second, label=label)
        if starts:
            c["starts"] = starts
        if p["id"] in NOTES:
            c["note"] = NOTES[p["id"]]
        if p["id"] in AWARDS:
            c["awards"] = AWARDS[p["id"]]
        return c

    ok = [p for p in players if not p.get("identityReview") and not p.get("mergedInto") and p.get("q") is not None]
    res = {}
    for lg in ("K1", "K2"):
        pool = [cand(p, False) for p in ok if p["league"] == lg and p["min"] >= 0.4 * SEASON_MIN[lg]]
        pool.sort(key=lambda c: -c["score"])
        res[lg] = pick(pool, 3)
    pool = [cand(p, True) for p in ok if p.get("ageYears") is not None and p["ageYears"] <= 22
            and p["min"] >= 0.25 * SEASON_MIN[p["league"]]]
    pool.sort(key=lambda c: -c["score"])
    res["U22"] = pick(pool, 2)
    return res
