import type { Action, ActionRecord, ActionType, RandomOutcome } from '@domain/action.types';
import type { DicePair, DieFace } from '@domain/dice.types';
import type { Expansion, GameSettings, SeatCount, SeatIndex } from '@domain/game-settings.types';
import type { GameState } from '@domain/game-state.types';
import { requireAt } from '@domain/board/board-graph.core';
import { reduceRecord } from '@domain/reduce.core';
import { createInitialState } from '@domain/rules/initial-state.core';
import { selectSetupSeat } from '@domain/rules/setup.core';
import { buildSeatView } from '@domain/views/seat-view.core';
import type { SeatView } from '@domain/views/seat-view.types';

export const BOARD_FIXTURE_NAMES = ['base', 'large', 'base-sea', 'large-sea', 'cities'] as const;
export type BoardFixtureName = (typeof BOARD_FIXTURE_NAMES)[number];

export const BOARD_FIXTURE_STAGES = ['setup', 'midgame'] as const;
export type BoardFixtureStage = (typeof BOARD_FIXTURE_STAGES)[number];

interface FixtureRecipe {
  readonly seatCount: SeatCount;
  readonly expansions: readonly Expansion[];
}

const RECIPE_OF_FIXTURE: Readonly<Record<BoardFixtureName, FixtureRecipe>> = {
  base: { seatCount: 4, expansions: [] },
  large: { seatCount: 6, expansions: [] },
  'base-sea': { seatCount: 4, expansions: ['sea'] },
  'large-sea': { seatCount: 6, expansions: ['sea'] },
  cities: { seatCount: 4, expansions: ['cities'] },
};

const ACTION_PRIORITY: readonly ActionType[] = [
  'place-city',
  'build-city-wall',
  'build-defender',
  'activate-defender',
  'place-settlement',
  'place-road',
  'place-ship',
  'choose-gold',
  'choose-aqueduct-resource',
  'roll',
  'pass-build-window',
  'end-turn',
];

const ROLL_CYCLE: readonly { readonly red: DieFace; readonly yellow: DieFace }[] = [
  { red: 3, yellow: 3 },
  { red: 4, yellow: 4 },
  { red: 2, yellow: 3 },
  { red: 5, yellow: 4 },
  { red: 1, yellow: 3 },
  { red: 6, yellow: 4 },
  { red: 2, yellow: 1 },
  { red: 5, yellow: 6 },
  { red: 1, yellow: 1 },
  { red: 6, yellow: 6 },
];

const SETUP_PLACEMENTS_SHOWN = 3;

const MIDGAME_ROUNDS = 9;
const STEP_LIMIT = 2000;
const MOMENT = '2026-12-20T10:00:00.000Z';

// @FollowsBlueprint core-decision
export function makeFixtureSettings(name: BoardFixtureName): GameSettings {
  const recipe = RECIPE_OF_FIXTURE[name];
  return {
    mode: 'classic',
    expansions: recipe.expansions,
    dice: 'random',
    mapLayout: 'generated',
    pointTarget: 99,
    friendlyBlocker: false,
    rushClockSeconds: 60,
    turnTimerSeconds: null,
    seatCount: recipe.seatCount,
    mapSeed: `fixture-${name}`,
  };
}

function makeOutcome(state: GameState): RandomOutcome {
  const roll = requireAt(ROLL_CYCLE, state.diceHistory.length % ROLL_CYCLE.length);
  const dice: DicePair = [roll.red, roll.yellow];
  return { firstSeat: 0, dice, eventDie: 'science', progressCards: [] };
}

function applyRecord(state: GameState, record: Omit<ActionRecord, 'revision' | 'revisionSeen'>) {
  const reduced = reduceRecord(state, {
    ...record,
    revision: state.revision + 1,
    revisionSeen: state.revision,
  });
  return reduced.kind === 'applied' ? reduced.state : null;
}

export function startFixtureGame(lobby: GameState): GameState {
  const started = applyRecord(lobby, {
    // Stryker disable next-line ObjectLiteral,StringLiteral: equivalent, the reducer reads a server event's actor only to learn that no seat acts, and any actor that is not a seat reads the same.
    actor: { kind: 'clock' },
    action: {
      type: 'game-started',
      roster: lobby.seats.map(() => ({ kind: 'human' })),
    },
    outcome: { firstSeat: 0 },
    at: MOMENT,
  });
  if (started === null) throw new RangeError('The fixture game could not start');
  return started;
}

function rankAction(action: Action): number {
  return ACTION_PRIORITY.indexOf(action.type);
}

export function rankCandidates(state: GameState, seat: SeatIndex): Action[] {
  const view = buildSeatView(state, { kind: 'seat', seat });
  const scores = new Map(view.harvestHints.map((hint) => [hint.vertex, hint.score]));
  const scoreOf = (action: Action): number =>
    // Stryker disable next-line ConditionalExpression: equivalent, the view lists harvest hints only while every legal action is a settlement, so no other action finds a score.
    action.type === 'place-settlement' ? (scores.get(action.vertex) ?? 0) : 0;
  return view.legalActions
    .filter((action) => ACTION_PRIORITY.includes(action.type))
    .toSorted(
      (left, right) => rankAction(left) - rankAction(right) || scoreOf(right) - scoreOf(left),
    );
}

function tryAction(state: GameState, seat: SeatIndex, action: Action): GameState | null {
  try {
    return applyRecord(state, {
      // Stryker disable next-line StringLiteral: equivalent, the reducer reads the seat of any actor that is not the clock.
      actor: { kind: 'seat', seat },
      action,
      outcome: makeOutcome(state),
      at: MOMENT,
    });
  } catch {
    return null;
  }
}

export function stepFixtureGame(state: GameState): GameState | null {
  for (const seat of state.seats.map((current) => current.seat)) {
    for (const action of rankCandidates(state, seat)) {
      const next = tryAction(state, seat, action);
      if (next !== null) return next;
    }
  }
  return null;
}

export function hasReached(state: GameState, stage: BoardFixtureStage, seatCount: number): boolean {
  const { setup, turn } = state;
  if (stage === 'setup') {
    return (
      setup !== null &&
      state.buildings.length >= SETUP_PLACEMENTS_SHOWN &&
      setup.awaiting === 'settlement'
    );
  }
  if (turn === null) return false;
  return turn.number > MIDGAME_ROUNDS * seatCount && turn.hasRolled;
}

export function driveFixtureGame(
  settings: GameSettings,
  stage: BoardFixtureStage,
  stepLimit = STEP_LIMIT,
): GameState {
  let state = startFixtureGame(createInitialState(settings));
  for (let step = 0; step < stepLimit; step += 1) {
    if (hasReached(state, stage, settings.seatCount)) return state;
    const next = stepFixtureGame(state);
    if (next === null) return state;
    state = next;
  }
  return state;
}

function readActingSeat(state: GameState): SeatIndex {
  return state.turn?.seat ?? selectSetupSeat(state);
}

export function buildFixtureView(name: BoardFixtureName, stage: BoardFixtureStage): SeatView {
  const state = driveFixtureGame(makeFixtureSettings(name), stage);
  return buildSeatView(state, { kind: 'seat', seat: readActingSeat(state) });
}

export function readFixtureName(value: string | null): BoardFixtureName | null {
  return BOARD_FIXTURE_NAMES.find((name) => name === value) ?? null;
}

export function readFixtureStage(value: string | null): BoardFixtureStage {
  return BOARD_FIXTURE_STAGES.find((stage) => stage === value) ?? 'midgame';
}
