const BASE_BONUS_KINDS = [
  'standardFourteen',
  'blackFourteen',
  'mermaidByPirate',
  'pirateBySkullKing',
  'skullKingByMermaid',
  'loot',
] as const;

export const BONUS_KINDS = [
  ...BASE_BONUS_KINDS,
  'expansionEight',
  'expansionSeven',
  'firstMateCaptured',
  'seaMonsterByDavyJones',
] as const;

export type BonusKind = (typeof BONUS_KINDS)[number];

export type BonusCounts = Readonly<Record<BonusKind, number>>;

export const BONUS_POINTS: BonusCounts = {
  standardFourteen: 10,
  blackFourteen: 20,
  mermaidByPirate: 20,
  pirateBySkullKing: 30,
  skullKingByMermaid: 40,
  loot: 20,
  expansionEight: 5,
  expansionSeven: -5,
  firstMateCaptured: 30,
  seaMonsterByDavyJones: 20,
};

const BASE_MAXIMUM_COUNTS: BonusCounts = {
  standardFourteen: 3,
  blackFourteen: 1,
  mermaidByPirate: 2,
  pirateBySkullKing: 6,
  skullKingByMermaid: 1,
  loot: 2,
  expansionEight: 0,
  expansionSeven: 0,
  firstMateCaptured: 0,
  seaMonsterByDavyJones: 0,
};

const EXPANSION_MAXIMUM_COUNTS: BonusCounts = {
  ...BASE_MAXIMUM_COUNTS,
  pirateBySkullKing: 7,
  expansionEight: 4,
  expansionSeven: 4,
  firstMateCaptured: 1,
  seaMonsterByDavyJones: 3,
};

export const NO_BONUS: BonusCounts = {
  standardFourteen: 0,
  blackFourteen: 0,
  mermaidByPirate: 0,
  pirateBySkullKing: 0,
  skullKingByMermaid: 0,
  loot: 0,
  expansionEight: 0,
  expansionSeven: 0,
  firstMateCaptured: 0,
  seaMonsterByDavyJones: 0,
};

export function listBonusKinds(hasExpansion: boolean): readonly BonusKind[] {
  return hasExpansion ? BONUS_KINDS : BASE_BONUS_KINDS;
}

export function selectMaximumBonusCount(kind: BonusKind, hasExpansion: boolean): number {
  return (hasExpansion ? EXPANSION_MAXIMUM_COUNTS : BASE_MAXIMUM_COUNTS)[kind];
}

const POINTS_PER_TRICK_MADE = 20;
const POINTS_PER_TRICK_MISSED = 10;
const POINTS_PER_CARD_FOR_A_ZERO_BID = 10;

export const DEFAULT_BID = 0;

export const BID_ADJUSTMENTS = [-1, 0, 1] as const;
export type BidAdjustment = (typeof BID_ADJUSTMENTS)[number];

const NO_RASCAL_BET = 0;
const SMALL_RASCAL_BET = 10;
const LARGE_RASCAL_BET = 20;

export const RASCAL_BETS = [NO_RASCAL_BET, SMALL_RASCAL_BET, LARGE_RASCAL_BET] as const;
export type RascalBet = (typeof RASCAL_BETS)[number];

export interface ScoredEntry {
  readonly bid: number | null;
  readonly bidAdjustment: BidAdjustment;
  readonly rascalBet: RascalBet;
  readonly isMissed: boolean;
  readonly tricks: number | null;
  readonly bonuses: BonusCounts;
}

export const UNWRITTEN_ENTRY: ScoredEntry = {
  bid: DEFAULT_BID,
  bidAdjustment: 0,
  rascalBet: NO_RASCAL_BET,
  isMissed: false,
  tricks: null,
  bonuses: NO_BONUS,
};

export function selectFinalBid(entry: ScoredEntry): number | null {
  return entry.bid === null ? null : Math.max(0, entry.bid + entry.bidAdjustment);
}

export function selectTricksTaken(entry: ScoredEntry): number | null {
  return entry.isMissed ? entry.tricks : selectFinalBid(entry);
}

export function sumBonusPoints(bonuses: BonusCounts): number {
  return BONUS_KINDS.reduce((total, kind) => total + bonuses[kind] * BONUS_POINTS[kind], 0);
}

function scoreBid(bid: number, tricks: number, entry: ScoredEntry, cardCount: number): number {
  if (bid === 0) {
    const zeroBidPoints = POINTS_PER_CARD_FOR_A_ZERO_BID * cardCount;
    return tricks === 0 ? zeroBidPoints + sumBonusPoints(entry.bonuses) : -zeroBidPoints;
  }
  if (tricks === bid) return POINTS_PER_TRICK_MADE * bid + sumBonusPoints(entry.bonuses);
  return -POINTS_PER_TRICK_MISSED * Math.abs(bid - tricks);
}

// @FollowsBlueprint domain-shared-selection
export function scoreEntry(entry: ScoredEntry, cardCount: number): number | null {
  const bid = selectFinalBid(entry);
  const tricks = selectTricksTaken(entry);
  if (bid === null || tricks === null) return null;
  const rascalPoints = tricks === bid ? entry.rascalBet : -entry.rascalBet;
  return scoreBid(bid, tricks, entry, cardCount) + rascalPoints;
}

export function isBidMade(entry: ScoredEntry): boolean {
  const bid = selectFinalBid(entry);
  return bid !== null && selectTricksTaken(entry) === bid;
}
