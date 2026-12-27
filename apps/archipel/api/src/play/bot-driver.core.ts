import type { RandomDraw } from '@borso/shared/random/seeded-generator';
import type { Action, Actor, ServerEvent } from '@domain/action.types';
import type { BotProfile, SeatIndex } from '@domain/game-settings.types';
import type { GameState, SeatController } from '@domain/game-state.types';
import { TAKEOVER_BOT_PROFILE } from '@domain/rules/deadline.core';
import { requireSeat } from '@domain/rules/game-access.core';
import { buildSeatView } from '@domain/views/seat-view.core';
import { decideBotAction } from '../bots/bot-policy.core';
import { findForcedSteal } from './bot-pace.core';
import { type DueWork, isBotDriven } from './due-work.core';
import type { PickIndex } from './outcome-draw.core';

export const DRAW_RESOLUTION = 4_294_967_296;

// @FollowsBlueprint core-decision
export function readBotProfile(controller: SeatController): BotProfile | null {
  switch (controller.kind) {
    case 'bot':
      return controller.profile;
    case 'taken-over':
      return TAKEOVER_BOT_PROFILE;
    case 'human':
      return null;
  }
}

export function drawWithPick(pick: PickIndex): RandomDraw {
  return () => pick(DRAW_RESOLUTION) / DRAW_RESOLUTION;
}

export function decideDueBotMove(
  state: GameState,
  seat: SeatIndex,
  connectedSeats: readonly SeatIndex[],
  draw: RandomDraw,
): Action | null {
  const profile = readBotProfile(requireSeat(state, seat).controller);
  if (profile === null) return null;
  return decideBotAction(
    buildSeatView(state, { kind: 'seat', seat }, connectedSeats),
    profile,
    draw,
  );
}

export interface ChosenEntry {
  readonly actor: Actor;
  readonly entry: Action | ServerEvent;
}

export function chooseForcedSteal(state: GameState): ChosenEntry | null {
  const steal = findForcedSteal(state);
  if (steal === null) return null;
  const { seat, victim } = steal;
  const kind = isBotDriven(requireSeat(state, seat).controller) ? 'bot' : 'seat';
  return { actor: { kind, seat }, entry: { type: 'steal', victim } };
}

export function resolveDueEntry(
  state: GameState,
  work: DueWork,
  connectedSeats: readonly SeatIndex[],
  draw: RandomDraw,
): ChosenEntry | null {
  if (work.kind === 'event') return { actor: { kind: 'clock' }, entry: work.event };
  if (work.kind === 'forced-steal') return chooseForcedSteal(state);
  const action = decideDueBotMove(state, work.seat, connectedSeats, draw);
  return action === null ? null : { actor: { kind: 'bot', seat: work.seat }, entry: action };
}
