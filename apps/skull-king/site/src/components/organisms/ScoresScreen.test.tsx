// @vitest-environment jsdom
import {
  findNamed,
  getNamed,
  holdWrites,
  listNamed,
  makeFixtureGame,
  prepareStage,
  press,
  refuseWrite,
} from '@site/lib/screen-stage.test-utils';
import type { GameView } from '@site/lib/game-view.core';
import { act } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { ScoresScreen } from './ScoresScreen';

const stage = prepareStage();

function showScores(game: GameView): void {
  stage.show(
    <ScoresScreen game={game} moveFailure={null} onContinue={vi.fn()} onRematch={vi.fn()} />,
    { game },
  );
}

async function openFirstScore(): Promise<void> {
  await press('Manches');
  const cell = document.querySelector<HTMLElement>('[data-score-cell]');
  if (cell === null) throw new Error('the grid shows no score');
  await press(cell.getAttribute('aria-label') ?? '');
}

async function stepDown(stepper: string): Promise<void> {
  await act(async () => {
    getNamed('dialog [role="group"]', stepper)
      .querySelector<HTMLButtonElement>('button[aria-label="Un de moins"]')
      ?.click();
    await Promise.resolve();
  });
}

async function countCorrectedCards(hasExpansion: boolean): Promise<number> {
  showScores({ ...makeFixtureGame('finished', 10), hasExpansion });
  await openFirstScore();
  return listNamed('dialog [aria-label="Bonus"] button').length;
}

function seatTwelve(game: GameView): GameView {
  const late = game.players.slice(0, 4).map((player, index) => ({
    ...player,
    id: `late-${String(index)}`,
    seat: game.players.length + index,
  }));
  return { ...game, players: [...game.players, ...late] };
}

async function showGrid(game: GameView): Promise<HTMLElement> {
  showScores(game);
  await press('Manches');
  return getNamed('section', 'Détail par manche');
}

const readColumns = (grid: HTMLElement): string =>
  grid.querySelector<HTMLElement>('li')?.style.gridTemplateColumns ?? '';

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

  it('scrolls the ranking of twelve players above a footer that stays out of it', () => {
    showScores(seatTwelve(makeFixtureGame('finished', 10)));
    const ranking = document.querySelector('[role="tabpanel"] ol');
    expect(ranking?.children).toHaveLength(12);
    expect(ranking?.className).toContain('overflow-y-auto');
    expect(getNamed('button', 'Rejouer').closest('ol')).toBeNull();
  });

  it('scrolls the grid sideways above eight players, at the column width of eight', async () => {
    const eight = await showGrid(makeFixtureGame('finished', 10));
    expect(eight.hasAttribute('data-scrolls-sideways')).toBe(false);
    const width = /minmax\(.*\)/u.exec(readColumns(eight))?.[0];
    expect(width).toContain('12.5vw');

    const twelve = await showGrid(seatTwelve(makeFixtureGame('finished', 10)));
    expect(twelve.hasAttribute('data-scrolls-sideways')).toBe(true);
    expect(readColumns(twelve)).toBe(`1.25rem repeat(12, ${width ?? ''}`);
    expect(twelve.querySelector('li > span')?.className).toContain('sticky left-0');
  });

  it('corrects ten bonus cards in a game with the expansion, and six without', async () => {
    expect(await countCorrectedCards(true)).toBe(10);
    await press('Terminé');
    expect(await countCorrectedCards(false)).toBe(6);
  });

  it('tells of a card refused after its sheet was closed, until the next score is opened', async () => {
    showScores(makeFixtureGame('finished', 10));
    await openFirstScore();
    const network = holdWrites();
    await press('Butin, 0, toucher pour ajouter');
    await press('Terminé');
    await network.answerWrite(0, refuseWrite('bonus-changed'));

    expect(listNamed('footer [role="alert"]')).toEqual(['Anne, butin ×1 : trop tard']);
    await openFirstScore();
    expect(listNamed('[role="alert"]')).toEqual([]);
  });

  it('writes each quick tap of a correction with what the tap before it left', async () => {
    showScores(makeFixtureGame('finished', 10));
    await openFirstScore();
    const network = holdWrites();
    await stepDown('Plis');
    await stepDown('Annonce');
    await stepDown('Annonce');
    const game = makeFixtureGame('finished', 10);
    await network.answerWrite(0, Response.json({ game }));
    await network.answerWrite(1, Response.json({ game }));

    const unwritten = { bidAdjustment: 0, rascalBet: 0 };
    expect(network.writes.map((write) => write.body)).toEqual([
      {
        isMissed: true,
        tricks: 0,
        seen: { ...unwritten, bid: 1, isMissed: false, tricks: null },
      },
      { bid: 0, seen: { ...unwritten, bid: 1, isMissed: true, tricks: 0 } },
      { bid: 0, seen: { ...unwritten, bid: 0, isMissed: true, tricks: 0 } },
    ]);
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
