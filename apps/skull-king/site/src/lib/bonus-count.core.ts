import { type BonusCounts, type BonusKind, selectMaximumBonusCount } from '@domain/scoring.core';

const NO_CARD = 0;
const ONE_CARD = 1;

// @FollowsBlueprint utils-pure-module
export function isBonusFull(bonuses: BonusCounts, kind: BonusKind, hasExpansion: boolean): boolean {
  return bonuses[kind] >= selectMaximumBonusCount(kind, hasExpansion);
}

export function hasBonus(bonuses: BonusCounts, kind: BonusKind): boolean {
  return bonuses[kind] > NO_CARD;
}

export interface BonusEdit {
  readonly bonuses: Partial<BonusCounts>;
  readonly seenBonuses: Partial<BonusCounts>;
}

function changeBonus(seen: BonusCounts, kind: BonusKind, count: number): BonusEdit {
  return { bonuses: { [kind]: count }, seenBonuses: { [kind]: seen[kind] } };
}

export function addBonus(seen: BonusCounts, kind: BonusKind, hasExpansion: boolean): BonusEdit {
  const maximum = selectMaximumBonusCount(kind, hasExpansion);
  return changeBonus(seen, kind, Math.min(maximum, seen[kind] + ONE_CARD));
}

export function removeBonus(seen: BonusCounts, kind: BonusKind): BonusEdit {
  return changeBonus(seen, kind, Math.max(NO_CARD, seen[kind] - ONE_CARD));
}
