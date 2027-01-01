// @vitest-environment jsdom
import {
  findNamed,
  getNamed,
  listNamed,
  makeFixtureGame,
  prepareStage,
  press,
} from '@site/lib/screen-stage.test-utils';
import type { GameView } from '@site/lib/game-view.core';
import { describe, expect, it, vi } from 'vitest';
import { ScoresScreen } from './ScoresScreen';

const stage = prepareStage();

function showScores(game: GameView): void {
  stage.show(
    <ScoresScreen game={game} moveFailure={null} onContinue={vi.fn()} onRematch={vi.fn()} />,
    { game },
  );
}

describe('ScoresScreen', () => {
  it('opens on the ranking and keeps the rounds behind their tab', async () => {
    showScores(makeFixtureGame('scoring', 9));
    expect(listNamed('[role="tab"]')).toEqual(['Classement', 'Manches']);
    expect(listNamed('[role="tabpanel"]')).toEqual(['Classement']);
    expect(listNamed('[role="tabpanel"] li')).toHaveLength(8);

    await press('Manches');

    expect(listNamed('[role="tabpanel"]')).toEqual(['Manches']);
    expect(getNamed('button', 'Manche 9').closest('[role="tabpanel"]')).toBeNull();
  });

  it('scrolls the rounds under a row of players that stays in view', async () => {
    showScores(makeFixtureGame('finished', 10));
    await press('Manches');

    const grid = getNamed('section', 'Détail par manche');
    const rounds = grid.querySelector('ol');
    expect(grid.className).toContain('overflow-auto');
    expect(rounds?.children).toHaveLength(10);
    const players = rounds?.previousElementSibling;
    expect(players?.textContent).toContain('Hugo');
    expect(players?.className).toContain('sticky');
  });

  it('corrects ten bonus cards in a game with the expansion, and six without', async () => {
    const openCorrection = async (hasExpansion: boolean) => {
      showScores({ ...makeFixtureGame('finished', 10), hasExpansion });
      await press('Manches');
      const cell = document.querySelector<HTMLElement>('[data-score-cell]');
      if (cell === null) throw new Error('the grid shows no score');
      await press(cell.getAttribute('aria-label') ?? '');
      return listNamed('dialog [aria-label="Bonus"] button').length;
    };
    expect(await openCorrection(true)).toBe(10);
    await press('Terminé');
    expect(await openCorrection(false)).toBe(6);
  });

  it('crowns the tile of each winner once the game is finished', () => {
    showScores(makeFixtureGame('finished', 10));
    expect(findNamed('section', 'Vainqueur')).toBeNull();
    const crowned = [...document.querySelectorAll('li')].filter(
      (tile) => tile.querySelector('.lucide-crown') !== null,
    );
    expect(crowned).toHaveLength(1);
    expect(crowned[0]?.getAttribute('aria-label')).toMatch(/^Anne, .*Vainqueur$/u);
  });

  it('marks the rounds tab when a round played before does not add up', () => {
    const game = makeFixtureGame('scoring', 9);
    showScores({
      ...game,
      rounds: game.rounds.map((round) =>
        round.number === 1 ? { ...round, isKrakenPlayed: true } : round,
      ),
    });
    const [ranking, rounds] = document.querySelectorAll('[role="tab"]');
    expect(rounds?.querySelector('[role="img"]')?.getAttribute('aria-label')).toBe(
      'une manche ne tombe pas juste',
    );
    expect(ranking?.querySelector('[role="img"]')).toBeNull();
    expect(getNamed('button', 'Une manche ne tombe pas juste : corrige-la d’abord')).toHaveProperty(
      'disabled',
      true,
    );
  });

  it('leaves the rounds tab unmarked when every round played before adds up', () => {
    showScores(makeFixtureGame('scoring', 9));
    expect(document.querySelector('[role="tab"] [role="img"]')).toBeNull();
  });

  it('crowns nobody while the game is played', () => {
    showScores(makeFixtureGame('scoring', 9));
    expect(document.querySelector('li .lucide-crown')).toBeNull();
  });
});
