// @vitest-environment jsdom
import { QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IDBFactory } from 'fake-indexeddb';
import { beforeAll, beforeEach, expect, it, onTestFinished, vi } from 'vitest';
import { i18next } from '@/i18n/i18n';
import type { ExplorerLine } from '@/explorer/explorer.core';
import { replaceExplorerMoves } from '@/explorer/explorer.store';
import { queryClient } from '@/lib/query-client.setup';
import { openScreen, useAppScreen } from '@/navigation/navigation.store';
import { readDeckLineLogRequest } from '@/personal-deck/deck-line-log.store';
import { stubBoardGeometry } from '@/routes/trainer-page.test-utils';
import { OpenExplorer } from './OpenExplorer';

const FIRST_MOVES = [
  ['e4', 'e2e4'],
  ['d4', 'd2d4'],
  ['c4', 'c2c4'],
  ['Nf3', 'g1f3'],
] as const;

const LINES: ExplorerLine[] = FIRST_MOVES.map(([san, uci]) => ({
  openingName: `Opening ${san}`,
  variationName: 'Main',
  lineName: `Main ${san}`,
  movesUci: [uci],
}));

const REPLIES: ExplorerLine[] = ['e7e5', 'c7c5', 'e7e6'].map((reply) => ({
  openingName: 'Opening e4',
  variationName: 'Main',
  lineName: reply,
  movesUci: ['e2e4', reply],
}));

function ScreenKind() {
  return <output>{useAppScreen().kind}</output>;
}

// @FollowsBlueprint test-jsdom-gap-stub
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.open = false;
  };
  vi.stubGlobal('indexedDB', new IDBFactory());
  stubBoardGeometry();
});

beforeEach(async () => {
  replaceExplorerMoves([]);
  openScreen({ kind: 'explore' });
  await readDeckLineLogRequest();
  await act(async () => {
    render(
      <QueryClientProvider client={queryClient}>
        <OpenExplorer lines={[...LINES, ...REPLIES]} />
        <ScreenKind />
      </QueryClientProvider>,
    );
    await Promise.resolve();
  });
});

// @FollowsBlueprint test-component-render
it('shows the first three moves, and plays one of the whole list, which closes', async () => {
  expect(screen.getAllByRole('button', { name: /^1\.\s/ })).toHaveLength(3);
  await userEvent.click(screen.getByRole('button', { name: 'All moves (4)' }));
  const sheet = within(screen.getByRole('dialog', { name: 'All moves (4)' }));
  const moves = sheet.getAllByRole('button', { name: /^1\.\s/ });
  expect(moves).toHaveLength(4);
  expect(sheet.getByRole('list').children).toHaveLength(4);
  expect(sheet.getAllByRole('heading', { level: 3 })).toHaveLength(1);
  await userEvent.click(sheet.getByRole('button', { name: /^1\.\sNf3/ }));
  expect(screen.queryByRole('dialog')).toBeNull();
  screen.getByText('1. Nf3');
  expect(screen.queryByRole('button', { name: /^All moves/ })).toBeNull();
});

it('keeps the three moves beside the notice of a line added, until the next move', async () => {
  act(() => {
    replaceExplorerMoves(['e2e4']);
  });
  expect(screen.getAllByRole('button', { name: /^1\.\.\.\s/ })).toHaveLength(3);
  await userEvent.click(screen.getByRole('button', { name: 'Add' }));
  screen.getByText('Added to My lines, White');
  expect(screen.queryByText('1. e4')).toBeNull();
  expect(screen.getAllByRole('button', { name: /^1\.\.\.\s/ })).toHaveLength(3);
  await userEvent.click(screen.getByRole('button', { name: /^1\.\.\.\se5/ }));
  screen.getByText('1. e4 e5');
  expect(screen.queryByText('Added to My lines, White')).toBeNull();
});

it('closes the list without a move, and leaves for Train', async () => {
  await userEvent.click(screen.getByRole('button', { name: 'All moves (4)' }));
  await userEvent.click(screen.getByRole('button', { name: 'Close the list of moves' }));
  expect(screen.queryByRole('dialog')).toBeNull();
  await userEvent.click(screen.getByRole('button', { name: 'Back' }));
  screen.getByText('train');
});

it('writes the moves and the names in the notation of the language', async () => {
  await act(async () => {
    await i18next.changeLanguage('fr');
  });
  onTestFinished(async () => {
    await act(async () => {
      await i18next.changeLanguage('en');
    });
  });
  await userEvent.click(screen.getByRole('button', { name: /\(4\)/ }));
  const sheet = within(screen.getByRole('dialog'));
  await userEvent.click(sheet.getByRole('button', { name: /^1\.\sCf3Main Cf3/ }));
  expect(screen.getByText('1. Cf3')).toBeTruthy();
  expect(screen.getByRole('heading', { name: 'Main Cf3' })).toBeTruthy();
});
