// @vitest-environment jsdom
import type { GameView } from '@site/lib/game-view.core';
import {
  getNamed,
  listNamed,
  makeFixtureGame,
  prepareStage,
  press,
} from '@site/lib/screen-stage.test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ScoringScreen } from './ScoringScreen';

const stage = prepareStage();

function showResults(game: GameView): void {
  stage.show(
    <ScoringScreen
      game={game}
      moveFailure={null}
      onMovePhase={vi.fn()}
      onScores={vi.fn()}
      onRoundClosed={vi.fn()}
    />,
    { game },
  );
}

beforeEach(() => {
  showResults(makeFixtureGame('scoring', 9));
});

describe('ScoringScreen', () => {
  it('makes the result cards the items of one list', () => {
    const list = getNamed('section', 'Hugo').closest('ul');
    expect(list?.className).toContain('overflow-y-auto');
    expect(
      [...(list?.children ?? [])].map((item) => item.firstElementChild?.getAttribute('aria-label')),
    ).toEqual(['Anne', 'Bart', 'Cleo', 'Dora', 'Elie', 'Fred', 'Gina', 'Hugo']);
  });

  it('shows six bonus cards, and the four of the expansion after them in a game that has it', () => {
    const cards = 'li:first-child [aria-label="Bonus"] button';
    const base = listNamed(cards);
    expect(base).toHaveLength(6);

    showResults({ ...makeFixtureGame('scoring', 9), hasExpansion: true });

    expect(listNamed(cards)).toEqual([
      ...base,
      "8 de l'extension capturé, 0, toucher pour ajouter",
      "7 de l'extension capturé, 0, toucher pour ajouter",
      'Second capturé par le Skull King ou une sirène, 0, toucher pour ajouter',
      'Monstre marin capturé par Davy Jones, 0, toucher pour ajouter',
    ]);
  });

  it('shows a refused write in the footer, outside the list', async () => {
    await press('Kraken joué');
    expect(document.querySelector('footer [role="alert"]')).not.toBeNull();
    expect(document.querySelector('ul [role="alert"]')).toBeNull();
  });
});
