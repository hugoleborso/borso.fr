// @vitest-environment jsdom
import { act } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import '../../i18n/i18n.setup';
import {
  createIsolatedQueryClient,
  type FetchStub,
  flushUntil,
  jsonResponse,
  type MountedTree,
  mountWithClient,
  stubFetch,
} from '../../lib/queries/queries.test-utils';
import { dismissToast } from '../../lib/toast.hook';
import { DraftBoard } from './DraftBoard';
import { DraftView } from './DraftView';
import { ToastViewport } from './ToastViewport';

// @FollowsBlueprint test-jsdom-gap-stub
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.open = false;
  };
});

interface StoredDraft {
  slug: string;
  channel: string;
  recipients: { name: string; page?: string }[];
  subject?: string;
  status: string;
  createdOn: string;
  sentOn?: string;
  body: string;
}

const SLUG = '2026-10-08-relance-alice';
const DRAFT_PATH = /^\/api\/drafts\/([a-z0-9-]+)$/;
const statusBodySchema = z.object({ status: z.string() });

function serveDrafts(drafts: StoredDraft[]): FetchStub {
  return stubFetch(async (request) => {
    const path = new URL(request.url).pathname;
    if (path === '/api/drafts') return jsonResponse({ items: drafts });
    const draft = drafts.find((candidate) => candidate.slug === DRAFT_PATH.exec(path)?.[1]);
    if (draft === undefined) return jsonResponse({ error: 'Brouillon introuvable.' }, 404);
    draft.status = statusBodySchema.parse(await request.json()).status;
    return jsonResponse(draft);
  });
}

function findButton(tree: MountedTree, text: string): HTMLButtonElement | undefined {
  return [...tree.container.querySelectorAll('button')].find(
    (button) => button.textContent === text,
  );
}

function mountDraft(): MountedTree {
  return mountWithClient(
    createIsolatedQueryClient(),
    <MemoryRouter initialEntries={[`/drafts/${SLUG}`]}>
      <Routes>
        <Route path="/drafts" element={<DraftBoard />} />
        <Route path="/drafts/:slug" element={<DraftView slug={SLUG} />} />
      </Routes>
      <ToastViewport />
    </MemoryRouter>,
  );
}

