import '@site/i18n/i18n.setup';
import type { HistoryEntry } from '@site/lib/history/history.queries';
import i18next from 'i18next';
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HistoryRow } from './HistoryRow';
import { SeatCountsTable } from './SeatCountsTable';

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean;
}
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const stage: { root: Root | null; container: HTMLDivElement | null } = {
  root: null,
  container: null,
};

function mount(node: ReactNode): void {
  act(() => {
    stage.root?.render(node);
  });
}

beforeEach(() => {
  const container = document.createElement('div');
  document.body.append(container);
  stage.container = container;
  stage.root = createRoot(container);
});

afterEach(() => {
  act(() => stage.root?.unmount());
  stage.container?.remove();
});

const translate = i18next.getFixedT(null, 'history');
const translateGame = i18next.getFixedT(null, 'game');

const BOT_WIN: HistoryEntry = {
  code: 'BOTWIN',
  status: 'finished',
  mode: 'classic',
  expansions: [],
  pointTarget: 10,
  startedAt: '2026-12-20T21:10:00.000Z',
  finishedAt: '2026-12-20T21:52:00.000Z',
  groupId: null,
  ownSeat: 0,
  winner: 1,
  seats: [
    { seat: 0, kind: 'human', nickname: 'Ada', colour: 'red', botLevel: null, points: 6 },
    { seat: 1, kind: 'bot', nickname: '', colour: 'blue', botLevel: 'expert', points: 10 },
  ],
};

// @FollowsBlueprint test-component-render
describe('history names', () => {
  it('names a winning bot in the list row as the end screen does', () => {
    mount(
      <ul>
        <HistoryRow entry={BOT_WIN} moment="hier" onOpen={vi.fn()} />
      </ul>,
    );
    const labels = [...document.querySelectorAll('[aria-label]')].map((node) =>
      node.getAttribute('aria-label'),
    );
    const name = translateGame('bot.name', { level: translateGame('bot.level.expert') });
    expect(labels).toContain(translate('row.winner', { name }));
  });

  it('ends a row with a points coin only on a game the player won, as P-historique does', () => {
    const ownWin: HistoryEntry = { ...BOT_WIN, code: 'OWNWIN', winner: 0 };
    const ownWinSeats = ownWin.seats.map((seat) => ({ ...seat, points: seat.seat === 0 ? 10 : 7 }));
    mount(
      <ul>
        <HistoryRow entry={BOT_WIN} moment="hier" onOpen={vi.fn()} />
        <HistoryRow
          entry={{ ...ownWin, seats: ownWinSeats }}
          moment="avant-hier"
          onOpen={vi.fn()}
        />
      </ul>,
    );
    const coins = [...document.querySelectorAll('li')].map(
      (row) => row.querySelector('.bg-gold')?.textContent ?? null,
    );
    expect(coins).toStrictEqual([null, '10']);
  });

  it('gives every statistics row header the seat name', () => {
    mount(
      <SeatCountsTable
        caption="Ressources"
        columns={[{ key: 'grain', label: 'Grain', icon: null }]}
        rows={[
          {
            seat: 0,
            name: 'Ada',
            nickname: 'Ada',
            colour: 'red',
            isBot: false,
            counts: { grain: 3 },
          },
          {
            seat: 1,
            name: 'Robot expert',
            nickname: '',
            colour: 'blue',
            isBot: true,
            counts: {},
          },
        ]}
      />,
    );
    const names = [...document.querySelectorAll('tbody th[scope="row"] .sr-only')];
    expect(names.map((name) => name.textContent)).toStrictEqual(['Ada', 'Robot expert']);
  });
});
