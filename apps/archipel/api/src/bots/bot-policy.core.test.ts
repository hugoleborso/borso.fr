import { describe, expect, it } from 'vitest';
import type { GameSettings, BotProfile } from '@domain/game-settings.types';
import type { GameState, PendingDecision, TradeOffer } from '@domain/game-state.types';
import { reduceAll } from '@domain/reduce.core';
import { BLOCKER_TOTAL } from '@domain/rules/dice.core';
import { countCards } from '@domain/rules/hand.core';
import {
  makeMainPhase,
  refusalOf,
  withBuilding,
  withDevelopmentCards,
  withHand,
} from '@domain/rules/game-fixture.test-utils';
import { type BotGame, makeBotSettings, playBotGame, viewOf } from './bot-game.test-utils';
import { decideBotAction } from './bot-policy.core';

const BEGINNER: BotProfile = { level: 'beginner', style: 'merchant' };
const CASUAL: BotProfile = { level: 'casual', style: 'builder' };
const SOLID: BotProfile = { level: 'solid', style: 'cautious' };
const EXPERT: BotProfile = { level: 'expert', style: 'merchant' };
const EVERY_LEVEL: readonly BotProfile[] = [BEGINNER, CASUAL, SOLID, EXPERT];
const RECORD_BUDGET = 4000;
const SAME_DRAW = (): number => 0.4;

function awaiting(state: GameState, decision: PendingDecision): GameState {
  return { ...state, phase: 'awaiting-decisions', pending: [decision] };
}

function hideOthers(state: GameState, seat: number): GameState {
  return state.seats.reduce(
    (changed, current) =>
      current.seat === seat
        ? changed
        : withDevelopmentCards(
            withHand(changed, current.seat, { paper: countCards(current.hand) }),
            current.seat,
            { knight: sumCounts(current.developmentCards) },
          ),
    state,
  );
}

function sumCounts(counts: Readonly<Partial<Record<string, number>>>): number {
  return Object.values(counts).reduce<number>((total, count) => total + (count ?? 0), 0);
}

function makeOffer(change: Partial<TradeOffer> = {}): TradeOffer {
  return {
    id: 3,
    from: 1,
    give: { ore: 1 },
    receive: { wood: 1 },
    recipients: [0],
    answers: [],
    expiresAt: null,
    ...change,
  };
}

