import { mulberry32, type RandomDraw } from '@borso/shared/random/seeded-generator';
import type {
  Action,
  ActionRecord,
  Actor,
  ProgressCardDraw,
  RandomOutcome,
  RevealedTile,
  ServerEvent,
} from '@domain/action.types';
import { type NumberToken, TERRAINS } from '@domain/board/board.types';
import { EVENT_DIE_SIDES } from '@domain/cities/cities-setup.core';
import {
  type ImprovementTrack,
  PROGRESS_CARDS,
  type ProgressCardKind,
} from '@domain/cities/cities.types';
import { listProgressDrawers, readRedDie } from '@domain/cities/progress-draw.core';
import type { DicePair, DieFace } from '@domain/dice.types';
import type { BotProfile, GameSettings, SeatIndex } from '@domain/game-settings.types';
import { DEVELOPMENT_CARDS, type GameState, type SeatController } from '@domain/game-state.types';
import { reduceRecord } from '@domain/reduce.core';
import { listCopies } from '@domain/rules/game-fixture.test-utils';
import { HAND_CARDS, readCount } from '@domain/rules/hand.core';
import { createInitialState } from '@domain/rules/initial-state.core';
import { selectSetupSeat } from '@domain/rules/setup.core';
import { listTilesToReveal } from '@domain/sea/hidden-tile.core';
import { buildSeatView } from '@domain/views/seat-view.core';
import type { SeatView } from '@domain/views/seat-view.types';
import { decideBotAction } from './bot-policy.core';

export const MOMENT = '2026-12-20T10:00:00.000Z';

const DIE_SIDES = 6;
const SEEDS_TRIED = 20;

export const RECORD_BUDGET = 4000;

export interface GameCase {
  readonly label: string;
  readonly settings: Partial<GameSettings>;
  readonly seed: number;
}

// @FollowsBlueprint test-fixtures-object-mother
export function makeBotSettings(overrides: Partial<GameSettings> = {}): GameSettings {
  return {
    mode: 'classic',
    expansions: [],
    dice: 'random',
    mapLayout: 'standard',
    pointTarget: 10,
    friendlyBlocker: false,
    rushClockSeconds: 30,
    turnTimerSeconds: null,
    seatCount: 4,
    mapSeed: 'bot-fixture',
    ...overrides,
  };
}

function pick<TItem>(items: readonly TItem[], draw: RandomDraw): TItem | undefined {
  return items[Math.floor(draw() * items.length)];
}

function rollDie(draw: RandomDraw): DieFace {
  const value = Math.floor(draw() * DIE_SIDES) + 1;
  return value === 1 || value === 2 || value === 3 || value === 4 || value === 5 ? value : 6;
}

function rollDice(state: GameState, draw: RandomDraw): DicePair {
  const chosen = state.cities?.chosenDice ?? null;
  if (chosen !== null) return chosen;
  const balanced = state.decks.balancedDice;
  if (balanced !== null) return pick(balanced, draw) ?? [1, 1];
  return [rollDie(draw), rollDie(draw)];
}

function drawProgressCards(
  state: GameState,
  dice: DicePair,
  face: (typeof EVENT_DIE_SIDES)[number],
  draw: RandomDraw,
): readonly ProgressCardDraw[] {
  if (face === 'barbarians' || state.cities === null) return [];
  const deck = state.cities.progressDecks[face];
  const cards = listCopies(PROGRESS_CARDS[face], deck);
  const drawers = listProgressDrawers(state, face, readRedDie(dice));
  return drawers
    .slice(0, cards.length)
    .reduce<{ left: ProgressCardKind[]; drawn: ProgressCardDraw[] }>(
      (walk, seat) => {
        const index = Math.floor(draw() * walk.left.length);
        const card = walk.left[index] ?? 'double-wheat';
        return {
          left: walk.left.filter((_, position) => position !== index),
          drawn: [...walk.drawn, { seat, card }],
        };
      },
      { left: cards, drawn: [] },
    ).drawn;
}

function drawRoll(state: GameState, draw: RandomDraw): RandomOutcome {
  const dice = rollDice(state, draw);
  if (state.cities === null) return { dice };
  const eventDie = pick(EVENT_DIE_SIDES, draw) ?? 'barbarians';
  return {
    dice,
    eventDie,
    progressCards: drawProgressCards(state, dice, eventDie, draw),
  };
}