describe('settling a draft', () => {
  let fetchStub: FetchStub | null = null;

  afterEach(() => {
    act(() => {
      dismissToast();
    });
    fetchStub?.restore();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('marks a draft sent, goes back to the list, and puts it back from the toast', async () => {
    fetchStub = serveDrafts([
      {
        slug: SLUG,
        channel: 'gmail',
        recipients: [{ name: 'Alice Martin', page: 'second-brain/personnes/alice-martin' }],
        subject: 'Un café ?',
        status: 'pret',
        createdOn: '2026-10-08',
        body: 'Bonjour Alice,\n\nUn café ?',
      },
    ]);
    const tree = mountDraft();
    await flushUntil(() => findButton(tree, 'Envoyé') !== undefined);
    expect(tree.container.textContent).toContain('Bonjour Alice,');
    const message = [...tree.container.querySelectorAll('[data-long-text]')].at(-1);
    expect(message?.textContent).toContain('Bonjour Alice,');
    expect(message?.contains(findButton(tree, 'Copier') ?? null)).toBe(false);
    expect(message?.contains(tree.container.querySelector('h1'))).toBe(false);
    expect(findButton(tree, 'Copier')?.closest('[data-bottom-buttons]')).not.toBeNull();
    expect(tree.container.querySelector('h1')?.closest('[data-long-text]')).not.toBeNull();
    act(() => {
      findButton(tree, 'Envoyé')?.click();
    });
    await flushUntil(() => findButton(tree, 'Annuler') !== undefined);
    expect(tree.container.textContent).toContain('Aucun brouillon');
    expect(tree.container.textContent).not.toContain('Un café ?');
    act(() => {
      tree.container.querySelector<HTMLButtonElement>('[aria-label="Historique (1)"]')?.click();
    });
    expect(tree.container.querySelector('dialog li')?.textContent).toContain('Un café ?');
    act(() => {
      tree.container.querySelector<HTMLButtonElement>('dialog [aria-label="Fermer"]')?.click();
    });
    act(() => {
      findButton(tree, 'Annuler')?.click();
    });
    await flushUntil(() => tree.container.textContent.includes('Rétabli'));
    expect(tree.container.textContent).not.toContain('Historique');
    expect(tree.container.querySelector('[aria-label^="Historique"]')).toBeNull();
    const writes = fetchStub.calls.filter((request) => request.method === 'PATCH');
    expect(writes).toHaveLength(2);
    tree.unmount();
  });

  it('keeps the message in view under six recipients, all of them one tap away', async () => {
    fetchStub = serveDrafts([
      {
        slug: SLUG,
        channel: 'gmail',
        recipients: ['Alice', 'Bruno', 'Carole', 'Denis', 'Emma', 'Fabien'].map((name) => ({
          name,
        })),
        status: 'pret',
        createdOn: '2026-10-08',
        body: 'Bonjour à tous,',
      },
    ]);
    const tree = mountDraft();
    await flushUntil(() => findButton(tree, '+4') !== undefined);
    expect(tree.container.textContent).toContain('Bruno');
    expect(tree.container.textContent).not.toContain('Carole');
    expect(findButton(tree, '+4')?.getAttribute('aria-label')).toBe('6 destinataires');
    act(() => {
      findButton(tree, '+4')?.click();
    });
    expect([...tree.container.querySelectorAll('dialog li')].map((row) => row.textContent)).toEqual(
      ['Alice', 'Bruno', 'Carole', 'Denis', 'Emma', 'Fabien'],
    );
    act(() => {
      tree.container.querySelector<HTMLButtonElement>('dialog [aria-label="Fermer"]')?.click();
    });
    expect(tree.container.querySelector('dialog')).toBeNull();
    tree.unmount();
  });

  it('drops names until the message shows a line, and takes them back with the room', async () => {
    const resizes: (() => void)[] = [];
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(callback: () => void) {
          resizes.push(callback);
        }
        observe = vi.fn();
        disconnect = vi.fn();
      },
    );
    const screenRoom = { height: 160 };
    vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(500);
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(
      () => screenRoom.height - 50 * document.querySelectorAll('a[href^="/brain/page"]').length,
    );
    fetchStub = serveDrafts([
      {
        slug: SLUG,
        channel: 'gmail',
        recipients: ['Alice', 'Bruno', 'Carole'].map((name) => ({ name, page: `p/${name}` })),
        subject: 'Un café ?',
        status: 'pret',
        createdOn: '2026-10-08',
        body: 'Bonjour à tous,',
      },
    ]);
    const tree = mountDraft();
    await flushUntil(() => findButton(tree, '+2') !== undefined);
    expect(tree.container.textContent).toContain('Alice');
    expect(tree.container.textContent).not.toContain('Bruno');
    screenRoom.height = 600;
    act(() => {
      for (const resize of resizes) resize();
    });
    expect(tree.container.textContent).toContain('AliceBrunoCarole');
    tree.unmount();
  });

  it('caps the subject by the height of the screen, and reads it in the viewer as a text', async () => {
    fetchStub = serveDrafts([
      {
        slug: SLUG,
        channel: 'gmail',
        recipients: [{ name: 'Alice' }],
        subject: 'Un café ?',
        status: 'pret',
        createdOn: '2026-10-08',
        body: 'Bonjour Alice,',
      },
    ]);
    const tree = mountDraft();
    await flushUntil(() => tree.container.querySelector('h1') !== null);
    const subject = tree.container.querySelector('h1');
    expect(subject?.className).toContain('in-data-text-viewer:text-reading');
    expect(subject?.closest('[data-long-text]')?.parentElement?.className).toContain(
      'var(--screen-frame-height)',
    );
    tree.unmount();
  });

  it('shows a faint icon for a draft that does not exist', async () => {
    fetchStub = serveDrafts([]);
    const tree = mountDraft();
    await flushUntil(() => tree.container.querySelector('[role="status"]') !== null);
    expect(findButton(tree, 'Copier')).toBeUndefined();
    tree.unmount();
  });
});
