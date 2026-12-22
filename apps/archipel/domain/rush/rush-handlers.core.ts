import type { Action, Refusal } from '../action.types';
import type { HandCardCounts } from '../board/board.types';
import { fitOwedDecisions, countOwedCards } from '../combinations/owed-decision.core';
import type { SeatIndex } from '../game-settings.types';
import type { GameState, PendingDecision } from '../game-state.types';
import { updateSeat } from '../rules/game-access.core';
import { addCards, removeCards } from '../rules/hand.core';
import { decidePlay, type Play, refusePlay } from '../rules/play.core';
import {
  dropDecisionDelay,
  type RushGame,
  resumeRush,
  scheduleDecisionDelays,
} from './rush-clock.core';
import { settleRushVictory } from './rush-victory.core';
import { prepareVoteDone } from './rush-vote.core';

export type PrepareSeatAction = (state: GameState, seat: SeatIndex, action: Action) => Play;

// @FollowsBlueprint core-decision-table-for-a-lifecycle
export function prepareRushAction(state: GameState, seat: SeatIndex): Play {
  return prepareVoteDone(state, seat);
}

function refuseOutsideRush(action: Action): Refusal | null {
  if (action.type === 'end-turn') return 'wrong-phase';
  const isCounter = action.type === 'answer-trade' && action.answer.kind === 'counter';
  return isCounter ? 'invalid-trade' : null;
}

function viewAsTurn(state: RushGame, seat: SeatIndex, phase: 'main' | 'awaiting-decisions') {
  const { interval } = state.rush;
  const asTurn: GameState = {
    ...state,
    phase,
    turn: { seat, number: interval, hasRolled: true, buildWindow: null },
  };
  return asTurn;
}

interface HeldCards {
  readonly seat: SeatIndex;
  readonly cards: HandCardCounts;
}

interface SeatDeal {
  readonly type: Action['type'];
  readonly partner?: SeatIndex;
}

function listHeldCards(state: GameState, seat: SeatIndex, { partner }: SeatDeal): HeldCards[] {
  return state.seats
    .filter((current) => current.seat === seat || current.seat === partner)
    .map((payer) => ({ seat: payer.seat, cards: countOwedCards(state, payer.seat) }))
    .filter(({ cards }) => Object.keys(cards).length > 0);
}

function changeHands(
  state: GameState,
  held: readonly HeldCards[],
  change: (hand: HandCardCounts, cards: HandCardCounts) => HandCardCounts,
): GameState {
  return held.reduce(
    (changed, { seat, cards }) =>
      updateSeat(changed, seat, (current) => ({ ...current, hand: change(current.hand, cards) })),
    state,
  );
}

interface LiveTable {
  readonly shown: GameState;
  readonly giveBackHeld: (applied: GameState) => GameState;
  readonly before: readonly PendingDecision[];
  readonly after: readonly PendingDecision[];
}

function openLiveTable(state: RushGame, seat: SeatIndex, action: Action): LiveTable {
  const index = state.pending.findIndex((decision) => decision.seat === seat);
  if (index !== -1) {
    return {
      shown: {
        ...viewAsTurn(state, seat, 'awaiting-decisions'),
        pending: state.pending.slice(index, index + 1),
      },
      giveBackHeld: (applied) => applied,
      before: state.pending.slice(0, index),
      after: state.pending.slice(index + 1),
    };
  }
  const held = listHeldCards(state, seat, action);
  return {
    shown: changeHands({ ...viewAsTurn(state, seat, 'main'), pending: [] }, held, removeCards),
    giveBackHeld: (applied) => changeHands(applied, held, addCards),
    before: state.pending,
    after: [],
  };
}

function prepareLiveAction(
  state: RushGame,
  seat: SeatIndex,
  action: Action,
  prepareInTurn: PrepareSeatAction,
): Play {
  const table = openLiveTable(state, seat, action);
  const play = prepareInTurn(table.shown, seat, action);
  return decidePlay(play.refusal, (context) => {
    const applied = play.apply(context);
    const settled = fitOwedDecisions({
      ...table.giveBackHeld(applied),
      phase: 'rush-live',
      turn: null,
      pending: [...table.before, ...applied.pending, ...table.after],
    });
    return scheduleDecisionDelays(dropDecisionDelay(settled, seat), context.at);
  });
}

function preparePausedAction(
  state: RushGame,
  setAside: readonly PendingDecision[],
  seat: SeatIndex,
  action: Action,
  prepareInTurn: PrepareSeatAction,
): Play {
  const { nextBlockerMover } = state.rush;
  const shown = viewAsTurn(state, nextBlockerMover, 'awaiting-decisions');
  const play = prepareInTurn(shown, seat, action);
  return decidePlay(play.refusal, (context) => {
    const applied = play.apply(context);
    const settled: RushGame = { ...applied, rush: state.rush, turn: null };
    return applied.phase === 'main'
      ? resumeRush(settled, setAside, context.at)
      : scheduleDecisionDelays(
          dropDecisionDelay({ ...settled, phase: 'rush-paused' }, seat),
          context.at,
        );
  });
}

export function prepareRushSeatAction(
  state: RushGame,
  seat: SeatIndex,
  action: Action,
  prepareInTurn: PrepareSeatAction,
): Play {
  if (action.type === 'vote-done') return prepareRushAction(state, seat);
  const refusal = refuseOutsideRush(action);
  if (refusal !== null) return refusePlay(refusal);
  const { clock } = state.rush;
  const play =
    clock.kind === 'running'
      ? prepareLiveAction(state, seat, action, prepareInTurn)
      : preparePausedAction(state, clock.setAside, seat, action, prepareInTurn);
  return decidePlay(play.refusal, (context) => settleRushVictory(play.apply(context), seat));
}
