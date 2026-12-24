// @vitest-environment jsdom
import '@site/i18n/i18n.setup';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import i18next from 'i18next';
import englishGroups from '@site/i18n/en/groups.json';
import frenchGroups from '@site/i18n/fr/groups.json';
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RAISED_BUTTON_CLASS_BY_TONE } from '@site/components/atoms/raised-button.variants';
import { GroupScreen } from './GroupScreen';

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

function withQueries(node: ReactNode): ReactNode {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, retryDelay: 0 }, mutations: { retry: 0 } },
  });
  return <QueryClientProvider client={client}>{node}</QueryClientProvider>;
}

function getButton(label: string): HTMLButtonElement {
  const found = [...document.querySelectorAll<HTMLButtonElement>('button')].find(
    (button) => button.getAttribute('aria-label') === label,
  );
  if (found === undefined) throw new Error(`no button "${label}"`);
  return found;
}

async function waitOneTick(): Promise<void> {
  await act(async () => {
    await new Promise((resolve) => {
      setTimeout(resolve, 0);
    });
  });
}

async function settle(): Promise<void> {
  await waitOneTick();
  await waitOneTick();
  await waitOneTick();
}

function answer(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  });
}

const GROUP = {
  id: 'g1',
  name: 'Jeudi soir',
  createdAt: '2026-12-01T20:00:00.000Z',
  members: [{ playerId: 'p1', nickname: 'Ada', colour: 'red', isYou: true }],
  gamesPlayed: 0,
  lastPlayedAt: null,
  liveGame: { code: 'ABCD', status: 'lobby', startedAt: '2026-12-21T20:00:00.000Z' },
};

