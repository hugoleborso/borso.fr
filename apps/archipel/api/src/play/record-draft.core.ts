import type { Action, ActionRecord, Actor, Refusal, ServerEvent } from '@domain/action.types';
import type { GameState, GameStatus } from '@domain/game-state.types';
import { isServerEvent, prepareAction, reduceRecord } from '@domain/reduce.core';
import { type Play, refusePlay } from '@domain/rules/play.core';
import { prepareServerEvent } from '@domain/rules/server-event.core';
import type { LoadedGame, StoredGame } from '../games/game-answer.core';
import { didPlayersSeeTheLastMove } from './bot-pace.core';
import { drawOutcome, type PickIndex } from './outcome-draw.core';

export interface DraftContext {
  readonly records: readonly ActionRecord[];
  readonly revisionSeen: number;
  readonly at: string;
  readonly pick: PickIndex;
}

export type EntryResult =
  | { readonly kind: 'refused'; readonly refusal: Refusal }
  | { readonly kind: 'too-soon' }
  | { readonly kind: 'applied'; readonly record: ActionRecord; readonly state: GameState };

function prepareEntry(state: GameState, actor: Actor, entry: Action | ServerEvent): Play {
  if (isServerEvent(entry)) return prepareServerEvent(state, entry);
  return actor.kind === 'clock'
    ? refusePlay('seat-not-yours')
    : prepareAction(state, actor.seat, entry);
}

// @FollowsBlueprint core-decision
export function applyEntry(
  state: GameState,
  actor: Actor,
  entry: Action | ServerEvent,
  context: DraftContext,
): EntryResult {
  if (
    actor.kind === 'bot' &&
    !didPlayersSeeTheLastMove(state, context.records, actor.seat, entry, context.at)
  ) {
    return { kind: 'too-soon' };
  }
  const play = prepareEntry(state, actor, entry);
  if (play.refusal !== null) return { kind: 'refused', refusal: play.refusal };
  const record: ActionRecord = {
    revision: state.revision + 1,
    actor,
    action: entry,
    outcome: drawOutcome(state, entry, context.pick, actor),
    at: context.at,
    revisionSeen: context.revisionSeen,
  };
  const reduced = reduceRecord(state, record);
  if (reduced.kind === 'refused') return { kind: 'refused', refusal: reduced.refusal };
  return { kind: 'applied', record, state: reduced.state };
}

export function selectGameStatus(state: GameState): GameStatus {
  if (state.phase === 'lobby') return 'lobby';
  return state.phase === 'finished' ? 'finished' : 'live';
}

export function reuseLoaded(previous: LoadedGame | null, game: StoredGame): LoadedGame | null {
  if (previous?.state.revision !== game.revision) return null;
  return { ...previous, game };
}

export function appendToLoaded(
  loaded: LoadedGame,
  state: GameState,
  record: ActionRecord,
): LoadedGame {
  return {
    game: { ...loaded.game, revision: state.revision, status: selectGameStatus(state) },
    records: [...loaded.records, record],
    state,
  };
}
