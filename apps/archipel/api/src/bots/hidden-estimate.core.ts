import { type HandCardCounts, RESOURCES, type Resource } from '@domain/board/board.types';
import { requireTile, requireVertex } from '@domain/board/board-graph.core';
import { readNumberToken, readTerrain } from '@domain/board/coast.core';
import { countPips } from '@domain/board/harvest-score.core';
import { selectMapSize } from '@domain/board/map-recipe.core';
import type { SeatIndex } from '@domain/game-settings.types';
import { DEVELOPMENT_CARDS, type DevelopmentCardCounts } from '@domain/game-state.types';
import { DEVELOPMENT_DECKS } from '@domain/rules/development-card.core';
import { HAND_CARDS, addCards, changeCount, countCards, readCount } from '@domain/rules/hand.core';
import type { SeatView } from '@domain/views/seat-view.types';
import { listLegalOfType, readOwnHand, readPublicState } from './bot-view.core';

export type ResourceMix = Readonly<Record<Resource, number>>;

const PRODUCING_LEVEL = { settlement: 1, city: 2 } as const;
const EMPTY_MIX: ResourceMix = { wood: 0, brick: 0, wheat: 0, wool: 0, ore: 0 };

function countRollsOf(view: SeatView, token: number | null): number {
  return view.diceHistory.filter((roll) => roll.dice[0] + roll.dice[1] === token).length;
}

// @FollowsBlueprint core-decision
export function measureResourceMix(view: SeatView, seat: SeatIndex): ResourceMix {
  return view.buildings
    .filter((building) => building.seat === seat)
    .reduce(
      (mix, building) =>
        requireVertex(view.board, building.vertex).tiles.reduce((sum, tileId) => {
          const face = requireTile(view.board, tileId).face;
          const resource = RESOURCES.find((candidate) => candidate === readTerrain(face));
          if (resource === undefined) return sum;
          const seen = countPips(face) + countRollsOf(view, readNumberToken(face));
          return { ...sum, [resource]: sum[resource] + PRODUCING_LEVEL[building.kind] * seen };
        }, mix),
      EMPTY_MIX,
    );
}

export function shareOut<TKey extends string>(
  total: number,
  keys: readonly TKey[],
  weightOf: (key: TKey) => number,
): Partial<Record<TKey, number>> {
  const sum = keys.reduce((running, key) => running + weightOf(key), 0);
  const parts = keys.map((key) => {
    const exact = sum === 0 ? total / keys.length : (total * weightOf(key)) / sum;
    return { key, exact, count: Math.floor(exact) };
  });
  const left = total - parts.reduce((running, part) => running + part.count, 0);
  const bumped = new Set(
    parts
      .toSorted((first, second) => second.exact - second.count - (first.exact - first.count))
      .slice(0, left)
      .map((part) => part.key),
  );
  return parts.reduce<Partial<Record<TKey, number>>>(
    (counts, part) => ({ ...counts, [part.key]: part.count + (bumped.has(part.key) ? 1 : 0) }),
    {},
  );
}

function readPledgedCards(view: SeatView, seat: SeatIndex): HandCardCounts {
  const confirmable = new Set(
    listLegalOfType(view, 'confirm-trade')
      .filter((action) => action.partner === seat)
      .map((action) => action.offer),
  );
  const pledges = view.trades
    .filter((offer) => confirmable.has(offer.id))
    .flatMap((offer) =>
      offer.answers
        .filter((entry) => entry.seat === seat)
        .map(({ answer }) => (answer.kind === 'counter' ? answer.give : offer.receive)),
    );
  return HAND_CARDS.reduce<HandCardCounts>(
    (held, card) =>
      changeCount(held, card, Math.max(0, ...pledges.map((pledge) => readCount(pledge, card)))),
    {},
  );
}

export function estimateHand(view: SeatView, seat: SeatIndex): HandCardCounts {
  const mix = measureResourceMix(view, seat);
  const pledged = readPledgedCards(view, seat);
  const unknown = readPublicState(view, seat).handCount - countCards(pledged);
  return addCards(
    shareOut(unknown, RESOURCES, (resource) => mix[resource]),
    pledged,
  );
}

export function measureChanceToHold(view: SeatView, seat: SeatIndex, resource: Resource): number {
  const mix = measureResourceMix(view, seat);
  const sum = RESOURCES.reduce((running, current) => running + mix[current], 0);
  const share = sum === 0 ? 1 / RESOURCES.length : mix[resource] / sum;
  return 1 - (1 - share) ** readPublicState(view, seat).handCount;
}

export function estimateDevelopmentDeck(view: SeatView): DevelopmentCardCounts {
  const initial = DEVELOPMENT_DECKS[selectMapSize(view.settings.seatCount)];
  const own = readOwnHand(view).developmentCards;
  const playedKnights = view.seats.reduce((total, current) => total + current.playedKnights, 0);
  return shareOut(view.deckCounts.developmentCards, DEVELOPMENT_CARDS, (card) => {
    const seen = readCount(own, card) + (card === 'knight' ? playedKnights : 0);
    return Math.max(0, readCount(initial, card) - seen);
  });
}
