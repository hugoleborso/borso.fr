import type { ProgressCardDraw } from '../action.types';
import { requireEntry } from '../board/board-graph.core';
import type { DicePair, DieFace } from '../dice.types';
import type { SeatIndex } from '../game-settings.types';
import type { GameState } from '../game-state.types';
import { IllegalStateError } from '../illegal-state.core';
import { listSeatsAfter, requireTurn } from '../rules/game-access.core';
import { changeCount, readCount } from '../rules/hand.core';
import {
  readCitiesSeat,
  requireCities,
  updateCities,
  updateCitiesSeat,
} from './cities-access.core';
import {
  IMPROVEMENT_TRACKS,
  type ImprovementTrack,
  PROGRESS_CARDS,
  type ProgressCardCounts,
  type ProgressCardKind,
} from './cities.types';
import { readImprovement } from './improvement.core';

export const PROGRESS_HAND_LIMIT = 4;

const PROGRESS_VICTORY_POINT_CARDS: ReadonlySet<ProgressCardKind> = new Set([
  'science-victory-point',
  'politics-victory-point',
]);

const CARD_TRACKS: ReadonlyMap<string, ImprovementTrack> = new Map(
  IMPROVEMENT_TRACKS.flatMap((track) =>
    PROGRESS_CARDS[track].map((kind): [ProgressCardKind, ImprovementTrack] => [kind, track]),
  ),
);

// @FollowsBlueprint core-decision
export function readCardTrack(kind: ProgressCardKind): ImprovementTrack {
  return requireEntry(CARD_TRACKS, kind);
}

export function readRedDie(dice: DicePair): DieFace {
  return dice[1];
}

export function countProgressCards(cards: ProgressCardCounts): number {
  return Object.values(cards).reduce((total, count) => total + count, 0);
}

export function listProgressDrawers(
  state: GameState,
  track: ImprovementTrack,
  redDie: DieFace,
): SeatIndex[] {
  const roller = requireTurn(state).seat;
  return [roller, ...listSeatsAfter(state, roller)].filter((seat) => {
    const level = readImprovement(state, seat, track);
    const held = countProgressCards(readCitiesSeat(state, seat).progressCards);
    return level > 0 && redDie <= level + 1 && held < PROGRESS_HAND_LIMIT;
  });
}

export function takeProgressCard(
  state: GameState,
  track: ImprovementTrack,
  draw: ProgressCardDraw,
): GameState {
  const fromDeck = updateCities(state, (cities) => ({
    progressDecks: {
      ...cities.progressDecks,
      [track]: changeCount(cities.progressDecks[track], draw.card, -1),
    },
  }));
  return updateCitiesSeat(fromDeck, draw.seat, (current) =>
    PROGRESS_VICTORY_POINT_CARDS.has(draw.card)
      ? { progressVictoryPoints: current.progressVictoryPoints + 1 }
      : { progressCards: changeCount(current.progressCards, draw.card, 1) },
  );
}

export function drawProgressCards(
  state: GameState,
  track: ImprovementTrack,
  redDie: DieFace,
  draws: readonly ProgressCardDraw[],
  revision: number,
): GameState {
  const drawers = listProgressDrawers(state, track, redDie);
  const expected = Math.min(
    drawers.length,
    countProgressCards(requireCities(state).progressDecks[track]),
  );
  if (draws.length !== expected) {
    throw new IllegalStateError(`Record ${revision} draws ${draws.length} cards, not ${expected}`);
  }
  return draws.reduce((drawn, draw, index) => {
    const deck = requireCities(drawn).progressDecks[track];
    if (draw.seat !== drawers[index] || readCount(deck, draw.card) === 0) {
      throw new IllegalStateError(`Record ${revision} draws a ${draw.card} for seat ${draw.seat}`);
    }
    return takeProgressCard(drawn, track, draw);
  }, state);
}

export function returnCardToDeck(
  state: GameState,
  seat: SeatIndex,
  kind: ProgressCardKind,
): GameState {
  const track = readCardTrack(kind);
  const spent = updateCitiesSeat(state, seat, (current) => ({
    progressCards: changeCount(current.progressCards, kind, -1),
  }));
  return updateCities(spent, (cities) => ({
    progressDecks: {
      ...cities.progressDecks,
      [track]: changeCount(cities.progressDecks[track], kind, 1),
    },
  }));
}
