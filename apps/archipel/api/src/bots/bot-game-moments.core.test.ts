import { describe, expect, it } from 'vitest';
import { mulberry32, type RandomDraw } from '@borso/shared/random/seeded-generator';
import { RESOURCES, type Resource } from '@domain/board/board.types';
import { BOT_STYLES, type BotProfile } from '@domain/game-settings.types';
import type { GameState, TradeOffer } from '@domain/game-state.types';
import { reduceAll } from '@domain/reduce.core';
import { BLOCKER_TOTAL } from '@domain/rules/dice.core';
import { requireSeat, requireTurn } from '@domain/rules/game-access.core';
import { readCount } from '@domain/rules/hand.core';
import {
  type BotGame,
  type BotGameCase,
  listStyledBots,
  makeBotSettings,
  makeOffer,
  playBotGame,
  playBotGameShowing,
  RECORD_BUDGET,
  viewOf,
} from './bot-game.test-utils';
import { pickAtRandom } from './bot-decision.core';
import { decideBotAction } from './bot-policy.core';
import { canPartnerWinAfter } from './bot-trade.core';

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

const CITIES_PAIRINGS: readonly (BotGameCase & { readonly level: BotProfile['level'] })[] = [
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

// @FollowsBlueprint test-pure-unit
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
          profiles: listStyledBots('casual'),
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
          profiles: listStyledBots(level),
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
        profiles: listStyledBots('casual'),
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
        profiles: listStyledBots('casual'),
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
