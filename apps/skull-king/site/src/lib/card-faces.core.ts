import type { BonusKind } from '@domain/scoring.core';

// @FollowsBlueprint component-lookup-table
export const BONUS_CARD_IMAGES: Readonly<Record<BonusKind, string>> = {
  standardFourteen: '/cards/standard-fourteen.jpg',
  blackFourteen: '/cards/black-fourteen.jpg',
  mermaidByPirate: '/cards/mermaid.jpg',
  pirateBySkullKing: '/cards/pirate.jpg',
  skullKingByMermaid: '/cards/skull-king.jpg',
  loot: '/cards/loot.jpg',
  expansionEight: '/cards/expansion-eight.svg',
  expansionSeven: '/cards/expansion-seven.svg',
  firstMateCaptured: '/cards/first-mate-con.jpg',
  seaMonsterByDavyJones: '/cards/davy-jones.jpg',
};

export const KRAKEN_CARD_IMAGE = '/cards/kraken.jpg';

export const WHITE_WHALE_CARD_IMAGE = '/cards/white-whale.jpg';

export const HARRY_CARD_IMAGE = '/cards/harry-the-giant.jpg';

export const RASCAL_CARD_IMAGE = '/cards/rascal-of-roatan.jpg';

export const CARD_IMAGES: readonly string[] = [
  ...Object.values(BONUS_CARD_IMAGES),
  KRAKEN_CARD_IMAGE,
  WHITE_WHALE_CARD_IMAGE,
  HARRY_CARD_IMAGE,
  RASCAL_CARD_IMAGE,
];
