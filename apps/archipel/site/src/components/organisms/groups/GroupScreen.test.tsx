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
    defaultOptions: { queries: { retry: false }, mutations: { retry: 0 } },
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

function answerGroupRoutes(input: RequestInfo | URL): Response {
  const url = input instanceof Request ? input.url : String(input);
  return url.endsWith('/leaderboard') ? answer({ rows: [], games: [] }) : answer({ group: GROUP });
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

  it.each([
    ['fr', frenchGroups, 30, 31],
    ['en', englishGroups, 35, 34],
  ] as const)(
    'keeps the %s live banner within the letters 227 px of Bree Serif hold, and the invite within 301 px, so each fits one line at 375 px',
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
