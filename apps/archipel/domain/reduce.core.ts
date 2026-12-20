import type {
  Action,
  ActionRecord,
  Actor,
  Refusal,
  ServerEvent,
  ServerEventType,
} from './action.types';
import { prepareCitiesAction } from './cities/cities-handlers.core';
import { prepareCitiesRoll } from './cities/cities-roll.core';
import type { CitiesAction } from './cities/cities.types';
import type { SeatIndex } from './game-settings.types';
import type { GameState } from './game-state.types';
import { IllegalStateError } from './illegal-state.core';
import { isRushRunning } from './rush/rush-clock.core';
import { prepareRushAction, prepareRushSeatAction } from './rush/rush-handlers.core';
import type { RushAction } from './rush/rush.types';
import { prepareDiscard, prepareMoveBlocker, prepareSteal } from './rules/blocker.core';
import { prepareCity, prepareRoad, prepareSettlement } from './rules/build.core';
import { preparePassBuildWindow } from './rules/build-window.core';
import {
  prepareBuyDevelopmentCard,
  preparePlayDevelopmentCard,
} from './rules/development-card.core';
import { type Play, refusePlay } from './rules/play.core';
import { prepareRoll } from './rules/roll.core';
import { prepareServerEvent } from './rules/server-event.core';
import { prepareSetupRoad, prepareSetupSettlement } from './rules/setup.core';
import {
  prepareAnswer,
  prepareBankTrade,
  prepareConfirm,
  prepareOffer,
  prepareWithdraw,
} from './rules/trade.core';
import { prepareEndTurn } from './rules/turn-flow.core';
import { settleVictory } from './rules/victory.core';
import { preparePirateMove } from './sea/pirate.core';
import { followSeaPlacement, prepareSeaAction } from './sea/sea-handlers.core';
import type { SeaAction } from './sea/sea.types';

export type ReduceResult =
  | { readonly kind: 'applied'; readonly state: GameState }
  | { readonly kind: 'refused'; readonly refusal: Refusal };

function prepareSeatAction(state: GameState, seat: SeatIndex, action: Action): Play {
  switch (action.type) {
    case 'place-settlement':
      return state.phase === 'setup'
        ? prepareSetupSettlement(state, seat, action.vertex)
        : prepareSettlement(state, seat, action.vertex);
    case 'place-road':
      return state.phase === 'setup'
        ? prepareSetupRoad(state, seat, action.edge)
        : prepareRoad(state, seat, action.edge);
    case 'place-city':
      return prepareCity(state, seat, action.vertex);
    case 'buy-development-card':
      return prepareBuyDevelopmentCard(state, seat);
    case 'play-development-card':
      return preparePlayDevelopmentCard(state, seat, action.card);
    case 'roll':
      return state.cities === null ? prepareRoll(state, seat) : prepareCitiesRoll(state, seat);
    case 'discard':
      return prepareDiscard(state, seat, action.cards);
    case 'move-blocker':
      return action.blocker === 'pirate'
        ? preparePirateMove(state, seat, action.tile)
        : prepareMoveBlocker(state, seat, action.blocker, action.tile);
    case 'steal':
      return prepareSteal(state, seat, action.victim);
    case 'offer-trade':
      return prepareOffer(state, seat, action, action.recipients);
    case 'answer-trade':
      return prepareAnswer(state, seat, action.offer, action.answer);
    case 'confirm-trade':
      return prepareConfirm(state, seat, action.offer, action.partner);
    case 'withdraw-trade':
      return prepareWithdraw(state, seat, action.offer);
    case 'trade-with-bank':
      return prepareBankTrade(state, seat, action);
    case 'end-turn':
      return prepareEndTurn(state, seat);
    case 'pass-build-window':
      return preparePassBuildWindow(state, seat);
    default:
      return prepareExpansionAction(state, seat, action.type, action);
  }
}

type ExpansionAction = RushAction | SeaAction | CitiesAction;
type ExpansionActionType = ExpansionAction['type'];
type ExpansionActionOf = {
  readonly [Type in ExpansionActionType]: Extract<ExpansionAction, { readonly type: Type }>;
};
type ExpansionHandlers = {
  readonly [Type in ExpansionActionType]: (
    state: GameState,
    seat: SeatIndex,
    action: ExpansionActionOf[Type],
  ) => Play;
};

