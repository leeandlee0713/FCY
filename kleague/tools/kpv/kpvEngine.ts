// kpvEngine.ts
// KPV 2-Track Valuation Engine (Calibrated on 117 verified K League transfers, 2017-2026)
// Domestic (KPV-D, n=55): 5-Fold CV MAPE 21.7% | Outbound (KPV-G, n=62): 5-Fold CV MAPE 19.0%

export type League = 'k1' | 'k2';
export type Position = 'FW' | 'WG' | 'AM' | 'CM' | 'DM' | 'FB' | 'CB' | 'GK';
export type MilitaryStatus = 'done' | 'exempt' | 'unmil' | 'foreign';
export type IntlLevel = 'none' | 'u23' | 'nt';
export type DomesticBuyerTier = 'big' | 'mid' | 'k2';
export type OverseasBuyerMarket = 'big5' | 'eu_mid' | 'me' | 'j1' | 'csl_new' | 'j2';

export interface PlayerKpvInput {
  id: string;
  name: string;
  club: string;
  league: League;
  age: number;
  position: Position;
  minutes: number;               // 최근 시즌 공식전 출전시간(분)
  perfScore: number;             // 0~100 활약도 점수 (estimatePerfScore로 자동 산출 권장)
  contractYears: number;         // 잔여 계약기간(년), 미확인 시 1.5
  militaryStatus: MilitaryStatus;
  intlLevel: IntlLevel;
  buyoutKrw?: number | null;     // 확인된 바이아웃(억 원), 없으면 null
  isDistress?: boolean;          // 구단 갈등·강제 매각 여부
  isContractEstimated?: boolean; // UI 배지용
}

export interface KpvResult {
  track: 'domestic' | 'overseas';
  valueKrw: number;              // 기준 예상가 (억 원)
  valueEurM: number;             // 유로 환산 (€M, 1€=1,600원 기준)
  rangeMinKrw: number;           // 협상 하단 (-20%)
  rangeMaxKrw: number;           // 협상 상단 (+20%, 바이아웃 상한 적용)
  isBuyoutCapped: boolean;
  breakdown: Record<string, number>;
}

const EUR_TO_KRW_EOK = 16.0; // 1€ = 1,600원 -> €1M = 16억 원

const POS_DOM: Record<Position, number> = {
  FW: 1.12, WG: 1.12, AM: 1.05, CM: 1.03,
  CB: 0.96, DM: 0.95, FB: 0.92, GK: 0.78,
};

const POS_OVERSEAS: Record<Position, number> = {
  FW: 1.18, WG: 1.18, AM: 1.08, CM: 1.04,
  CB: 0.94, DM: 0.92, FB: 0.88, GK: 0.72,
};

const BUYER_OVERSEAS: Record<OverseasBuyerMarket, number> = {
  big5: 1.094,    // 10년 피팅 기준(저가 딜 포함); 2024~26 EPL 직행 특화 시 1.30~1.35 선택 가능
  eu_mid: 1.187,  // 유럽 중소·2부·MLS
  me: 1.495,      // 중동
  j1: 1.118,      // 일본 J1
  csl_new: 1.116, // 중국 CSL (현행 샐러리캡 체제)
  j2: 0.615,      // 일본 J2
};

/**
 * 스탯 기반 객관적 활약도 점수(0~100) 자동 산출 헬퍼
 * 웹사이트 DB 스탯 컬럼에 맞게 가중치를 연결해 사용
 */
export function estimatePerfScore(params: {
  position: Position;
  minutes: number;
  goals?: number;
  assists?: number;
  cleanSheets?: number;
  avgRating?: number;     // 10점 만점 기준 (예: 7.1)
  awardTier?: 'none' | 'best11' | 'mvp_or_topscorer';
}): number {
  const { position, minutes, goals = 0, assists = 0, cleanSheets = 0, avgRating, awardTier = 'none' } = params;
  const per90 = minutes > 0 ? 90 / minutes : 0;

  // 1) 기본 평점 또는 출전 비중 기반 베이스 (50~78)
  let score = avgRating ? Math.min(86, Math.max(48, (avgRating - 5.5) * 18 + 52)) : 60 + Math.min(16, (minutes / 2500) * 16);

  // 2) 포지션별 공격포인트/클린시트 보정
  if (position === 'FW' || position === 'WG') {
    score += Math.min(18, (goals * 1.0 + assists * 0.7) * per90 * 22);
  } else if (position === 'AM' || position === 'CM') {
    score += Math.min(15, (goals * 1.1 + assists * 0.9) * per90 * 24);
  } else if (position === 'GK') {
    score += Math.min(14, (cleanSheets / Math.max(1, minutes / 90)) * 28);
  } else {
    score += Math.min(10, (goals + assists) * per90 * 25 + (cleanSheets / Math.max(1, minutes / 90)) * 12);
  }

  // 3) 수상 보너스
  if (awardTier === 'best11') score += 5;
  if (awardTier === 'mvp_or_topscorer') score += 9;

  return Math.round(Math.min(95, Math.max(40, score)));
}

