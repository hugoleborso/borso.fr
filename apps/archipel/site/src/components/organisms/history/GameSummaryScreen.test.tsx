// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import '@site/i18n/i18n.setup';
import i18next from 'i18next';
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RAISED_BUTTON_CLASS_BY_TONE } from '@site/components/atoms/raised-button.variants';
import { GameSummaryScreen } from './GameSummaryScreen';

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
  vi.unstubAllGlobals();
});

function withQueries(node: ReactNode): ReactNode {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{node}</QueryClientProvider>;
}

async function settle(): Promise<void> {
  for (let tick = 0; tick < 3; tick += 1) {
    await act(async () => {
      await new Promise((resolve) => {
        setTimeout(resolve, 0);
      });
    });
  }
}

const translate = i18next.getFixedT(null, 'history');

const KEPT_GAME_STATISTICS = {
  code: 'KX7PQ',
  mode: 'classic',
  expansions: [],
  startedAt: '2026-12-21T18:00:00.000Z',
  finishedAt: '2026-12-21T18:40:00.000Z',
  groupId: 'g1',
  groupOffer: 'open',
  seats: [
    { seat: 0, kind: 'human', nickname: 'Ada', colour: 'red', botLevel: null, points: 10 },
    { seat: 1, kind: 'human', nickname: 'Bob', colour: 'blue', botLevel: null, points: 6 },
  ],
  statistics: {
    rollCount: 30,
    turnCount: 30,
    durationSeconds: 2400,
    winner: 0,
    finalPoints: [10, 6],
    dice: [],
    tallies: [],
    longestRoad: null,
    largestArmy: null,
    pointsOverTime: [],
    keyMoments: [],
  },
};

function answerStatistics(statistics: object): void {
  vi.stubGlobal(
    'fetch',
    vi.fn(
      async () =>
        await Promise.resolve(
          new Response(JSON.stringify(statistics), {
            status: 200,
            headers: { 'content-type': 'application/json' },
          }),
        ),
    ),
  );
}

function mountSummary(onOpenGroup = vi.fn()): void {
  mount(
    withQueries(
      <GameSummaryScreen
        code="KX7PQ"
        onBack={vi.fn()}
        onOpenStatistics={vi.fn()}
        onOpenReplay={vi.fn()}
        onOpenGroup={onOpenGroup}
      />,
    ),
  );
}

function listGroupButtons(): readonly (string | null)[] {
  const names = new Set([translate('summary.makeGroup'), translate('summary.openGroup')]);
  return [...document.querySelectorAll('button')]
    .map((button) => button.getAttribute('aria-label'))
    .filter((label) => label !== null && names.has(label));
}