// @FollowsBlueprint test-pure-unit
describe('decideBotAction', () => {
  it('discards exactly the count the game asks, at every level', () => {
    const state = awaiting(withHand(makeMainPhase(1), 0, { wood: 4, ore: 3, paper: 1 }), {
      kind: 'discard',
      seat: 0,
      count: 4,
      cause: 'seven',
    });
    for (const profile of EVERY_LEVEL) {
      const action = decideBotAction(viewOf(state, 0), profile, SAME_DRAW);
      expect(action?.type === 'discard' && countCards(action.cards)).toBe(4);
      expect(action === null ? 'none' : refusalOf(state, 0, action)).toBeNull();
    }
  });

  it('answers a decision with one of the moves the rules list for it', () => {
    const state = awaiting(withBuilding(makeMainPhase(0), 1, 30), {
      kind: 'move-blocker',
      seat: 0,
      blockers: ['blocker'],
    });
    for (const profile of EVERY_LEVEL) {
      const action = decideBotAction(viewOf(state, 0), profile, SAME_DRAW);
      expect(action?.type).toBe('move-blocker');
      expect(viewOf(state, 0).legalActions).toContainEqual(action);
    }
  });

  it('answers a decision only with the moves of that decision', () => {
    const state = awaiting(withBuilding(makeMainPhase(0), 1, 30), {
      kind: 'move-blocker',
      seat: 0,
      blockers: ['blocker'],
    });
    const view = viewOf(state, 0);
    const crowded = {
      ...view,
      legalActions: [{ type: 'end-turn' } as const, ...view.legalActions],
    };
    expect(decideBotAction(crowded, BEGINNER, () => 0)?.type).toBe('move-blocker');
  });

  it('chooses nothing for a decision the rules list no answer for', () => {
    const state = awaiting(makeMainPhase(0), { kind: 'choose-progress-reward', seat: 0 });
    expect(decideBotAction(viewOf(state, 0), CASUAL, SAME_DRAW)).toBeNull();
  });

  it('answers every offer made to it before anything else', () => {
    const offer = makeOffer();
    const state = { ...withHand(makeMainPhase(1), 0, { wood: 1 }), trades: [offer] };
    expect(decideBotAction(viewOf(state, 0), BEGINNER, SAME_DRAW)).toEqual({
      type: 'answer-trade',
      offer: 3,
      answer: { kind: 'accept' },
    });
    expect(decideBotAction(viewOf(state, 0), CASUAL, SAME_DRAW)).toEqual({
      type: 'answer-trade',
      offer: 3,
      answer: { kind: 'refuse' },
    });
    const cityShort = withBuilding(withHand(state, 0, { wheat: 2, ore: 2, wood: 1 }), 0, 30);
    expect(decideBotAction(viewOf(cityShort, 0), CASUAL, SAME_DRAW)).toEqual({
      type: 'answer-trade',
      offer: 3,
      answer: { kind: 'accept' },
    });
  });

  it('refuses at every level an offer from a seat two points from the target, so no trade lets the partner win', () => {
    const generous = makeOffer({ give: { wood: 2, brick: 1 }, receive: { wheat: 1 } });
    const ready = withBuilding(withHand(makeMainPhase(1), 0, { wheat: 2, ore: 2 }), 0, 30);
    const offered = { ...ready, trades: [generous] };
    const close = { ...offered, settings: { ...offered.settings, pointTarget: 3 } };
    const nearWinner = withBuilding(close, 1, 12, 'city');
    const refuse = { type: 'answer-trade', offer: 3, answer: { kind: 'refuse' } };
    for (const profile of EVERY_LEVEL) {
      expect(decideBotAction(viewOf(nearWinner, 0), profile, SAME_DRAW)).toEqual(refuse);
    }
    expect(decideBotAction(viewOf(close, 0), BEGINNER, SAME_DRAW)).toEqual({
      ...refuse,
      answer: { kind: 'accept' },
    });
  });

  it('confirms its own accepted offer before playing on', () => {
    const offer = makeOffer({
      from: 0,
      recipients: [1],
      answers: [{ seat: 1, answer: { kind: 'accept' } }],
    });
    const state = withHand(withHand({ ...makeMainPhase(0), trades: [offer] }, 0, { ore: 1 }), 1, {
      wood: 1,
    });
    expect(decideBotAction(viewOf(state, 0), BEGINNER, SAME_DRAW)).toEqual({
      type: 'confirm-trade',
      offer: 3,
      partner: 1,
    });
  });

  it('lets an Amateur, a Confirmé and an Expert propose one offer after rolling, and never a Débutant', () => {
    const rolled: GameState = {
      ...withHand(makeMainPhase(0), 0, { wheat: 2, ore: 2, wood: 3 }),
      revision: 4,
      diceHistory: [{ revision: 4, dice: [2, 3], eventDie: null, roller: 0 }],
    };
    for (const profile of [CASUAL, SOLID, EXPERT]) {
      const offer = decideBotAction(viewOf(rolled, 0), profile, SAME_DRAW);
      expect(offer).toMatchObject({ type: 'offer-trade', receive: { ore: 1 } });
      expect(offer === null ? 'none' : refusalOf(rolled, 0, offer)).toBeNull();
    }
    expect(decideBotAction(viewOf(rolled, 0), BEGINNER, () => 0)?.type).not.toBe('offer-trade');
  });

  it('lets Confirmé and Expert refuse an offer that helps the leader, where an Amateur accepts', () => {
    const offered = {
      ...withBuilding(withHand(makeMainPhase(1), 0, { wheat: 2, ore: 2, wood: 1 }), 0, 30),
      trades: [makeOffer()],
    };
    const leading = { ...offered, awards: { ...offered.awards, largestArmy: 1 } };
    const accept = { type: 'answer-trade', offer: 3, answer: { kind: 'accept' } };
    expect(decideBotAction(viewOf(leading, 0), CASUAL, SAME_DRAW)).toEqual(accept);
    for (const profile of [SOLID, EXPERT]) {
      expect(decideBotAction(viewOf(offered, 0), profile, SAME_DRAW)).toEqual(accept);
      expect(decideBotAction(viewOf(leading, 0), profile, SAME_DRAW)).toEqual({
        ...accept,
        answer: { kind: 'refuse' },
      });
    }
  });

  it('builds with a Confirmé and an Expert when it can, like an Amateur', () => {
    const ready = withHand(withBuilding(makeMainPhase(0), 0, 30), 0, { wheat: 2, ore: 3 });
    for (const profile of [CASUAL, SOLID, EXPERT]) {
      expect(decideBotAction(viewOf(ready, 0), profile, SAME_DRAW)).toEqual({
        type: 'place-city',
        vertex: 30,
      });
    }
  });

  it('decides the same move whatever the hidden cards of the other seats hold', () => {
    const game = playBotGame({
      settings: makeBotSettings({ mapSeed: 'hidden' }),
      profiles: [CASUAL],
      seed: 11,
      recordBudget: 160,
    });
    const states = game.records.reduce<GameState[]>(
      (seen, record) => [...seen, reduceAll(seen.at(-1) ?? game.initial, [record])],
      [],
    );
    const checked = states.filter((state) => state.phase === 'main' && state.trades.length === 0);
    expect(checked.length).toBeGreaterThan(20);
    for (const state of checked) {
      for (const seat of [0, 1, 2, 3]) {
        for (const profile of [CASUAL, SOLID, EXPERT]) {
          const decided = decideBotAction(viewOf(state, seat), profile, SAME_DRAW);
          expect(
            decideBotAction(viewOf(hideOthers(state, seat), seat), profile, SAME_DRAW),
          ).toEqual(decided);
        }
      }
    }
  });
});