const EXPANSION_HANDLERS: ExpansionHandlers = {
  'vote-done': prepareRushAction,
  'place-ship': prepareSeaAction,
  'move-ship': prepareSeaAction,
  'choose-gold': prepareSeaAction,
  'improve-city': prepareCitiesAction,
  'build-city-wall': prepareCitiesAction,
  'build-defender': prepareCitiesAction,
  'activate-defender': prepareCitiesAction,
  'promote-defender': prepareCitiesAction,
  'move-defender': prepareCitiesAction,
  'displace-defender': prepareCitiesAction,
  'chase-blocker': prepareCitiesAction,
  'play-progress-card': prepareCitiesAction,
  'discard-progress-card': prepareCitiesAction,
  'choose-aqueduct-resource': prepareCitiesAction,
  'choose-pillaged-city': prepareCitiesAction,
  'relocate-defender': prepareCitiesAction,
  'choose-progress-reward': prepareCitiesAction,
  'give-commodity': prepareCitiesAction,
  'give-cards': prepareCitiesAction,
  'take-cards': prepareCitiesAction,
  'take-progress-card': prepareCitiesAction,
  'remove-defender': prepareCitiesAction,
  'place-deserted-defender': prepareCitiesAction,
};

function prepareExpansionAction<Type extends ExpansionActionType>(
  state: GameState,
  seat: SeatIndex,
  type: Type,
  action: ExpansionActionOf[Type],
): Play {
  const handler: ExpansionHandlers[Type] = EXPANSION_HANDLERS[type];
  return handler(state, seat, action);
}

function prepareSeatActionAtSea(state: GameState, seat: SeatIndex, action: Action): Play {
  return followSeaPlacement(state, seat, action, prepareSeatAction(state, seat, action));
}

// @FollowsBlueprint core-decision-table-for-a-lifecycle
export function prepareAction(state: GameState, seat: SeatIndex, action: Action): Play {
  return prepareRecordPlay(state, seat, action);
}

const SERVER_EVENT_KINDS: Readonly<Record<ServerEventType, true>> = {
  'game-started': true,
  'seat-taken-over': true,
  'seat-resumed': true,
  'build-window-closed': true,
  'offer-expired': true,
  'rush-rolled': true,
};

export function isServerEvent(entry: Action | ServerEvent): entry is ServerEvent {
  return Object.hasOwn(SERVER_EVENT_KINDS, entry.type);
}

function prepareRecordPlay(
  state: GameState,
  seat: SeatIndex | null,
  entry: Action | ServerEvent,
): Play {
  if (state.phase === 'finished') return refusePlay('game-finished');
  if (isServerEvent(entry)) return prepareServerEvent(state, entry);
  if (seat === null) return refusePlay('seat-not-yours');
  return isRushRunning(state)
    ? prepareRushSeatAction(state, seat, entry, prepareSeatActionAtSea)
    : prepareSeatActionAtSea(state, seat, entry);
}

function readActingSeat(actor: Actor): SeatIndex | null {
  return actor.kind === 'clock' ? null : actor.seat;
}

export function reduceRecord(state: GameState, record: ActionRecord): ReduceResult {
  if (record.revision !== state.revision + 1) {
    throw new IllegalStateError(
      `Record ${record.revision} cannot follow revision ${state.revision}`,
    );
  }
  const play = prepareRecordPlay(state, readActingSeat(record.actor), record.action);
  if (play.refusal !== null) return { kind: 'refused', refusal: play.refusal };
  const applied = play.apply({ outcome: record.outcome, at: record.at, revision: record.revision });
  return { kind: 'applied', state: { ...settleVictory(applied), revision: record.revision } };
}

export function reduceAll(initial: GameState, records: readonly ActionRecord[]): GameState {
  return records.reduce((state, record) => {
    const reduced = reduceRecord(state, record);
    if (reduced.kind === 'refused') {
      throw new IllegalStateError(`Record ${record.revision} was refused: ${reduced.refusal}`);
    }
    return reduced.state;
  }, initial);
}
