import { describe, expect, it } from 'vitest';
import { mulberry32, type RandomDraw } from '@borso/shared/random/seeded-generator';
import { RESOURCES, type Resource } from '@domain/board/board.types';
import { BOT_STYLES, type BotProfile, type GameSettings } from '@domain/game-settings.types';
import type { GameState, PendingDecision, TradeOffer } from '@domain/game-state.types';
import { makeCitiesMain, withPath } from '@domain/cities/cities-fixture.test-utils';
import { reduceAll } from '@domain/reduce.core';
import { BLOCKER_TOTAL } from '@domain/rules/dice.core';
import { requireSeat, requireTurn } from '@domain/rules/game-access.core';
import { countCards, readCount } from '@domain/rules/hand.core';
import {
  act,
  listPathEdges,
  makeMainPhase,
  refusalOf,
  withBuilding,
  withDevelopmentCards,
  withHand,
  withRoads,
} from '@domain/rules/game-fixture.test-utils';
import {
  type BotGame,
  makeBotSettings,
  playBotGame,
  playBotGameShowing,
  viewOf,
} from './bot-game.test-utils';
import { pickAtRandom } from './bot-decision.core';
import { decideBotAction } from './bot-policy.core';
import { canPartnerWinAfter } from './bot-trade.core';

const BEGINNER: BotProfile = { level: 'beginner', style: 'merchant' };
const CASUAL: BotProfile = { level: 'casual', style: 'builder' };
const SOLID: BotProfile = { level: 'solid', style: 'cautious' };
const EXPERT: BotProfile = { level: 'expert', style: 'merchant' };
const EVERY_LEVEL: readonly BotProfile[] = [BEGINNER, CASUAL, SOLID, EXPERT];
const RECORD_BUDGET = 4000;
const WHEAT_SIX = 23;
const ORE_FIVE = 26;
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

const PARTNER_PATH: readonly number[] = [30, 29, 19, 18, 8, 7];

function makeThreePointsAway(): {
  readonly state: GameState;
  readonly road: number;
} {
  const main = makeMainPhase(1, { pointTarget: 5 });
  const edges = listPathEdges(main, PARTNER_PATH);
  const near = withRoads(main, 0, listPathEdges(main, [24, 20, 21]));
  const settled = withBuilding(withBuilding(withBuilding(near, 1, 30), 1, 19), 0, 24);
  const held = withHand(
    withHand(withRoads(settled, 1, edges.slice(0, -1)), 1, { wood: 2, brick: 1, wheat: 2, ore: 2 }),
    0,
    { ore: 2, brick: 1, wheat: 1, wool: 1 },
  );
  const offer = makeOffer({ give: { wood: 1 }, receive: { ore: 1 } });
  return { state: { ...held, trades: [offer] }, road: edges.at(-1) ?? 0 };
}

