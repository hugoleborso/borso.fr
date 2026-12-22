import type { BotProfile, SeatIndex } from '../game-settings.types';
import type { Deadline, GameState, Phase, SeatController } from '../game-state.types';
import type { SeatAbsence } from '../views/live-message.types';

const MILLISECONDS_PER_SECOND = 1000;

export const BUILD_WINDOW_SECONDS = 20;
export const TAKEOVER_GRACE_MILLISECONDS = 30_000;
export const TAKEOVER_BOT_PROFILE: BotProfile = { level: 'casual', style: 'builder' };

export interface ControlledTable {
  readonly phase: Phase;
  readonly seats: readonly { readonly seat: SeatIndex; readonly controller: SeatController }[];
}

const RESTING_PHASES: ReadonlySet<Phase> = new Set(['lobby', 'finished']);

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

function isHumanControlled(table: ControlledTable, seat: SeatIndex): boolean {
  return table.seats.find((entry) => entry.seat === seat)?.controller.kind === 'human';
}

export function listTakeoverDeadlines(
  table: ControlledTable,
  absences: readonly SeatAbsence[],
): Deadline[] {
  if (RESTING_PHASES.has(table.phase)) return [];
  return absences
    .filter((absence) => isHumanControlled(table, absence.seat))
    .map((absence): Deadline => ({
      kind: 'takeover',
      seat: absence.seat,
      at: new Date(Date.parse(absence.since) + TAKEOVER_GRACE_MILLISECONDS).toISOString(),
    }));
}