// @FollowsBlueprint test-component-render
describe('GameSummaryScreen', () => {
  it.each([
    ['without a group', { groupId: null, groupOffer: null }],
    ['with a group they are not in', { groupId: 'g1', groupOffer: null }],
  ])(
    'offers a spectator no group button on a table %s, because the server would refuse it',
    async (_case, group) => {
      answerStatistics({ ...KEPT_GAME_STATISTICS, ...group });
      mountSummary();
      await settle();
      expect(document.body.textContent).toContain('Ada');
      expect(listGroupButtons()).toStrictEqual([]);
    },
  );

  it('scrolls its key moments alone, so the board and the buttons stay in view', async () => {
    const moment = { revision: 4, turn: 3, seat: 0, kind: 'longest-road' };
    answerStatistics({
      ...KEPT_GAME_STATISTICS,
      statistics: { ...KEPT_GAME_STATISTICS.statistics, keyMoments: [moment] },
    });
    mountSummary();
    await settle();
    const scrollers = [...document.querySelectorAll('[class*=overflow-y-auto]')];
    expect(scrollers.map((list) => list.tagName)).toStrictEqual(['UL']);
    expect(scrollers[0]?.children).toHaveLength(1);
    const [name, whatHappened] = scrollers[0]?.querySelector('.flex-wrap')?.children ?? [];
    expect(name?.textContent).toBe('Ada');
    expect(name?.className.split(' ')).toContain('wrap-anywhere');
    expect(name?.className).not.toMatch(/truncate|line-clamp/);
    expect(whatHappened?.textContent).toBe(translate('summary.moment.longest-road'));
    expect(whatHappened?.className).not.toMatch(/truncate|line-clamp/);
    expect(scrollers[0]?.className.split(' ')).toContain('relative');
    expect(scrollers[0]?.closest('[data-page-shell]')?.className.split(' ')).toContain('h-full');
  });

  it('writes the whole name of the winner and keeps their points whole beside it', async () => {
    answerStatistics(KEPT_GAME_STATISTICS);
    mountSummary();
    await settle();
    const parts = [...document.querySelectorAll('p > span')];
    const name = parts.find((part) => part.textContent === 'Ada');
    expect(name?.className.split(' ')).toContain('wrap-anywhere');
    expect(name?.className).not.toMatch(/truncate|line-clamp/);
    const points = translate('summary.winnerPoints', { count: 10 });
    expect(name?.nextElementSibling?.textContent).toBe(points);
    expect(name?.nextElementSibling?.className.split(' ')).toContain('shrink-0');
  });

  it('offers no group button while the statistics load', () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => await new Promise<Response>(() => undefined)),
    );
    mountSummary();
    expect(listGroupButtons()).toStrictEqual([]);
  });

  it('shares the link of the summary from its header, as the summary artboard does', async () => {
    answerStatistics({ ...KEPT_GAME_STATISTICS, groupId: null, groupOffer: 'make' });
    const share = vi.fn(async () => {
      await Promise.resolve();
    });
    vi.stubGlobal('navigator', { share });
    mount(
      withQueries(
        <GameSummaryScreen
          code="KX7PQ"
          onBack={vi.fn()}
          onOpenStatistics={vi.fn()}
          onOpenReplay={vi.fn()}
          onOpenGroup={vi.fn()}
        />,
      ),
    );
    await settle();
    const replay = document.querySelector(`button[aria-label="${translate('summary.replay')}"]`);
    expect(replay?.className).toContain(RAISED_BUTTON_CLASS_BY_TONE.go);
    expect(replay?.className).toContain('h-14');
    act(() => {
      document
        .querySelector<HTMLButtonElement>(`button[aria-label="${translate('summary.makeGroup')}"]`)
        ?.click();
    });
    const createGroup = document.querySelector('[role=dialog] form button[type="submit"]');
    expect(createGroup?.textContent).toBe(i18next.getFixedT(null, 'groups')('create.submit'));
    expect(createGroup?.className).toContain(RAISED_BUTTON_CLASS_BY_TONE.go);
    act(() => {
      createGroup
        ?.closest('[role=dialog]')
        ?.parentElement?.querySelector<HTMLButtonElement>(':scope > button')
        ?.click();
    });
    expect(document.querySelector('[role=dialog]')).toBeNull();
    const button = document.querySelector<HTMLButtonElement>(
      `button[aria-label="${translate('summary.share')}"]`,
    );
    await act(async () => {
      button?.click();
      await Promise.resolve();
    });
    await settle();
    expect(share).toHaveBeenCalledWith({
      title: translate('summary.shareTitle'),
      url: `${window.location.origin}/history/KX7PQ`,
    });
    expect(document.querySelector('[role="status"]')?.textContent).toBe(
      translate('summary.shared'),
    );
  });

  it('opens the group of a game that already has one, in place of offering to create another', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          await Promise.resolve(
            new Response(JSON.stringify(KEPT_GAME_STATISTICS), {
              status: 200,
              headers: { 'content-type': 'application/json' },
            }),
          ),
      ),
    );
    const onOpenGroup = vi.fn();
    mount(
      withQueries(
        <GameSummaryScreen
          code="KX7PQ"
          onBack={vi.fn()}
          onOpenStatistics={vi.fn()}
          onOpenReplay={vi.fn()}
          onOpenGroup={onOpenGroup}
        />,
      ),
    );
    await settle();
    expect(
      document.querySelector(`button[aria-label="${translate('summary.makeGroup')}"]`),
    ).toBeNull();
    act(() => {
      document
        .querySelector<HTMLButtonElement>(`button[aria-label="${translate('summary.openGroup')}"]`)
        ?.click();
    });
    expect(onOpenGroup).toHaveBeenCalledWith('g1');
    expect(document.querySelector('form')).toBeNull();
  });
});