/** KPV-D: 국내 이적시장 전용 공식 */
export function calculateKpvDomestic(
  p: PlayerKpvInput,
  buyerTier: DomesticBuyerTier = 'big'
): KpvResult {
  const vBase = p.league === 'k1' ? 7.942 : 7.942 * 0.914;
  const r = Math.sqrt(Math.min(1, p.minutes / 1800));
  const pAdj = p.perfScore * (0.45 + 0.55 * r);
  const dLow = p.minutes >= 900 ? 1.0 : 0.55 + 0.45 * (p.minutes / 900);
  const mPerf = (0.30 + 1.85 * Math.pow(pAdj / 100, 1.49)) * dLow;

  const mAge = p.age <= 24
    ? 1.12 - 0.02 * (p.age - 20)
    : 1.04 * Math.exp(-0.049 * (p.age - 24));

  const mPos = POS_DOM[p.position];
  const mContract = 1.15 * (1 - Math.exp(-0.675 * Math.max(0.3, p.contractYears)));
  const mMil = p.militaryStatus === 'unmil' ? 0.702 : p.militaryStatus === 'foreign' ? 1.229 : 1.0;
  const mIntl = p.intlLevel === 'nt' ? 1.14 : p.intlLevel === 'u23' ? 1.06 : 1.0;
  const mTier = buyerTier === 'big' ? 1.0 : buyerTier === 'mid' ? 0.831 : 0.705;
  const mDistress = p.isDistress ? 0.65 : 1.0;

  const raw = vBase * mPerf * mAge * mPos * mContract * mMil * mIntl * mTier * mDistress;
  const isBuyoutCapped = p.buyoutKrw != null && raw > p.buyoutKrw;
  const valueKrw = Number((isBuyoutCapped ? p.buyoutKrw! : raw).toFixed(1));
  const rangeMinKrw = Number((valueKrw * 0.80).toFixed(1));
  const rangeMaxKrw = Number(
    (p.buyoutKrw != null ? Math.min(valueKrw * 1.20, p.buyoutKrw) : valueKrw * 1.20).toFixed(1)
  );

  return {
    track: 'domestic',
    valueKrw,
    valueEurM: Number((valueKrw / EUR_TO_KRW_EOK).toFixed(2)),
    rangeMinKrw,
    rangeMaxKrw,
    isBuyoutCapped,
    breakdown: { vBase, mPerf, mAge, mPos, mContract, mMil, mIntl, mTier, mDistress },
  };
}