interface GameCase {
  readonly label: string;
  readonly settings: Partial<GameSettings>;
  readonly seed: number;
}

const BEGINNER_GAMES: readonly GameCase[] = [
  { label: 'classic, 2 seats', settings: { seatCount: 2 }, seed: 6 },
  { label: 'classic, 4 seats', settings: { seatCount: 4 }, seed: 6 },
  { label: 'classic, 6 seats with build windows', settings: { seatCount: 6 }, seed: 1 },
  { label: 'rush, 3 seats', settings: { mode: 'rush', seatCount: 3 }, seed: 2 },
  { label: 'sea, 2 seats', settings: { expansions: ['sea'], seatCount: 2 }, seed: 1 },
  { label: 'cities, 4 seats', settings: { expansions: ['cities'], seatCount: 4 }, seed: 6 },
  {
    label: 'friendly blocker and balanced dice, 3 seats',
    settings: { friendlyBlocker: true, dice: 'balanced', seatCount: 3 },
    seed: 2,
  },
];

const CASUAL_GAMES: readonly GameCase[] = [
  { label: 'classic, 3 seats', settings: { seatCount: 3 }, seed: 4 },
  { label: 'classic, 5 seats with build windows', settings: { seatCount: 5 }, seed: 1 },
  { label: 'rush, 2 seats', settings: { mode: 'rush', seatCount: 2 }, seed: 1 },
  { label: 'rush, 6 seats', settings: { mode: 'rush', seatCount: 6 }, seed: 2 },
  { label: 'sea, 2 seats', settings: { expansions: ['sea'], seatCount: 2 }, seed: 2 },
  { label: 'cities, 4 seats', settings: { expansions: ['cities'], seatCount: 4 }, seed: 5 },
  {
    label: 'friendly blocker and balanced dice, 4 seats',
    settings: { friendlyBlocker: true, dice: 'balanced', seatCount: 4 },
    seed: 3,
  },
];

const SOLID_GAMES: readonly GameCase[] = [
  { label: 'classic, 3 seats', settings: { seatCount: 3 }, seed: 4 },
  { label: 'rush, 2 seats', settings: { mode: 'rush', seatCount: 2 }, seed: 6 },
  { label: 'sea, 2 seats', settings: { expansions: ['sea'], seatCount: 2 }, seed: 2 },
  { label: 'cities, 2 seats', settings: { expansions: ['cities'], seatCount: 2 }, seed: 3 },
];

const EXPERT_GAMES: readonly GameCase[] = [
  { label: 'classic, 2 seats', settings: { seatCount: 2 }, seed: 3 },
  { label: 'rush, 2 seats', settings: { mode: 'rush', seatCount: 2 }, seed: 4 },
  { label: 'sea, 2 seats', settings: { expansions: ['sea'], seatCount: 2 }, seed: 5 },
  { label: 'cities, 2 seats', settings: { expansions: ['cities'], seatCount: 2 }, seed: 1 },
];

