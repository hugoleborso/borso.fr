// @vitest-environment jsdom
import '@site/i18n/i18n.setup';
import type { HistoryEntry } from '@site/lib/history/history.queries';
import { cleanup, render, screen } from '@testing-library/react';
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

afterEach(async () => {
  act(() => stage.root?.unmount());
  stage.container?.remove();
  cleanup();
  await i18next.changeLanguage('fr');
});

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
  it('ends a row with a points coin only on a game the player won, as P-historique does', () => {
    const ownWin: HistoryEntry = { ...BOT_WIN, code: 'OWNWIN', winner: 0 };
    const ownWinSeats = ownWin.seats.map((seat) => ({ ...seat, points: seat.seat === 0 ? 10 : 7 }));
    mount(
      <ul>
        <HistoryRow entry={BOT_WIN} moment="hier" name="Ouvrir" onOpen={vi.fn()} />
        <HistoryRow
          entry={{ ...ownWin, seats: ownWinSeats }}
          moment="avant-hier"
          name="Ouvrir"
          onOpen={vi.fn()}
        />
      </ul>,
    );
    const coins = [...document.querySelectorAll('li')].map(
      (row) => row.querySelector('.bg-gold')?.textContent ?? null,
    );
    expect(coins).toStrictEqual([null, '10']);
  });

  it.each([
    [
      'fr',
      'Ouvrir la partie d’aujourd’hui, 22 h 55',
      [
        'Ouvrir la partie d’aujourd’hui, 22 h 55, avec Ada et Robot expert, partie classique terminée, tu as gagné avec 10 points',
        'Ouvrir la partie d’aujourd’hui, 22 h 55, avec Ada et Robot expert, partie classique terminée, gagnée par Robot expert',
        'Ouvrir la partie d’aujourd’hui, 22 h 55, avec Ada et Robot expert, partie rush en cours',
        'Ouvrir la partie d’aujourd’hui, 22 h 55, avec Ada et Robot expert, partie classique en attente de joueurs',
        'Ouvrir la partie d’aujourd’hui, 22 h 55, avec Ada et Robot expert, partie classique terminée, sans gagnant',
      ],
    ],
    [
      'en',
      'Open today’s game, 22:55',
      [
        'Open today’s game, 22:55, with Ada and Expert bot, classic game finished, you won with 10 points',
        'Open today’s game, 22:55, with Ada and Expert bot, classic game finished, won by Expert bot',
        'Open today’s game, 22:55, with Ada and Expert bot, rush game in progress',
        'Open today’s game, 22:55, with Ada and Expert bot, classic game waiting for players',
        'Open today’s game, 22:55, with Ada and Expert bot, classic game finished, no winner',
      ],
    ],
  ] as const)(
    'reads in %s the date, the players, the state, who won and the reader’s points when they won, as the row shows them',
    async (language, opening, names) => {
      await i18next.changeLanguage(language);
      const ownWin: HistoryEntry = {
        ...BOT_WIN,
        code: 'OWNWIN',
        winner: 0,
        seats: BOT_WIN.seats.map((seat) => ({ ...seat, points: seat.seat === 0 ? 10 : 7 })),
      };
      const live: HistoryEntry = {
        ...BOT_WIN,
        code: 'LIVE1',
        status: 'live',
        mode: 'rush',
        finishedAt: null,
        winner: null,
      };
      const lobby: HistoryEntry = { ...live, code: 'LOBBY', status: 'lobby', mode: 'classic' };
      const drawn: HistoryEntry = { ...BOT_WIN, code: 'NOWIN', winner: null };
      render(
        <ul>
          {[ownWin, BOT_WIN, live, lobby, drawn].map((entry) => (
            <HistoryRow
              key={entry.code}
              entry={entry}
              moment="22 h 55"
              name={opening}
              onOpen={vi.fn()}
            />
          ))}
        </ul>,
      );
      const rows = screen.getAllByRole('button');
      expect(names.map((name) => screen.getByRole('button', { name }))).toStrictEqual(rows);
      expect(new Set(names).size).toBe(names.length);
      for (const row of rows) {
        expect(row.querySelectorAll('[aria-label]')).toHaveLength(0);
      }
    },
  );

  it('keeps the whole date on one line and gives the discs the rest of the row, at the 4 px gap that fits four discs beside the longest date of the year', () => {
    const moment = 'Aujourd’hui · 20 h 44';
    mount(
      <ul>
        <HistoryRow
          entry={{ ...BOT_WIN, winner: 0 }}
          moment={moment}
          name="Ouvrir"
          onOpen={vi.fn()}
        />
      </ul>,
    );
    const row = document.querySelector('li button');
    expect(row?.className.split(' ')).toEqual(
      expect.arrayContaining(['min-h-[66px]', 'gap-1', 'px-2.5']),
    );
    const date = [...document.querySelectorAll('li span')].find(
      (node) => node.textContent === moment,
    );
    expect(date?.className).not.toMatch(/\btruncate\b|\btext-ellipsis\b|\btext-balance\b/);
    expect(date?.className).toContain('whitespace-nowrap');
    expect(date?.parentElement?.className.split(' ')).toContain('shrink-0');
    expect(date?.parentElement?.className.split(' ')).not.toContain('grow');
    const stack = document.querySelector('li [data-testid=seat-stack]');
    expect(stack?.className.split(' ')).toEqual(
      expect.arrayContaining(['@container', 'min-w-0', 'flex-1', 'justify-end']),
    );
    expect(document.querySelector('li .bg-gold')?.className).toContain('size-[26px]');
    expect(document.querySelector('li svg.lucide-chevron-right')?.getAttribute('class')).toContain(
      'size-[18px]',
    );
  });

  it.each([
    [2, ['hidden @min-[48px]:flex', 'hidden @min-[48px]:flex'], ['+2']],
    [
      3,
      ['hidden @min-[48px]:flex', 'hidden @min-[68px]:flex', 'hidden @min-[68px]:flex'],
      ['+3', '+2'],
    ],
    [
      4,
      [
        'hidden @min-[48px]:flex',
        'hidden @min-[68px]:flex',
        'hidden @min-[88px]:flex',
        'hidden @min-[88px]:flex',
      ],
      ['+4', '+3', '+2'],
    ],
    [
      6,
      [
        'hidden @min-[48px]:flex',
        'hidden @min-[68px]:flex',
        'hidden @min-[88px]:flex',
        'hidden @min-[108px]:flex',
        'hidden @min-[128px]:flex',
        'hidden @min-[128px]:flex',
      ],
      ['+6', '+5', '+4', '+3', '+2'],
    ],
  ] as const)(
    'shows the %i discs whole at the 20 px step as far as the row has room, then counts the rest on one chip',
    (count, discs, chips) => {
      const seats = Array.from({ length: count }, (_, seat) => ({
        seat,
        kind: 'human' as const,
        nickname: `Joueur ${seat}`,
        colour: 'red' as const,
        botLevel: null,
        points: seat === 0 ? 10 : 4,
      }));
      mount(
        <ul>
          <HistoryRow
            entry={{ ...BOT_WIN, winner: 0, seats }}
            moment="hier"
            name="Ouvrir"
            onOpen={vi.fn()}
          />
        </ul>,
      );
      const parts = [...(document.querySelector('li [data-testid=seat-stack]')?.children ?? [])];
      const discParts = parts.filter((part) => part.querySelector('span') !== null);
      expect(
        discParts.map((part) => part.className.replace(/\s*\bw-5\b|\s*\bshrink-0\b/g, '').trim()),
      ).toStrictEqual(discs);
      expect(discParts.slice(0, -1).every((part) => part.className.includes('w-5'))).toBe(true);
      expect(discParts.at(-1)?.className).not.toContain('w-5');
      const chipParts = parts.filter((part) => part.querySelector('span') === null);
      expect(chipParts.map((chip) => chip.textContent)).toStrictEqual(chips);
      expect(chipParts.every((chip) => chip.getAttribute('aria-hidden') === 'true')).toBe(true);
      expect(
        chipParts.map((chip) => chip.className.split(' ').slice(0, 2).join(' ')),
      ).toStrictEqual(
        [
          'flex @min-[48px]:hidden',
          'hidden @min-[48px]:@max-[68px]:flex',
          'hidden @min-[68px]:@max-[88px]:flex',
          'hidden @min-[88px]:@max-[108px]:flex',
          'hidden @min-[108px]:@max-[128px]:flex',
        ].slice(0, chips.length),
      );
    },
  );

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
