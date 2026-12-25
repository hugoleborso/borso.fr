import type { SeatView } from '@domain/views/seat-view.types';
import type { GameCache } from './game-cache.core';

export interface SettledGame {
  readonly roll: number | null;
  readonly game: GameCache;
}

function holdHandCounts(now: SeatView, before: SeatView): SeatView['seats'] {
  return now.seats.map((seat) => {
    const held = before.seats.find((candidate) => candidate.seat === seat.seat);
    return { ...seat, handCount: held?.handCount ?? seat.handCount };
  });
}

// @FollowsBlueprint core-view-projection
export function settleGame(game: GameCache): SettledGame {
  return { roll: game.view.diceHistory.at(-1)?.revision ?? null, game };
}

export function isRollTumbling(now: SettledGame, settled: SettledGame): boolean {
  return now.game.code === settled.game.code && now.roll !== null && now.roll !== settled.roll;
}

export function holdRoll(now: GameCache, before: GameCache): GameCache {
  const { ownHand, bank, cities } = before.view;
  const seats = holdHandCounts(now.view, before.view);
  return {
    ...now,
    log: before.log,
    harvest: before.harvest,
    view: { ...now.view, seats, ownHand, bank, cities },
  };
}