function listStates(game: BotGame): GameState[] {
  let state = game.initial;
  return game.records.map((record) => {
    state = reduceAll(state, [record]);
    return state;
  });
}

function hasRolledSeven(state: GameState): boolean {
  const [first, second] = state.diceHistory.at(-1)?.dice ?? [1, 1];
  return first + second === BLOCKER_TOTAL;
}

const STYLED = (level: BotProfile['level']): BotProfile[] => [
  { level, style: 'merchant' },
  { level, style: 'builder' },
  { level, style: 'cautious' },
];

const CITIES_PAIRINGS: readonly (GameCase & { readonly level: BotProfile['level'] })[] = [
  {
    label: 'balanced dice, 4 beginners',
    level: 'beginner',
    settings: { expansions: ['cities'], dice: 'balanced' },
    seed: 6,
  },
  {
    label: 'balanced dice, 4 amateurs',
    level: 'casual',
    settings: { expansions: ['cities'], dice: 'balanced' },
    seed: 14,
  },
  {
    label: 'rush, 4 beginners',
    level: 'beginner',
    settings: { expansions: ['cities'], mode: 'rush' },
    seed: 3,
  },
  {
    label: 'rush, 4 amateurs',
    level: 'casual',
    settings: { expansions: ['cities'], mode: 'rush' },
    seed: 4,
  },
  {
    label: 'rush and balanced dice, 3 seasoned bots',
    level: 'solid',
    settings: { expansions: ['cities'], mode: 'rush', dice: 'balanced', seatCount: 3 },
    seed: 2,
  },
];

describe('a whole game of the city expansion paired with another option', () => {
  it.each(CITIES_PAIRINGS)(
    'ends without a stall, every play able to happen, with $label',
    ({ level, settings, seed }) => {
      const game = playBotGame({
        settings: makeBotSettings({ ...settings, mapSeed: `s${seed}` }),
        profiles: STYLED(level),
        seed,
        recordBudget: RECORD_BUDGET,
      });
      const states = listStates(game);
      expect(game.final.winner).not.toBeNull();
      expect(game.records.some(({ action }) => action.type === 'play-progress-card')).toBe(true);
      expect(states.filter((state) => state.phase === 'rush-paused').every(hasRolledSeven)).toBe(
        true,
      );
    },
  );

  it('waits on decisions while the clock of a rush runs', () => {
    const game = playBotGame({
      settings: makeBotSettings({ expansions: ['cities'], mode: 'rush', mapSeed: 's4' }),
      profiles: STYLED('casual'),
      seed: 4,
      recordBudget: RECORD_BUDGET,
    });
    const waiting = listStates(game).filter(
      (state) => state.phase === 'rush-live' && state.pending.length > 0,
    );
    expect(waiting.length).toBeGreaterThan(0);
  });

  it('plays the chosen dice with balanced dice, and the coming roll shows them', () => {
    const game = playBotGame({
      settings: makeBotSettings({ expansions: ['cities'], dice: 'balanced', mapSeed: 's15' }),
      profiles: STYLED('casual'),
      seed: 15,
      recordBudget: RECORD_BUDGET,
    });
    const chosen = game.records.flatMap(({ action, revision }) =>
      action.type === 'play-progress-card' && action.card.kind === 'choose-dice'
        ? [{ revision, dice: action.card.dice }]
        : [],
    );
    expect(chosen.length).toBeGreaterThan(0);
    expect(
      chosen.map(
        ({ revision }) =>
          game.final.diceHistory.find((roll) => roll.revision > revision)?.dice ?? null,
      ),
    ).toEqual(chosen.map(({ dice }) => dice));
  });
});

describe.each([
  { level: 'beginner' as const, games: BEGINNER_GAMES },
  { level: 'casual' as const, games: CASUAL_GAMES },
  { level: 'solid' as const, games: SOLID_GAMES },
  { level: 'expert' as const, games: EXPERT_GAMES },
])('a whole game of $level bots', ({ level, games }) => {
  it.each(games)('finishes $label with no refused record', ({ settings, seed }) => {
    const game = playBotGame({
      settings: makeBotSettings({ ...settings, mapSeed: `s${seed}` }),
      profiles: STYLED(level),
      seed,
      recordBudget: RECORD_BUDGET,
    });
    expect(game.final.phase).toBe('finished');
    expect(game.final.winner).not.toBeNull();
    expect(game.records.length).toBeLessThan(RECORD_BUDGET);
  });
});