function playAmateurs(seed: number) {
  return playBotGame({
    settings: makeBotSettings({ mapSeed: 'replay' }),
    profiles: [CASUAL],
    seed,
    recordBudget: 120,
  }).records;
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
    expect(decideBotAction(viewOf(state, 0), SOLID, SAME_DRAW)).toEqual({
      type: 'answer-trade',
      offer: 3,
      answer: { kind: 'refuse' },
    });
    const cityShort = withBuilding(withHand(state, 0, { wheat: 2, ore: 2, wood: 1 }), 0, 30);
    expect(decideBotAction(viewOf(cityShort, 0), SOLID, SAME_DRAW)).toEqual({
      type: 'answer-trade',
      offer: 3,
      answer: { kind: 'accept' },
    });
  });

  it.each(EVERY_LEVEL)(
    'accepts at $level three cards that complete no purchase for one',
    (profile) => {
      const offer = makeOffer({ give: { ore: 3 } });
      const state = { ...withHand(makeMainPhase(1), 0, { wood: 1 }), trades: [offer] };
      expect(decideBotAction(viewOf(state, 0), profile, SAME_DRAW)).toEqual({
        type: 'answer-trade',
        offer: 3,
        answer: { kind: 'accept' },
      });
    },
  );

  it('confirms with an Amateur a counter-offer it would have accepted as an offer', () => {
    const counter = { kind: 'counter', give: { brick: 1, wool: 1 }, receive: { ore: 1 } } as const;
    const offer = makeOffer({ from: 0, recipients: [1], answers: [{ seat: 1, answer: counter }] });
    const table = { ...makeMainPhase(0), trades: [offer] };
    const held = withHand(withHand(table, 0, { ore: 1 }), 1, { brick: 1, wool: 1 });
    expect(decideBotAction(viewOf(held, 0), CASUAL, SAME_DRAW)).toEqual({
      type: 'confirm-trade',
      offer: 3,
      partner: 1,
    });
  });

  it('hunts the leader with the blocker of a Confirmé and an Expert, never of an Amateur', () => {
    const table = withHand(
      withBuilding(withBuilding(withBuilding(makeMainPhase(0), 1, 30), 2, 41), 3, 33),
      3,
      { wood: 2 },
    );
    const state = awaiting(table, { kind: 'move-blocker', seat: 0, blockers: ['blocker'] });
    const legalActions = [WHEAT_SIX, ORE_FIVE].map(
      (tile) => ({ type: 'move-blocker', blocker: 'blocker', tile }) as const,
    );
    const tileOf = (profile: BotProfile) => {
      const view = { ...viewOf(state, 0), legalActions };
      const action = decideBotAction(view, profile, SAME_DRAW);
      return action?.type === 'move-blocker' ? action.tile : null;
    };
    expect([CASUAL, SOLID, EXPERT].map(tileOf)).toEqual([WHEAT_SIX, ORE_FIVE, ORE_FIVE]);
  });

  it.each(EVERY_LEVEL)(
    'refuses at $level an offer that would let a partner three points from the target win the turn',
    (profile) => {
      const { state, road } = makeThreePointsAway();
      const answer = { type: 'answer-trade', offer: 3, answer: { kind: 'accept' } } as const;
      expect(decideBotAction(viewOf(state, 0), profile, SAME_DRAW)).toEqual({
        ...answer,
        answer: { kind: 'refuse' },
      });
      const traded = act(act(state, 0, answer), 1, { type: 'confirm-trade', offer: 3, partner: 0 });
      const upgraded = act(traded, 1, { type: 'place-city', vertex: 30 });
      expect(act(upgraded, 1, { type: 'place-road', edge: road }).winner).toBe(1);
    },
  );

  it.each(EVERY_LEVEL)(
    'refuses at $level the last card of a defender that would cut the longest road and win',
    (profile) => {
      const partner = withBuilding(makeCitiesMain(1), 1, 15);
      const roads = withPath(partner, 1, [14, 15, 16, 17, 3, 4]);
      const rival = withPath(withBuilding(roads, 2, 1), 2, [0, 1, 2, 14, 19, 29, 30]);
      const paid = withHand(rival, 1, { wool: 1, wood: 1 });
      const state: GameState = {
        ...withHand(paid, 0, { ore: 2, brick: 1, wheat: 1, wool: 1 }),
        settings: { ...rival.settings, pointTarget: 3 },
        awards: { ...rival.awards, longestRoad: 2 },
        trades: [makeOffer({ from: 1, recipients: [0], give: { wood: 1 }, receive: { ore: 1 } })],
      };
      const answer = { type: 'answer-trade', offer: 3, answer: { kind: 'accept' } } as const;
      expect(decideBotAction(viewOf(state, 0), profile, SAME_DRAW)).toEqual({
        ...answer,
        answer: { kind: 'refuse' },
      });
      const traded = act(act(state, 0, answer), 1, { type: 'confirm-trade', offer: 3, partner: 0 });
      expect(act(traded, 1, { type: 'build-defender', vertex: 14 }).winner).toBe(1);
    },
  );

  it.each(EVERY_LEVEL)(
    'accepts at $level the same offer from the same partner while the target is out of its reach',
    (profile) => {
      const { state } = makeThreePointsAway();
      const far = { ...state, settings: { ...state.settings, pointTarget: 10 } };
      expect(decideBotAction(viewOf(far, 0), profile, SAME_DRAW)).toEqual({
        type: 'answer-trade',
        offer: 3,
        answer: { kind: 'accept' },
      });
    },
  );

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

  it('saves its commodities at an Expert when it must discard, where a Confirmé throws them first', () => {
    const state = awaiting(withHand(makeCitiesMain(1), 0, { wood: 5, wool: 1, paper: 2 }), {
      kind: 'discard',
      seat: 0,
      count: 4,
      cause: 'seven',
    });
    const discardAt = (profile: BotProfile) =>
      decideBotAction(viewOf(state, 0), profile, SAME_DRAW);
    expect(discardAt(EXPERT)).toEqual({ type: 'discard', cards: { wood: 4 } });
    expect(discardAt(SOLID)).toMatchObject({ type: 'discard', cards: { paper: 2 } });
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

  it('replays the same Amateur game from the same seed', () => {
    expect(playAmateurs(5)).toEqual(playAmateurs(5));
    expect(playAmateurs(5)).not.toEqual(playAmateurs(6));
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

function isWaitingWhileTheClockRuns(state: GameState): boolean {
  return state.phase === 'rush-live' && state.pending.length > 0;
}

function listChosenDice({ records }: BotGame) {
  return records.flatMap(({ action, revision }) =>
    action.type === 'play-progress-card' && action.card.kind === 'choose-dice'
      ? [{ revision, dice: action.card.dice }]
      : [],
  );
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
    seed: 10,
  },
  {
    label: 'rush and balanced dice, 3 seasoned bots',
    level: 'solid',
    settings: { expansions: ['cities'], mode: 'rush', dice: 'balanced', seatCount: 3 },
    seed: 2,
  },
];

function listOffersToHonour(state: GameState, seat: number, given: number): TradeOffer[] {
  const from = requireTurn(state).seat;
  const holds = (holder: number, card: Resource) =>
    readCount(requireSeat(state, holder).hand, card);
  return RESOURCES.filter((give) => holds(from, give) >= given).flatMap((give) =>
    RESOURCES.filter((receive) => receive !== give && holds(seat, receive) > 0).map((receive) =>
      makeOffer({ from, give: { [give]: given }, receive: { [receive]: 1 }, recipients: [seat] }),
    ),
  );
}

function listAnswersOfAmateurs(game: BotGame, given: number, draw: RandomDraw): string[] {
  const rolled = listStates(game).filter(
    (state) => state.phase === 'main' && state.diceHistory.at(-1)?.revision === state.revision,
  );
  return rolled.flatMap((state) =>
    state.seats.flatMap(({ seat }) => {
      if (seat === state.turn?.seat) return [];
      const view = viewOf(state, seat);
      const offers = listOffersToHonour(state, seat, given).filter(
        (offer) => !canPartnerWinAfter(view, offer.from, offer),
      );
      const offer = pickAtRandom(offers, draw);
      if (offer === undefined) return [];
      const style = BOT_STYLES[seat % BOT_STYLES.length] ?? 'merchant';
      const legalActions = (['accept', 'refuse'] as const).map(
        (kind) => ({ type: 'answer-trade', offer: offer.id, answer: { kind } }) as const,
      );
      const offered = { ...view, trades: [offer], legalActions };
      const action = decideBotAction(offered, { level: 'casual', style }, draw);
      return action?.type === 'answer-trade' ? [action.answer.kind] : [];
    }),
  );
}

describe('a bot game a test looks for by what it shows', () => {
  const options = {
    settings: makeBotSettings({ seatCount: 2 }),
    profiles: [BEGINNER],
    seed: 1,
    recordBudget: 10,
  };

  it('is the first one that shows it, from the named seed on', () => {
    const played: BotGame[] = [];
    const found = playBotGameShowing(options, (game) => played.push(game) === 3);
    expect(played).toEqual([1, 2, 3].map((seed) => playBotGame({ ...options, seed })));
    expect(found).toBe(played[2]);
    expect(played[0]).not.toEqual(played[1]);
  });

  it('is refused aloud when none of the games tried shows it', () => {
    expect(() => playBotGameShowing(options, () => false)).toThrow(
      'None of 20 bot games from seed 1 shows the case',
    );
  });
});

describe('an Amateur offered extra cards by a partner who could not win', () => {
  it.each([
    { label: 'the base game', settings: {}, seeds: [1, 2, 3] },
    { label: 'the city expansion', settings: { expansions: ['cities'] as const }, seeds: [1, 2] },
  ])(
    'accepts at least 80 % of three cards for one and 65 % of two for one in $label',
    ({ settings, seeds }) => {
      const draw = mulberry32(1);
      const games = seeds.map((seed) =>
        playBotGame({
          settings: makeBotSettings({ ...settings, mapLayout: 'generated', mapSeed: `s${seed}` }),
          profiles: STYLED('casual'),
          seed,
          recordBudget: RECORD_BUDGET,
        }),
      );
      const [three = 0, two = 0] = [3, 2].map((given) => {
        const answers = games.flatMap((game) => listAnswersOfAmateurs(game, given, draw));
        expect(answers.length).toBeGreaterThan(200);
        return answers.filter((answer) => answer === 'accept').length / answers.length;
      });
      expect(three).toBeGreaterThanOrEqual(0.8);
      expect(two).toBeGreaterThanOrEqual(0.65);
    },
  );
});

describe('a whole game of the city expansion paired with another option', () => {
  it.each(CITIES_PAIRINGS)(
    'ends without a stall, every play able to happen, with $label',
    ({ level, settings, seed }) => {
      const game = playBotGameShowing(
        {
          settings: makeBotSettings({ ...settings, mapSeed: `s${seed}` }),
          profiles: STYLED(level),
          seed,
          recordBudget: RECORD_BUDGET,
        },
        ({ records }) => records.some(({ action }) => action.type === 'play-progress-card'),
      );
      const states = listStates(game);
      expect(game.final.winner).not.toBeNull();
      expect(states.filter((state) => state.phase === 'rush-paused').every(hasRolledSeven)).toBe(
        true,
      );
    },
  );

  it('waits on decisions while the clock of a rush runs', () => {
    const game = playBotGameShowing(
      {
        settings: makeBotSettings({ expansions: ['cities'], mode: 'rush', mapSeed: 's10' }),
        profiles: STYLED('casual'),
        seed: 10,
        recordBudget: RECORD_BUDGET,
      },
      (played) => listStates(played).some(isWaitingWhileTheClockRuns),
    );
    expect(game.final.winner).not.toBeNull();
  });

  it('plays the chosen dice with balanced dice, and the coming roll shows them', () => {
    const game = playBotGameShowing(
      {
        settings: makeBotSettings({ expansions: ['cities'], dice: 'balanced', mapSeed: 's11' }),
        profiles: STYLED('casual'),
        seed: 11,
        recordBudget: RECORD_BUDGET,
      },
      (played) => listChosenDice(played).length > 0,
    );
    const chosen = listChosenDice(game);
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
