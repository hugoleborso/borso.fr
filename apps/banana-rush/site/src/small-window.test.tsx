// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { MONKEY_AVATARS } from '@domain/monkey.core';
import { ErrorNote } from '@site/components/atoms/ErrorNote';
import { AppShell } from '@site/components/organisms/AppShell';
import { CreateGameForm } from '@site/components/organisms/CreateGameForm';
import { GameBoard } from '@site/components/organisms/GameBoard';
import { LobbyPanel } from '@site/components/organisms/LobbyPanel';
import { RulesPanel } from '@site/components/organisms/RulesPanel';
import { switchLocale } from '@site/i18n/i18n.setup';
import type { BroadcastGame } from '@site/lib/game-broadcast.core';
import { CreateGamePage } from '@site/routes/CreateGamePage';
import { measureClassLength, readShortWindowLimit } from '@site/styles/class-length.test-utils';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { beforeAll, describe, expect, it, vi } from 'vitest';

const SAFARI = 540;
const PHONE = 667;
const COMPUTER = 720;
const BORDERS = 6;
const SMALLEST_TAP_TARGET = 44;
const SMALLEST_TEXT = 11;
const LINE = 16;
const TINY_LINE = 16.5;
const ROOT_FONT = 16;
const STYLESHEET = readFileSync('site/src/styles/tokens.css', 'utf8');

const isShort = (height: number) => height < readShortWindowLimit(STYLESHEET);

const PLAYERS = MONKEY_AVATARS.map((avatar, index) => ({
  id: `p${index}`,
  nickname: 'Constantin-Alexi',
  avatar,
  stashBananas: 498,
  isHost: index === 0,
  hasBid: false,
}));

const GAME: BroadcastGame = {
  joinCode: 'WMWM',
  status: 'playing',
  maxPlayers: 8,
  freeSeats: 0,
  winningScore: 500,
  roundTimerSeconds: 60,
  crateBananas: 1498,
  currentRound: 12,
  roundOpenedAt: null,
  players: PLAYERS,
  lastRound: {
    roundNumber: 11,
    crateBefore: 470,
    crateAfter: 1498,
    outcomes: PLAYERS.map(({ id }, index) => ({
      playerId: id,
      bid: 999,
      stashBefore: 100,
      stashAfter: 211,
      crateWon: index === 0 ? 470 : 0,
      tariffPaid: 0,
      tariffReceived: 0,
      busted: false,
    })),
  },
  rematchJoinCode: null,
  winnerIds: [],
  viewerId: 'p0',
  viewerBid: null,
};

