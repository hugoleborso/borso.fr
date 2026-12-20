import type { Commodity, HandCard, Resource } from '../board/board.types';
import type { BuildingKind, GameState } from '../game-state.types';

const CARDS_PER_SETTLEMENT = 1;
const CARDS_PER_CITY = 2;
const COMMODITIES_PER_CITY = 1;

export const COMMODITY_TERRAINS: Readonly<Record<Commodity, Resource>> = {
  paper: 'wood',
  cloth: 'wool',
  coin: 'ore',
};

const COMMODITY_PRODUCING_TERRAINS: ReadonlySet<HandCard> = new Set(
  Object.values(COMMODITY_TERRAINS),
);

function isCommodity(card: HandCard): card is Commodity {
  return Object.hasOwn(COMMODITY_TERRAINS, card);
}

// @FollowsBlueprint core-lookup-table
export function readProducingTerrain(card: HandCard): Resource {
  return isCommodity(card) ? COMMODITY_TERRAINS[card] : card;
}

export function countProducedCards(
  state: Pick<GameState, 'cities'>,
  kind: BuildingKind,
  card: HandCard,
): number {
  const hasCities = state.cities !== null;
  if (isCommodity(card)) return kind === 'city' && hasCities ? COMMODITIES_PER_CITY : 0;
  if (kind === 'settlement') return CARDS_PER_SETTLEMENT;
  return hasCities && COMMODITY_PRODUCING_TERRAINS.has(card)
    ? CARDS_PER_CITY - COMMODITIES_PER_CITY
    : CARDS_PER_CITY;
}
