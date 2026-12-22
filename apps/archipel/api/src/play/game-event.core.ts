import type { ActionRecord } from '@domain/action.types';
import type { Expansion, GameSettings, Mode } from '@domain/game-settings.types';
import type { GameStatus } from '@domain/game-state.types';

export type GameEventName =
  | 'game_created'
  | 'seat_claimed'
  | 'game_started'
  | 'game_finished'
  | 'seat_taken_over_by_bot'
  | 'seat_resumed';

export interface GameEvent {
  readonly [field: string]: string | readonly string[];
  readonly event: GameEventName;
  readonly mode: Mode;
  readonly expansions: readonly Expansion[];
}

const EVENT_OF_ENTRY: Readonly<Partial<Record<ActionRecord['action']['type'], GameEventName>>> = {
  'game-started': 'game_started',
  'seat-taken-over': 'seat_taken_over_by_bot',
  'seat-resumed': 'seat_resumed',
};

// @FollowsBlueprint core-projection
export function describeGameEvent(event: GameEventName, settings: GameSettings): GameEvent {
  return { event, mode: settings.mode, expansions: settings.expansions };
}

export function listRecordEvents(
  record: ActionRecord,
  status: GameStatus,
  settings: GameSettings,
): GameEvent[] {
  const fromEntry = EVENT_OF_ENTRY[record.action.type];
  const names: GameEventName[] = [
    ...(fromEntry === undefined ? [] : [fromEntry]),
    ...(status === 'finished' ? ['game_finished' as const] : []),
  ];
  return names.map((name) => describeGameEvent(name, settings));
}