function asRollerTurn(state: GameState): GameState {
  if (state.rush === null) return state;
  const seat = state.rush.nextBlockerMover;
  return { ...state, turn: { seat, number: 0, hasRolled: true, buildWindow: null } };
}

function drawRevealedTiles(state: GameState, action: Action, draw: RandomDraw): RevealedTile[] {
  if (state.sea === null) return [];
  const start = state.sea.hiddenTiles;
  return listTilesToReveal(state, action).reduce<{
    pool: typeof start;
    tiles: RevealedTile[];
  }>(
    (walk, tile) => {
      const faces = listCopies(TERRAINS, walk.pool.terrains);
      const terrain = pick(faces, draw) ?? 'sea';
      const isProducing = terrain !== 'sea' && terrain !== 'desert';
      const numberToken: NumberToken | null = isProducing
        ? (pick(walk.pool.numberTokens, draw) ?? null)
        : null;
      const tokenIndex = walk.pool.numberTokens.findIndex((token) => token === numberToken);
      return {
        pool: {
          terrains: {
            ...walk.pool.terrains,
            [terrain]: readCount(walk.pool.terrains, terrain) - 1,
          },
          numberTokens: walk.pool.numberTokens.filter((_, index) => index !== tokenIndex),
        },
        tiles: [...walk.tiles, { tile, terrain, numberToken }],
      };
    },
    { pool: start, tiles: [] },
  ).tiles;
}

function drawStolenCard(state: GameState, victim: SeatIndex, draw: RandomDraw): RandomOutcome {
  const cards = listCopies(HAND_CARDS, state.seats[victim]?.hand ?? {});
  return { stolenCards: [{ victim, card: pick(cards, draw) ?? 'wood' }] };
}

function drawReward(
  state: GameState,
  seat: SeatIndex,
  track: ImprovementTrack,
  draw: RandomDraw,
): RandomOutcome {
  const cards = listCopies(PROGRESS_CARDS[track], state.cities?.progressDecks[track] ?? {});
  return {
    progressCards: [{ seat, card: pick(cards, draw) ?? 'double-wheat' }],
  };
}

export function drawOutcome(
  state: GameState,
  action: Action,
  draw: RandomDraw,
  seat: SeatIndex = 0,
): RandomOutcome | null {
  switch (action.type) {
    case 'choose-progress-reward':
      return drawReward(state, seat, action.track, draw);
    case 'roll':
      return drawRoll(state, draw);
    case 'buy-development-card': {
      const deck = listCopies(DEVELOPMENT_CARDS, state.decks.developmentCards);
      return { developmentCard: pick(deck, draw) ?? 'knight' };
    }
    case 'steal':
      return drawStolenCard(state, action.victim, draw);
    default: {
      const revealedTiles = drawRevealedTiles(state, action, draw);
      return revealedTiles.length === 0 ? null : { revealedTiles };
    }
  }
}

export function makeRecord(
  state: GameState,
  actor: Actor,
  action: Action | ServerEvent,
  outcome: RandomOutcome | null,
): ActionRecord {
  return {
    revision: state.revision + 1,
    actor,
    action,
    outcome,
    at: MOMENT,
    revisionSeen: state.revision,
  };
}

function listAwaitedSeats(state: GameState): SeatIndex[] {
  const decision = state.pending[0];
  if (decision !== undefined && state.phase !== 'rush-live') return [decision.seat];
  const isTrading = state.phase === 'main' || state.phase === 'rush-live';
  const answering = state.trades.flatMap((offer) =>
    offer.recipients.filter((seat) => !offer.answers.some((entry) => entry.seat === seat)),
  );
  if (isTrading && answering.length > 0) return answering.slice(0, 1);
  if (state.setup !== null) return [selectSetupSeat(state)];
  if (state.phase === 'build-window') return state.turn?.buildWindow?.remaining.slice(0, 1) ?? [];
  if (state.turn !== null) return [state.turn.seat];
  const count = state.seats.length;
  return state.seats.map((current) => (current.seat + state.revision) % count);
}

export interface BotGame {
  readonly initial: GameState;
  readonly records: readonly ActionRecord[];
  readonly final: GameState;
}

