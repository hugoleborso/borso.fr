import { act } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import '../../i18n/i18n.setup';
import {
  createIsolatedQueryClient,
  type FetchStub,
  flushTasks,
  flushUntil,
  jsonResponse,
  type MountedTree,
  mountWithClient,
  stubFetch,
} from '../../lib/queries/queries.test-utils';
import { AssistantGrantSettings } from './AssistantGrantSettings';

const GRANT = {
  id: '5f2c7d0e-3b1a-4c2e-9f4d-1a2b3c4d5e6f',
  clientName: 'Claude',
  createdAt: '2026-11-29T10:00:00.000Z',
  lastUsedAt: null,
};

function serveGrants(grants: readonly unknown[], deletions: string[] = []): FetchStub {
  return stubFetch(async (request) => {
    const path = new URL(request.url).pathname;
    if (path === '/api/oauth/grants') return jsonResponse({ items: grants });
    if (path.startsWith('/api/oauth/grants/') && request.method === 'DELETE') {
      deletions.push(path.slice('/api/oauth/grants/'.length));
      return await Promise.resolve(jsonResponse({ ok: true }));
    }
    return jsonResponse({ error: 'Introuvable.' }, 404);
  });
}

function findButton(tree: MountedTree, text: string): HTMLButtonElement | undefined {
  return [...tree.container.querySelectorAll('button')].find(
    (button) => button.textContent === text,
  );
}

const cleanups: (() => void)[] = [];

function mount(stub: FetchStub): MountedTree {
  const tree = mountWithClient(createIsolatedQueryClient(), <AssistantGrantSettings />);
  cleanups.push(tree.unmount, stub.restore);
  return tree;
}

afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup();
});

// @FollowsBlueprint test-component-render
describe('AssistantGrantSettings', () => {
  it('hides the section when no assistant is connected', async () => {
    const stub = serveGrants([]);
    const tree = mount(stub);

    await flushUntil(() => stub.calls.length > 0);
    await flushTasks();

    expect(tree.container.textContent).toBe('');
  });

  it('lists a connected assistant with its connection day and no use yet', async () => {
    const tree = mount(serveGrants([GRANT]));

    await flushUntil(() => tree.container.textContent.includes('Claude'));

    expect(tree.container.textContent).toContain('Assistants connectés');
    expect(tree.container.textContent).toContain('Connecté le');
    expect(tree.container.textContent).toContain('Jamais utilisé');
    expect(tree.container.querySelector('button[aria-label="Révoquer Claude"]')?.textContent).toBe(
      'Révoquer',
    );
  });

  it('names a grant whose client row is gone as an unknown assistant, still revocable', async () => {
    const tree = mount(serveGrants([{ ...GRANT, clientName: null }]));

    await flushUntil(() => tree.container.textContent.includes('Assistant inconnu'));

    expect(
      tree.container.querySelector('button[aria-label="Révoquer Assistant inconnu"]'),
    ).not.toBeNull();
  });

  it('revokes only after the confirmation, and a cancel keeps the assistant', async () => {
    const deletions: string[] = [];
    const tree = mount(serveGrants([{ ...GRANT, lastUsedAt: GRANT.createdAt }], deletions));
    await flushUntil(() => findButton(tree, 'Révoquer') !== undefined);
    expect(tree.container.textContent).toContain('Utilisé le');

    act(() => {
      findButton(tree, 'Révoquer')?.click();
    });
    act(() => {
      findButton(tree, 'Annuler')?.click();
    });
    expect(deletions).toEqual([]);
    expect(findButton(tree, 'Révoquer')).toBeDefined();

    act(() => {
      findButton(tree, 'Révoquer')?.click();
    });
    act(() => {
      findButton(tree, 'Confirmer')?.click();
    });
    await flushUntil(() => deletions.length === 1);

    expect(deletions).toEqual([GRANT.id]);
  });

  it('offers a retry when the list cannot be read', async () => {
    const stub = stubFetch(async () => await Promise.resolve(jsonResponse({ error: 'x' }, 500)));
    const tree = mount(stub);

    await flushUntil(() => findButton(tree, 'Réessayer') !== undefined);

    expect(tree.container.textContent).toContain('Assistants connectés');
  });
});
