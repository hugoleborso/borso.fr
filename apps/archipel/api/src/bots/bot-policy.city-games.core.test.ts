import { describe, expect, it } from 'vitest';
import type { BotProfile } from '@domain/game-settings.types';
import type { GameState } from '@domain/game-state.types';
import { BLOCKER_TOTAL } from '@domain/rules/dice.core';
import {
  type GameCase,
  listEveryStyle,
  listStates,
  makeBotSettings,
  playBotGameShowing,
  RECORD_BUDGET,
} from './bot-game.test-utils';

function hasRolledSeven(state: GameState): boolean {
  const [first, second] = state.diceHistory.at(-1)?.dice ?? [1, 1];
  return first + second === BLOCKER_TOTAL;
}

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

// @FollowsBlueprint test-pure-unit
describe('a whole game of the city expansion paired with another option', () => {
  it.each(CITIES_PAIRINGS)(
    'ends without a stall, every play able to happen, with $label',
    ({ level, settings, seed }) => {
      const game = playBotGameShowing(
        {
          settings: makeBotSettings({ ...settings, mapSeed: `s${seed}` }),
          profiles: listEveryStyle(level),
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
});