function refuse(status: number, error: string): Response {
  return new Response(JSON.stringify({ error }), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

function mountGroupScreen(onHome = vi.fn()): void {
  mount(
    withQueries(
      <GroupScreen
        groupId="g1"
        onBack={vi.fn()}
        onHome={onHome}
        onOpenGame={vi.fn()}
        onOpenSummary={vi.fn()}
        onOpenReplay={vi.fn()}
        onLeft={vi.fn()}
      />,
    ),
  );
}

function listButtonNames(): string[] {
  return [...document.querySelectorAll('button')].map(
    (button) => button.getAttribute('aria-label') ?? button.textContent,
  );
}

function answerGroupRoutes(input: RequestInfo | URL): Response {
  const url = input instanceof Request ? input.url : String(input);
  return url.endsWith('/leaderboard') ? answer({ rows: [], games: [] }) : answer({ group: GROUP });
}

function listScrollers(): readonly Element[] {
  return [...document.querySelectorAll('[class*=overflow-y-auto]')];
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
  Reflect.deleteProperty(navigator, 'share');
});

const translate = i18next.getFixedT(null, 'groups');

// @FollowsBlueprint test-component-render
describe('GroupScreen', () => {
  it('shares the link of the live group game from the invite button in the header', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => answerGroupRoutes(input)),
    );
    const share = vi.fn(async () => await Promise.resolve());
    Object.defineProperty(navigator, 'share', { value: share, configurable: true });
    mount(
      withQueries(
        <GroupScreen
          groupId="g1"
          onBack={vi.fn()}
          onHome={vi.fn()}
          onOpenGame={vi.fn()}
          onOpenSummary={vi.fn()}
          onOpenReplay={vi.fn()}
          onLeft={vi.fn()}
        />,
      ),
    );
    await settle();
    act(() => {
      getButton(translate('invite.open')).click();
    });
    expect(getButton(translate('invite.share')).className).toContain(
      RAISED_BUTTON_CLASS_BY_TONE.go,
    );
    const startAgain = [...document.querySelectorAll('button')].find(
      (button) => button.textContent === translate('start.again'),
    );
    expect(startAgain?.className).toContain(RAISED_BUTTON_CLASS_BY_TONE.go);
    expect(startAgain?.className).toContain('h-14');
    act(() => {
      getButton(translate('invite.share')).click();
    });
    await settle();
    expect(share).toHaveBeenCalledWith(
      expect.objectContaining({ url: expect.stringContaining('ABCD') }),
    );
  });

  const RANKING = {
    rows: [{ playerId: 'p1', nickname: 'Ada', colour: 'red', wins: 1, points: 10, gamesPlayed: 1 }],
    games: [
      {
        code: 'KX7PQ',
        finishedAt: '2026-12-20T21:52:00.000Z',
        winner: { nickname: 'Ada', colour: 'red', isBot: false },
      },
    ],
  };

  function serveRanking(): void {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = input instanceof Request ? input.url : String(input);
        return await Promise.resolve(
          url.endsWith('/leaderboard') ? answer(RANKING) : answer({ group: GROUP }),
        );
      }),
    );
  }

  it('shows the ranking alone on its tab and the games on theirs, each the one list that scrolls', async () => {
    serveRanking();
    mountGroupScreen();
    await settle();
    expect(listScrollers()).toHaveLength(1);
    expect(listScrollers()[0]?.getAttribute('aria-label')).toBe(translate('group.leaderboard'));
    expect(listScrollers()[0]?.className.split(' ')).toContain('relative');
    expect(document.body.textContent).toContain(translate('start.again'));
    const rankedName = listScrollers()[0]?.querySelector('.wrap-anywhere');
    expect(rankedName?.textContent).toBe('Ada');
    act(() => {
      document.querySelectorAll<HTMLButtonElement>('[role=tab]')[1]?.click();
    });
    expect(document.querySelectorAll('h2')).toHaveLength(0);
    expect(listScrollers()[0]?.getAttribute('aria-label')).toBe(translate('group.games'));
    expect(document.body.textContent).toContain(translate('start.again'));
    expect(listScrollers()[0]?.className.split(' ')).toContain('relative');
    expect(listScrollers().map((list) => list.tagName)).toStrictEqual(['UL']);
    expect(listScrollers()[0]?.children).toHaveLength(1);
  });

  it('opens the members in a sheet whose one scrolling list is the members, and leaves the ranking under it', async () => {
    serveRanking();
    mountGroupScreen();
    await settle();
    expect(document.body.textContent).not.toContain(translate('members.title'));
    act(() => {
      getButton(translate('invite.open')).click();
    });
    const sheet = document.querySelector('[role=dialog]');
    const lists = [...(sheet?.querySelectorAll('[class*=overflow-y-auto]') ?? [])];
    expect(lists.map((list) => list.tagName)).toStrictEqual(['UL']);
    expect(lists[0]?.textContent).toContain('Ada');
    expect(lists[0]?.className.split(' ')).toContain('relative');
    expect(sheet?.textContent).toContain(translate('members.leave'));
    expect(getButton(translate('invite.share')).closest('[role=dialog]')).toBe(sheet);
    expect(
      document.querySelector(`[aria-label="${translate('group.leaderboard')}"]`),
    ).not.toBeNull();
    act(() => {
      sheet?.parentElement?.querySelector<HTMLButtonElement>(':scope > button')?.click();
    });
    expect(document.querySelector('[role=dialog]')).toBeNull();
  });

  it.each([
    [401, 'session-required', 'refused.withoutSession'],
    [403, 'not-a-member', 'refused.notMember'],
    [404, 'group-not-found', 'refused.notFound'],
    [400, 'value-out-of-range', 'refused.notFound'],
  ] as const)(
    'shows a reader the group answers with %i one screen that says why they cannot open it, with a way home and none of the group controls',
    async (status, error, messageKey) => {
      const read = vi.fn(async () => await Promise.resolve(refuse(status, error)));
      vi.stubGlobal('fetch', read);
      const onHome = vi.fn();
      mountGroupScreen(onHome);
      await settle();
      expect(document.body.textContent).toContain(translate(messageKey));
      expect(document.body.textContent).not.toContain(translate('group.failed'));
      expect(listButtonNames()).toStrictEqual([translate('refused.home')]);
      expect(document.querySelector('[role=tablist]')).toBeNull();
      const callsBeforeHome = read.mock.calls.length;
      act(() => {
        [...document.querySelectorAll('button')][0]?.click();
      });
      expect(onHome).toHaveBeenCalledOnce();
      expect(read.mock.calls.length).toBe(callsBeforeHome);
    },
  );

  it.each([
    [401, 'session-required', 'lucide-lock'],
    [404, 'group-not-found', 'lucide-link-2-off'],
  ] as const)(
    'marks the screen of a %i with a lock for a refusal and a broken link for a group that does not exist',
    async (status, error, icon) => {
      vi.stubGlobal(
        'fetch',
        vi.fn(async () => await Promise.resolve(refuse(status, error))),
      );
      mountGroupScreen();
      await settle();
      expect(document.querySelector('[role=alert] svg')?.classList.contains(icon)).toBe(true);
    },
  );

  it('keeps the retry of a group that failed to load', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => await Promise.resolve(refuse(500, 'unexpected-failure'))),
    );
    mountGroupScreen();
    await settle();
    expect(document.body.textContent).toContain(translate('group.failed'));
    expect(listButtonNames()).toContain(translate('retry'));
    expect(document.body.textContent).not.toContain(translate('refused.notMember'));
  });

  it.each([
    ['fr', frenchGroups, 29, 31],
    ['en', englishGroups, 35, 34],
  ] as const)(
    'keeps the %s live banner within the letters its room holds in 15 px Figtree, 218 px in French and 257 px in English, and the invite within the 284 px of its button, so each fits one line at 375 px',
    (_language, catalogue, bannerLetters, inviteLetters) => {
      for (const status of [catalogue.live.lobby, catalogue.live.live]) {
        expect(status.length).toBeLessThanOrEqual(bannerLetters);
      }
      for (const invite of [catalogue.invite.start, catalogue.invite.share]) {
        expect(invite.length).toBeLessThanOrEqual(inviteLetters);
      }
    },
  );
});
