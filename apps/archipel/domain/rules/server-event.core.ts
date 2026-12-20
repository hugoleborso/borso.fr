import type { Refusal, ServerEvent } from '../action.types';
import type { GameState } from '../game-state.types';
import { requireAt } from '../board/board-graph.core';
import { prepareRushRoll } from '../combinations/rush-roll.core';
import { prepareCloseBuildWindow } from './build-window.core';
import { scheduleTurnTimer } from './deadline.core';
import { isSeatAtTable, requireSeat, updateSeat } from './game-access.core';
import { decidePlay, type Play, requireOutcome } from './play.core';
import { listSnakeOrder } from './setup.core';
import { prepareExpireOffer } from './trade.core';

function refuseStart(state: GameState, rosterSize: number): Refusal | null {
  if (state.phase !== 'lobby') return 'wrong-phase';
  return rosterSize === state.settings.seatCount ? null : 'not-enough-seats';
}

function prepareStart(
  state: GameState,
  event: ServerEvent & { readonly type: 'game-started' },
): Play {
  return decidePlay(refuseStart(state, event.roster.length), (context) => {
    const order = listSnakeOrder(state.seats.length, requireOutcome(context, 'firstSeat'));
    const started: GameState = {
      ...state,
      phase: 'setup',
      seats: state.seats.map((current) => ({
        ...current,
        controller: requireAt(event.roster, current.seat),
      })),
      setup: { order, step: 0, awaiting: 'settlement', lastBuilding: null },
    };
    return scheduleTurnTimer(started, requireAt(order, 0), context.at);
  });
}

function refuseResume(state: GameState, seat: number): Refusal | null {
  if (!isSeatAtTable(state, seat)) return 'seat-not-yours';
  return requireSeat(state, seat).controller.kind === 'taken-over' ? null : 'nothing-to-decide';
}

// @FollowsBlueprint core-decision-table-for-a-lifecycle
export function prepareServerEvent(state: GameState, event: ServerEvent): Play {
  switch (event.type) {
    case 'game-started':
      return prepareStart(state, event);
    case 'seat-taken-over':
      return decidePlay(isSeatAtTable(state, event.seat) ? null : 'seat-not-yours', (context) =>
        updateSeat(state, event.seat, (current) => ({
          ...current,
          controller: { kind: 'taken-over', reason: event.reason, since: context.at },
        })),
      );
    case 'seat-resumed':
      return decidePlay(refuseResume(state, event.seat), () =>
        updateSeat(state, event.seat, (current) => ({ ...current, controller: { kind: 'human' } })),
      );
    case 'build-window-closed':
      return prepareCloseBuildWindow(state, event.seat);
    case 'offer-expired':
      return prepareExpireOffer(state, event.offer);
    case 'rush-rolled':
      return prepareRushRoll(state, event.interval);
  }
}