/** KPV-G: 해외 진출 시장 전용 공식 */
export function calculateKpvOverseas(
  p: PlayerKpvInput,
  buyerMarket: OverseasBuyerMarket = 'eu_mid'
): KpvResult {
  const vBase = p.league === 'k1' ? 11.633 : 11.633 * 0.716;
  const r = Math.sqrt(Math.min(1, p.minutes / 1800));
  const pAdj = p.perfScore * (0.40 + 0.60 * r);
  const dLow = p.minutes >= 900 ? 1.0 : 0.50 + 0.50 * (p.minutes / 900);
  const mPerf = (0.30 + 2.20 * Math.pow(pAdj / 100, 1.934)) * dLow;

  const isEurope = buyerMarket === 'big5' || buyerMarket === 'eu_mid';
  let mAge: number;
  if (p.age <= 21) {
    mAge = 1.0 + 0.121 * (22 - p.age);
  } else if (p.age <= 26) {
    mAge = 1.0 - 0.04 * (p.age - 22);
  } else {
    const k = isEurope ? 0.178 : 0.010;
    mAge = 0.84 * Math.exp(-k * (p.age - 26));
  }

  const mPos = POS_OVERSEAS[p.position];
  const mContract = 1.22 * (1 - Math.exp(-0.85 * Math.max(0.3, p.contractYears - 0.25)));

  let mMil = 1.0;
  if (p.militaryStatus === 'unmil') {
    mMil = p.age <= 20 ? 0.92 : p.age <= 23 ? 0.78 : p.age <= 26 ? 0.55 : 0.35;
  }

  const mIntl = p.intlLevel === 'nt' ? 1.191 : p.intlLevel === 'u23' ? 1.10 : 1.0;
  const mBuyer = BUYER_OVERSEAS[buyerMarket];

  const raw = vBase * mPerf * mAge * mPos * mContract * mMil * mIntl * mBuyer;
  const isBuyoutCapped = p.buyoutKrw != null && raw > p.buyoutKrw;
  const valueKrw = Number((isBuyoutCapped ? p.buyoutKrw! : raw).toFixed(1));
  const rangeMinKrw = Number((valueKrw * 0.80).toFixed(1));
  const rangeMaxKrw = Number(
    (p.buyoutKrw != null ? Math.min(valueKrw * 1.20, p.buyoutKrw) : valueKrw * 1.20).toFixed(1)
  );

  return {
    track: 'overseas',
    valueKrw,
    valueEurM: Number((valueKrw / EUR_TO_KRW_EOK).toFixed(2)),
    rangeMinKrw,
    rangeMaxKrw,
    isBuyoutCapped,
    breakdown: { vBase, mPerf, mAge, mPos, mContract, mMil, mIntl, mBuyer },
  };
}

/** 선수가치 화면 필터링 & 정렬 유틸리티 */
export interface KpvFilterState {
  search?: string;
  maxAge?: number | null;          // N살 이하 (예: 22, 23, 25)
  minAge?: number | null;
  positions?: Position[];          // 다중 선택
  leagues?: League[];
  clubs?: string[];
  militaryStatuses?: MilitaryStatus[];
  minValueKrw?: number | null;
  maxValueKrw?: number | null;
  onlyExpiringContract?: boolean;  // 잔여 계약 1년 이하
  onlyWithBuyout?: boolean;
  sortBy?: 'value_desc' | 'value_asc' | 'age_asc' | 'perf_desc' | 'minutes_desc';
}

export function filterAndSortPlayers<T extends PlayerKpvInput & { kpv: KpvResult }>(
  players: T[],
  f: KpvFilterState
): T[] {
  const q = f.search?.trim().toLowerCase();
  const filtered = players.filter((p) => {
    if (q && !p.name.toLowerCase().includes(q) && !p.club.toLowerCase().includes(q)) return false;
    if (f.maxAge != null && p.age > f.maxAge) return false;
    if (f.minAge != null && p.age < f.minAge) return false;
    if (f.positions?.length && !f.positions.includes(p.position)) return false;
    if (f.leagues?.length && !f.leagues.includes(p.league)) return false;
    if (f.clubs?.length && !f.clubs.includes(p.club)) return false;
    if (f.militaryStatuses?.length && !f.militaryStatuses.includes(p.militaryStatus)) return false;
    if (f.minValueKrw != null && p.kpv.valueKrw < f.minValueKrw) return false;
    if (f.maxValueKrw != null && p.kpv.valueKrw > f.maxValueKrw) return false;
    if (f.onlyExpiringContract && p.contractYears > 1.0) return false;
    if (f.onlyWithBuyout && p.buyoutKrw == null) return false;
    return true;
  });

  const sortBy = f.sortBy ?? 'value_desc';
  return [...filtered].sort((a, b) => {
    if (sortBy === 'value_desc') return b.kpv.valueKrw - a.kpv.valueKrw;
    if (sortBy === 'value_asc') return a.kpv.valueKrw - b.kpv.valueKrw;
    if (sortBy === 'age_asc') return a.age - b.age || b.kpv.valueKrw - a.kpv.valueKrw;
    if (sortBy === 'perf_desc') return b.perfScore - a.perfScore;
    return b.minutes - a.minutes;
  });
}