export interface BotGameOptions {
  readonly settings: GameSettings;
  readonly profiles: readonly BotProfile[];
  readonly seed: number;
  readonly recordBudget: number;
}

function apply(state: GameState, record: ActionRecord): GameState {
  const reduced = reduceRecord(state, record);
  if (reduced.kind === 'refused') {
    throw new Error(
      `Record ${record.revision} ${JSON.stringify(record.action)} refused: ${reduced.refusal}`,
    );
  }
  return reduced.state;
}

function requireProfile(profiles: readonly BotProfile[], seat: SeatIndex): BotProfile {
  const profile = profiles[seat % profiles.length];
  if (profile === undefined) throw new Error('A bot game needs at least one profile');
  return profile;
}

export function playBotGame(options: BotGameOptions): BotGame {
  const outcomes = mulberry32(options.seed);
  const botDraw = mulberry32(options.seed + 1);
  const initial = createInitialState(options.settings);
  const roster: SeatController[] = initial.seats.map((current) => ({
    kind: 'bot',
    profile: requireProfile(options.profiles, current.seat),
  }));
  const start = makeRecord(
    initial,
    { kind: 'clock' },
    { type: 'game-started', roster },
    {
      firstSeat: Math.floor(outcomes() * initial.seats.length),
    },
  );
  const records: ActionRecord[] = [start];
  let state = apply(initial, start);
  let idle = new Set<SeatIndex>();
  while (state.winner === null && records.length < options.recordBudget) {
    const seat = listAwaitedSeats(state).find((candidate) => !idle.has(candidate));
    if (seat === undefined) {
      const interval = state.rush?.interval ?? 0;
      const roll = makeRecord(
        state,
        { kind: 'clock' },
        { type: 'rush-rolled', interval },
        drawRoll(asRollerTurn(state), outcomes),
      );
      state = apply(state, roll);
      records.push(roll);
      idle = new Set();
      continue;
    }
    const view = buildSeatView(state, { kind: 'seat', seat });
    const action = decideBotAction(view, requireProfile(options.profiles, seat), botDraw);
    if (action === null) {
      if (state.phase !== 'rush-live') {
        throw new Error(`Seat ${seat} was awaited in ${state.phase} and chose nothing`);
      }
      idle = new Set([...idle, seat]);
      continue;
    }
    const record = makeRecord(
      state,
      { kind: 'bot', seat },
      action,
      drawOutcome(state, action, outcomes, seat),
    );
    state = apply(state, record);
    records.push(record);
    if (state.phase !== 'rush-live') idle = new Set();
  }
  return { initial, records, final: state };
}

export function playWholeGame(
  level: BotProfile['level'],
  { settings, seed }: Pick<GameCase, 'settings' | 'seed'>,
): BotGame {
  return playBotGame({
    settings: makeBotSettings({ ...settings, mapSeed: `s${seed}` }),
    profiles: listEveryStyle(level),
    seed,
    recordBudget: RECORD_BUDGET,
  });
}

export function playBotGameShowing(
  options: BotGameOptions,
  isShown: (game: BotGame) => boolean,
): BotGame {
  for (let tried = 0; tried < SEEDS_TRIED; tried += 1) {
    const game = playBotGame({ ...options, seed: options.seed + tried });
    if (isShown(game)) return game;
  }
  throw new Error(`None of ${SEEDS_TRIED} bot games from seed ${options.seed} shows the case`);
}

export function listStates(game: BotGame): GameState[] {
  let state = game.initial;
  return game.records.map((record) => {
    state = apply(state, record);
    return state;
  });
}

export function listEveryStyle(level: BotProfile['level']): BotProfile[] {
  return [
    { level, style: 'merchant' },
    { level, style: 'builder' },
    { level, style: 'cautious' },
  ];
}

export function viewOf(state: GameState, seat: SeatIndex): SeatView {
  return buildSeatView(state, { kind: 'seat', seat });
}

export function drawFrom(values: readonly number[]): RandomDraw {
  let next = 0;
  return () => {
    const value = values[next % values.length] ?? 0;
    next += 1;
    return value;
  };
}

export function inSetup(state: GameState): GameState {
  return {
    ...state,
    phase: 'setup',
    turn: null,
    setup: {
      order: [0, 1, 2, 3, 3, 2, 1, 0],
      step: 0,
      awaiting: 'settlement',
      lastBuilding: null,
    },
  };
}
