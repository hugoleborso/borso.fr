import { describe, expect, it } from 'vitest';
import type { GameState } from '@domain/game-state.types';
import {
  type BotGame,
  listEveryStyle,
  listStates,
  makeBotSettings,
  playBotGameShowing,
  RECORD_BUDGET,
} from './bot-game.test-utils';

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

// @FollowsBlueprint test-pure-unit
describe('a whole game of the city expansion that shows a rare moment', () => {
  it('waits on decisions while the clock of a rush runs', () => {
    const game = playBotGameShowing(
      {
        settings: makeBotSettings({ expansions: ['cities'], mode: 'rush', mapSeed: 's10' }),
        profiles: listEveryStyle('casual'),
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
        profiles: listEveryStyle('casual'),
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