function draw(screen: ReactNode): HTMLElement {
  const page = document.createElement('div');
  page.innerHTML = renderToStaticMarkup(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <AppShell>
          <ErrorNote code="unexpected-failure" />
          {screen}
        </AppShell>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return page;
}

const BOARD = (
  <GameBoard game={GAME} areYouSeated secondsRemaining={60} submitting={false} onBid={vi.fn()} />
);
const LOBBY = <LobbyPanel game={GAME} isHost starting={false} onStart={vi.fn()} />;

function openRuler(page: HTMLElement, height: number) {
  const measure = (selector: string, utility: string): number => {
    const found = page.querySelector(selector);
    if (found === null) throw new Error(`nothing matches ${selector}`);
    return measureClassLength(found.getAttribute('class') ?? '', utility, isShort(height));
  };
  const measureBox = (selector: string, content: number) =>
    BORDERS + 2 * measure(selector, 'py') + content;
  const shell =
    measure('header', 'pt') + SMALLEST_TAP_TARGET + measure('main', 'pt') + measure('main', 'pb');
  const lines = isShort(height) ? 1 : 2;
  const failure = measureBox('[role="alert"]', lines * measure('[role="alert"]', 'text'));
  return { measure, measureBox, shell, failure };
}

function measureFullBid(height: number): number {
  const { measure, measureBox, shell, failure } = openRuler(draw(BOARD), height);
  const crate = 40;
  const hint = isShort(height) ? LINE + 2 : LINE + 4;
  const title = 13.75;
  const story = isShort(height) ? 33.75 : 38.75;
  const pageGap = 8;
  const rowGap = 4;
  const freeGaps = isShort(height) ? 5 * measure('main span.hidden', 'min-h') : 0;
  const fixedGaps = isShort(height) ? 0 : pageGap + 4 * 6;
  return (
    shell +
    failure +
    measureBox('main section', crate) +
    measureBox('#amount', measure('#amount', 'text')) +
    hint +
    measure('main form button', 'min-h') +
    measure('main form button[type="submit"]', 'min-h') +
    title +
    measure('main h2', 'mb') +
    4 * measureBox('main li', story) +
    3 * rowGap +
    freeGaps +
    fixedGaps
  );
}

function measureRefusedCreation(height: number): number {
  const { measure, measureBox, shell, failure } = openRuler(draw(<CreateGamePage />), height);
  const fieldsets = 4;
  return (
    shell +
    failure +
    measure('main h1', 'text') +
    2 * measure('main div:has(> h1)', 'gap') +
    5 * measure('main form', 'gap') +
    LINE +
    measure('main form div > label', 'mb') +
    measureBox('#nickname', measure('#nickname', 'text')) +
    LINE +
    fieldsets * (LINE + SMALLEST_TAP_TARGET + measure('main legend', 'mb')) +
    measure('main form > button', 'min-h')
  );
}

function measureFullLobby(height: number): number {
  const { measure, measureBox, shell, failure } = openRuler(draw(LOBBY), height);
  const pageGap = 8;
  const gap = 6;
  const rowGap = 4;
  const heading = 28;
  const face = 32;
  return (
    shell +
    failure +
    pageGap +
    measureBox('main section', TINY_LINE + measure('main section p:last-child span', 'text')) +
    measure('main button', 'min-h') +
    TINY_LINE +
    heading +
    4 * measureBox('main li', face) +
    3 * rowGap +
    LINE +
    4 * gap +
    measure('main div > div:last-child > button', 'min-h')
  );
}

// @FollowsBlueprint test-component-render
describe('a small phone in Safari, its bars shown', () => {
  beforeAll(async () => {
    await switchLocale('fr');
  });

  it.each([
    ['a refused bid over the results of eight players', measureFullBid],
    ['a creation refused with an empty name', measureRefusedCreation],
    ['a full waiting room with a failure', measureFullLobby],
  ])('holds %s', (_screen, measureHeight) => {
    expect(measureHeight(SAFARI)).toBeLessThanOrEqual(SAFARI);
    expect(measureHeight(PHONE)).toBeLessThanOrEqual(PHONE);
  });

  it('holds the rules above the way back', () => {
    const { measure, measureBox, shell } = openRuler(
      draw(<RulesPanel winningScore={200} />),
      SAFARI,
    );
    const title = 28;
    const lines = 19 * 13 * 1.375;
    const wayBack = 48;
    const pageGap = 8;
    const height =
      shell +
      measureBox('main section', title + lines) +
      measure('main ol', 'mt') +
      8 * measure('main ol', 'space-y') +
      pageGap +
      wayBack;
    expect(height).toBeLessThanOrEqual(SAFARI);
  });

  it('shares the room left between the blocks of a bid', () => {
    const page = draw(BOARD);
    const { measure } = openRuler(page, SAFARI);
    const buttonShadow = 4;
    const blocks = [...page.querySelectorAll('main section, #amount, form > .grid, form > .flex')];
    const gaps = [...page.querySelectorAll('main span.hidden')];
    expect(blocks).toHaveLength(5);
    expect(gaps).toHaveLength(5);
    expect(gaps.every((gap) => gap.classList.contains('flex-1'))).toBe(true);
    expect(measure('main span.hidden', 'min-h')).toBeGreaterThan(buttonShadow);
  });

  it('keeps the badge of a round clear of the name under it and of the title over it', () => {
    const { measure } = openRuler(draw(BOARD), SAFARI);
    const badge = 'main li > .rounded-pill';
    const frame = 3;
    const badgeBorders = 4;
    const rise = measure(badge, '-top');
    const nameTop = measure('main li', 'py') + (33.75 - 31.25) / 2;
    const letterTop = 3;
    expect(measure(badge, 'leading') + badgeBorders - rise).toBeLessThan(nameTop + letterTop);
    expect(rise - frame).toBeLessThan(measure('main h2', 'mb'));
  });

  it('keeps each button and choice as high as a thumb', () => {
    const form = <CreateGameForm submitting={false} onSubmit={vi.fn()} />;
    const heights = [BOARD, form].flatMap((screen) =>
      [...draw(screen).querySelectorAll('main button, fieldset label')].map((control) => {
        const names = control.getAttribute('class') ?? '';
        return measureClassLength(names, /\bmin-h-/u.test(names) ? 'min-h' : 'h', true);
      }),
    );
    expect(heights.length).toBeGreaterThan(20);
    expect(Math.min(...heights)).toBeGreaterThanOrEqual(SMALLEST_TAP_TARGET);
  });

  it('writes no text smaller than eleven pixels', () => {
    const markup = draw([BOARD, LOBBY]).innerHTML;
    const sizes = [
      ...markup.matchAll(/text-\[(?<rems>[\d.]+)rem\]/gu),
      ...STYLESHEET.matchAll(/--text-tiny: (?<rems>[\d.]+)rem/gu),
    ].map(({ groups }) => Number(groups?.rems) * ROOT_FONT);
    expect(markup).toContain('text-tiny');
    expect(Math.min(...sizes)).toBeGreaterThanOrEqual(SMALLEST_TEXT);
  });

  it('takes nothing from a taller phone or a computer', () => {
    expect([PHONE, COMPUTER].map(isShort)).toEqual([false, false]);
  });
});
