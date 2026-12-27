import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '../../i18n/i18n.setup';
import type { WaitingMember } from '../../lib/queries/standings.queries';
import { measureClassLength, measureCssLength } from '../../styles/css-length.test-utils';
import { CountdownPanel } from './CountdownPanel';

const COMPUTER = { width: 1_280, height: 720 };
const TALL_COMPUTER = { width: 1_440, height: 900 };
const EIGHT_MEMBERS_AND_THE_BAR = 389;
const FULL_POSTER = 432;
const PHONES = [
  { width: 375, height: 540 },
  { width: 375, height: 553 },
  { width: 390, height: 650 },
  { width: 375, height: 667 },
  { width: 412, height: 720 },
].flatMap((phone) => [phone, { ...phone, hasInstallInvitation: true }]);
const MEMBERS = Array.from({ length: 16 }, (_unused, index) => ({
  memberId: `m${String(index)}`,
  pseudo: `Daron ${String(index)}`,
  photoVersion: null,
  goalPoints: 350,
}));
const ROWS_IN_SIGHT = 2;
const ROW_BORDER = 1;
const PIXELS_PER_REM = 16;

beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.reject(new TypeError('offline'))),
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function renderCountdown(waiting: readonly WaitingMember[]): void {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <CountdownPanel
        member={{
          id: 'm1',
          pseudo: 'Tondeuse',
          goalPoints: 350,
          isAdmin: false,
          photoVersion: null,
        }}
        competition={{
          phase: 'before',
          now: '2026-12-24T11:00:00.000Z',
          startsAt: '2026-12-31T23:00:00.000Z',
          endsAt: '2027-01-31T23:00:00.000Z',
        }}
        waiting={waiting}
        onOpenTasks={vi.fn()}
        onOpenBoards={vi.fn()}
      />
    </QueryClientProvider>,
  );
}

function getPoster(): Element {
  const poster = screen.getByRole('heading', { level: 1 }).closest('.relative.flex-auto');
  if (poster === null) throw new Error('the countdown has no poster');
  return poster;
}

function renderPoster(): Element {
  renderCountdown([]);
  return getPoster();
}

function readParent(element: Element): Element {
  if (element.parentElement === null) throw new Error('the element has no parent');
  return element.parentElement;
}

function listBoxesBetween(inner: Element, outer: Element): Element[] {
  const box = readParent(inner);
  return box === outer ? [] : [box, ...listBoxesBetween(box, outer)];
}

// @FollowsBlueprint test-component-render
describe('CountdownPanel', () => {
  it('leaves the goals of eight members whole on a small computer', () => {
    const poster = measureClassLength(renderPoster(), 'lg:min-h', COMPUTER);
    expect(poster + EIGHT_MEMBERS_AND_THE_BAR).toBeLessThanOrEqual(COMPUTER.height);
  });

  it('keeps its full poster on a taller computer', () => {
    expect(measureClassLength(renderPoster(), 'lg:min-h', TALL_COMPUTER)).toBe(FULL_POSTER);
  });

  it('gives the height it has to a list of goals that scrolls, whatever the count of members', () => {
    renderCountdown(MEMBERS);
    const panel = readParent(getPoster());
    const goals = screen.getByRole('region', { name: 'Objectifs' }).querySelector('ul');
    if (goals === null) throw new Error('the countdown lists no goal');
    expect(goals.children).toHaveLength(MEMBERS.length);
    expect([...goals.classList]).toEqual(expect.arrayContaining(['min-h-0', 'overflow-y-auto']));
    expect([...panel.classList]).toEqual(expect.arrayContaining(['grow', 'basis-0', 'flex-col']));
    for (const box of listBoxesBetween(goals, panel)) {
      expect([...box.classList]).toEqual(expect.arrayContaining(['min-h-0', 'flex-col']));
    }
  });

  it.each([
    { width: 390, height: 650 },
    { width: 375, height: 667 },
    { width: 412, height: 720 },
  ])('keeps its full poster at $width x $height', (phone) => {
    const poster = measureClassLength(renderPoster(), 'min-h', phone);
    expect(poster).toBe(measureCssLength('17.5rem - var(--shell-shortage) * 0.6', phone));
  });

  it('keeps two goals whole below a page that scrolls on a phone held sideways', () => {
    const sideways = { width: 667, height: 375 };
    const poster = renderPoster();
    const above = measureCssLength('0.75rem + var(--row-height) * 2 + 2px + 2.75rem', sideways);
    const list = measureClassLength(readParent(poster), 'min-h', sideways) - above;
    expect(list - measureClassLength(poster, 'min-h', sideways)).toBeGreaterThanOrEqual(92);
  });

  it('gives no number of ready tasks while the tasks are not read, and the number once they are', async () => {
    renderCountdown([]);
    const row = screen.getByRole('button', { name: /prêtes?/ });
    expect(row.textContent).not.toMatch(/\d/);
    cleanup();
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(Response.json({ tasks: [], boards: [] }))),
    );
    renderCountdown([]);
    expect(await screen.findByRole('button', { name: /prêtes?.*0/ })).toBeTruthy();
  });

  it.each(PHONES)(
    'fits $width x $height with two whole goals in sight, invitation: $hasInstallInvitation',
    (phone) => {
      renderCountdown(MEMBERS);
      const poster = getPoster();
      const panel = readParent(poster);
      const goals = screen.getByRole('region', { name: 'Objectifs' }).querySelector('ul');
      if (goals === null) throw new Error('the countdown lists no goal');
      const readyTasks = screen.getByRole('button', { name: /Tâches? prêtes?/ }).closest('ul');
      if (readyTasks === null) throw new Error('the countdown shows no ready tasks');
      const shortcutRow = measureCssLength('var(--row-height)', phone) + ROW_BORDER;
      const goalRow =
        Number(/--row-height:([\d.]+)rem/.exec(goals.className)?.[1]) * PIXELS_PER_REM;
      const content =
        measureClassLength(poster, 'min-h', phone) +
        measureClassLength(readParent(readyTasks), 'mt', phone) +
        readyTasks.children.length * shortcutRow +
        measureClassLength(screen.getByRole('heading', { level: 2 }), 'min-h', phone) +
        ROWS_IN_SIGHT * (goalRow + ROW_BORDER);
      const room = measureCssLength('var(--screen-height) - var(--bar-height)', phone);
      expect(content).toBeLessThanOrEqual(room);
      expect(measureClassLength(panel, 'min-h', phone)).toBeLessThanOrEqual(room);
    },
  );
});
