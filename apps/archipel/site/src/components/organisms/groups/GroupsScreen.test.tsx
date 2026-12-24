// @vitest-environment jsdom
import '@site/i18n/i18n.setup';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import i18next from 'i18next';
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GroupsScreen } from './GroupsScreen';

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean;
}
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const stage: { root: Root | null; container: HTMLDivElement | null } = {
  root: null,
  container: null,
};

const translate = i18next.getFixedT('fr', 'groups');

function answer(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  });
}

function answerAs(player: object | null): void {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL) => {
      const url = input instanceof Request ? input.url : String(input);
      return await Promise.resolve(
        url.endsWith('/api/me') ? answer({ player }) : answer({ groups: [] }),
      );
    }),
  );
}

async function mountGroups(): Promise<void> {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const node: ReactNode = (
    <QueryClientProvider client={client}>
      <GroupsScreen onBack={vi.fn()} onOpenGroup={vi.fn()} />
    </QueryClientProvider>
  );
  act(() => {
    stage.root?.render(node);
  });
  for (let tick = 0; tick < 3; tick += 1) {
    await act(async () => {
      await new Promise((resolve) => {
        setTimeout(resolve, 0);
      });
    });
  }
}

function hasCreateButton(): boolean {
  return [...document.querySelectorAll('button')].some(
    (button) => button.getAttribute('aria-label') === translate('create.open'),
  );
}

beforeEach(async () => {
  await i18next.changeLanguage('fr');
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

// @FollowsBlueprint test-component-render
describe('GroupsScreen', () => {
  it('tells a visitor who never took a seat to play a game first, and offers no create button the server would refuse', async () => {
    answerAs(null);
    await mountGroups();
    expect(document.body.textContent).toContain(translate('list.emptyWithoutSession'));
    expect(document.querySelector('[role=alert]')).toBeNull();
    expect(hasCreateButton()).toBe(false);
  });

  it('offers a player with a session to create a group', async () => {
    answerAs({ id: 'p1', nickname: 'Ada' });
    await mountGroups();
    expect(document.body.textContent).toContain(translate('list.empty'));
    expect(document.body.textContent).not.toContain(translate('list.emptyWithoutSession'));
    expect(hasCreateButton()).toBe(true);
  });

  it('asks for the name of a new group in a sheet over the list, which stays as it was and comes back when the sheet closes', async () => {
    answerAs({ id: 'p1', nickname: 'Ada' });
    await mountGroups();
    expect(document.querySelector('form')).toBeNull();
    act(() => {
      document
        .querySelector<HTMLButtonElement>(`button[aria-label="${translate('create.open')}"]`)
        ?.click();
    });
    const sheet = document.querySelector('[role=dialog]');
    expect(sheet?.getAttribute('aria-label')).toBe(translate('create.open'));
    expect(sheet?.querySelector('form')).not.toBeNull();
    expect(document.body.textContent).toContain(translate('list.empty'));
    act(() => {
      sheet?.parentElement?.querySelector<HTMLButtonElement>(':scope > button')?.click();
    });
    expect(document.querySelector('form')).toBeNull();
  });
});
