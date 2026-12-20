import type { SeatIndex } from '../game-settings.types';
import type { Deadline, GameState } from '../game-state.types';

const MILLISECONDS_PER_SECOND = 1000;

export const BUILD_WINDOW_SECONDS = 20;

export function addSeconds(occurredAt: string, seconds: number): string {
  return new Date(Date.parse(occurredAt) + seconds * MILLISECONDS_PER_SECOND).toISOString();
}

function withoutKind(deadlines: readonly Deadline[], kind: Deadline['kind']): Deadline[] {
  return deadlines.filter((deadline) => deadline.kind !== kind);
}

// @FollowsBlueprint core-decision
export function scheduleTurnTimer(
  state: GameState,
  seat: SeatIndex,
  occurredAt: string,
): GameState {
  const seconds = state.settings.turnTimerSeconds;
  const others = withoutKind(state.deadlines, 'turn-timer');
  return {
    ...state,
    deadlines:
      seconds === null
        ? others
        : [...others, { kind: 'turn-timer', seat, at: addSeconds(occurredAt, seconds) }],
  };
}

export function scheduleBuildWindow(
  state: GameState,
  seat: SeatIndex,
  occurredAt: string,
): GameState {
  return {
    ...state,
    deadlines: [
      ...withoutKind(withoutKind(state.deadlines, 'turn-timer'), 'build-window'),
      { kind: 'build-window', seat, at: addSeconds(occurredAt, BUILD_WINDOW_SECONDS) },
    ],
  };
}

export function clearBuildWindowDeadline(state: GameState): GameState {
  return { ...state, deadlines: withoutKind(state.deadlines, 'build-window') };
}
