// @vitest-environment jsdom
import { fireEvent } from '@testing-library/react';
import { act } from 'react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';
import './i18n/i18n.setup';
import { App } from './App';
import { dismissToast } from './lib/toast.hook';
import {
  createIsolatedQueryClient,
  type FetchStub,
  flushUntil,
  jsonResponse,
  type MountedTree,
  mountWithClient,
  stubFetch,
} from './lib/queries/queries.test-utils';

const ATLAS_PAGE = 'second-brain/projets/revue-atlas';

const CANDIDATES = {
  generatedAt: '2026-12-06T18:00:00+01:00',
  candidates: [
    {
      title: 'Livrer la revue Atlas',
      why: 'La revue de jeudi décide du budget.',
      horizon: '2026-12-10',
      topic: ATLAS_PAGE,
    },
    { title: 'Reprendre le sport', why: 'Deux semaines sans séance.', horizon: null, topic: null },
    { title: 'Relancer Acme', why: null, horizon: '2026-12-12', topic: null },
    { title: 'Ranger les photos', why: null, horizon: null, topic: null },
  ],
};

const focusBodySchema = z.object({
  items: z.array(
    z.object({
      title: z.string(),
      why: z.string().optional(),
      horizon: z.string().optional(),
      topic: z.string().optional(),
    }),
  ),
});

interface FocusServer {
  readonly candidates: unknown;
  focusItems?: readonly { readonly title: string; readonly horizon?: string }[];
  readonly isWriteRefused?: boolean;
  failingReads?: ReadonlySet<string>;
  heldRead?: Promise<void>;
  readonly writes: z.infer<typeof focusBodySchema>[];
}

function serve(server: FocusServer): FetchStub {
  return stubFetch(async (request) => {
    const path = new URL(request.url).pathname;
    if (path === '/api/session') return jsonResponse({ signedIn: true, registered: true });
    if (request.method === 'GET' && path.startsWith('/api/focus')) await server.heldRead;
    if (request.method === 'GET' && server.failingReads?.has(path) === true)
      return jsonResponse({ error: 'indisponible' }, 500);
    if (path === '/api/focus/candidates') return jsonResponse(server.candidates);
    if (path === '/api/focus' && request.method === 'PUT') {
      if (server.isWriteRefused === true) return jsonResponse({ error: 'Focus refusé.' }, 400);
      const body = focusBodySchema.parse(await request.json());
      server.writes.push(body);
      return jsonResponse({ updatedOn: '2026-12-07', items: body.items });
    }
    if (path === '/api/focus') {
      return jsonResponse({ updatedOn: null, items: server.focusItems ?? [] });
    }
    if (path === '/api/topics') return jsonResponse({ generatedAt: null, topics: [] });
    return jsonResponse({ error: 'non' }, 500);
  });
}

interface HeldRead {
  readonly promise: Promise<void>;
  readonly release: () => void;
}

function holdRead(): HeldRead {
  const resolvers: { release?: () => void } = {};
  const promise = new Promise<void>((resolve) => {
    resolvers.release = resolve;
  });
  return { promise, release: () => resolvers.release?.() };
}

function getCard(tree: MountedTree, title: string): HTMLButtonElement {
  const card = [...tree.container.querySelectorAll<HTMLButtonElement>('button[aria-pressed]')].find(
    (button) => button.textContent.includes(title),
  );
  if (card === undefined) throw new Error(`no card ${title}`);
  return card;
}

function addOwnFocus(tree: MountedTree, title: string): void {
  const form = typeOwnFocus(tree, title).closest('form');
  if (form === null) throw new Error('no own form');
  fireEvent.submit(form);
}

function getButton(tree: MountedTree, label: string): HTMLButtonElement {
  const button = [...tree.container.querySelectorAll('button')].find(
    (candidate) => candidate.textContent === label,
  );
  if (button === undefined) throw new Error(`no button ${label}`);
  return button;
}

function getValidate(tree: MountedTree): HTMLButtonElement {
  return getButton(tree, 'Valider le focus');
}

function typeOwnFocus(tree: MountedTree, title: string): HTMLInputElement {
  const field = tree.container.querySelector<HTMLInputElement>(
    'input[aria-label="Ton propre sujet"]',
  );
  if (field === null) throw new Error('no own field');
  fireEvent.change(field, { target: { value: title } });
  return field;
}

function readOwnFocusRefusal(tree: MountedTree): string | undefined {
  return tree.container.querySelector<HTMLInputElement>('input[aria-label="Ton propre sujet"]')
    ?.validationMessage;
}

async function openFocusTab(mounted: MountedTree): Promise<void> {
  await flushUntil(() => mounted.container.querySelector('[aria-pressed]') !== null);
  fireEvent.click(getButton(mounted, 'Focus'));
}

describe('the Sunday focus', () => {
  beforeAll(() => {
    document.documentElement.lang = 'fr';
  });

  let stub: FetchStub | null = null;
  let tree: MountedTree | null = null;

  afterEach(() => {
    act(() => {
      dismissToast();
    });
    tree?.unmount();
    stub?.restore();
    window.history.replaceState(null, '', '/');
  });

  async function openFocus(
    server: FocusServer,
    shownText: string,
    queryClient = createIsolatedQueryClient(),
  ): Promise<MountedTree> {
    window.history.replaceState(null, '', '/focus');
    stub = serve(server);
    const mounted = mountWithClient(queryClient, <App />);
    await flushUntil(() => mounted.container.textContent.includes(shownText));
    return mounted;
  }

  it('keeps candidates in tap order, flags a fourth, releases one, and writes them in rank order before opening « Jour »', async () => {
    const server: FocusServer = { candidates: CANDIDATES, writes: [] };
    tree = await openFocus(server, 'Livrer la revue Atlas');
    const mounted = tree;
    expect(mounted.container.textContent).toContain('0/3 choisis · semaine du 7 déc.');
    expect(getValidate(mounted).disabled).toBe(true);
    fireEvent.click(getCard(mounted, 'Relancer Acme'));
    fireEvent.click(getCard(mounted, 'Livrer la revue Atlas'));
    fireEvent.click(getCard(mounted, 'Ranger les photos'));
    fireEvent.click(getCard(mounted, 'Reprendre le sport'));
    expect(getCard(mounted, 'Reprendre le sport').textContent).toContain('4');
    expect(mounted.container.textContent).toContain('4/3 choisis');
    fireEvent.click(getCard(mounted, 'Ranger les photos'));
    expect(getCard(mounted, 'Reprendre le sport').textContent).toContain('3');
    expect(mounted.container.textContent).toContain('3/3 choisis');
    const dateFields = mounted.container.querySelectorAll<HTMLInputElement>('input[type="date"]');
    expect([...dateFields].map((field) => field.value)).toEqual(['2026-12-10', '', '2026-12-12']);
    const sportField = dateFields[1];
    if (sportField === undefined) throw new Error('no date field');
    fireEvent.click(sportField);
    fireEvent.change(sportField, { target: { value: '2026-12-13' } });
    expect(getCard(mounted, 'Reprendre le sport').getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(getValidate(mounted));
    await flushUntil(() => window.location.pathname === '/');
    expect(server.writes).toEqual([
      {
        items: [
          { title: 'Relancer Acme', horizon: '2026-12-12' },
          {
            title: 'Livrer la revue Atlas',
            why: 'La revue de jeudi décide du budget.',
            horizon: '2026-12-10',
            topic: ATLAS_PAGE,
          },
          { title: 'Reprendre le sport', why: 'Deux semaines sans séance.', horizon: '2026-12-13' },
        ],
      },
    ]);
    await flushUntil(() => mounted.container.textContent.includes('Focus enregistré'));
  });

  it('stays on the screen and says the error when the focus cannot be written', async () => {
    const server: FocusServer = {
      candidates: { ...CANDIDATES, candidates: CANDIDATES.candidates.slice(0, 2) },
      isWriteRefused: true,
      writes: [],
    };
    tree = await openFocus(server, 'Livrer la revue Atlas');
    const mounted = tree;
    fireEvent.click(getCard(mounted, 'Livrer la revue Atlas'));
    fireEvent.click(getCard(mounted, 'Reprendre le sport'));
    expect(getValidate(mounted).disabled).toBe(false);
    fireEvent.click(getValidate(mounted));
    await flushUntil(() => mounted.container.textContent.includes('Focus refusé.'));
    expect(window.location.pathname).toBe('/focus');
    expect(mounted.container.textContent).toContain('2/3 choisis');
  });

  it('says so without candidates, and lets Hugo write his own focus', async () => {
    const server: FocusServer = { candidates: { generatedAt: null, candidates: [] }, writes: [] };
    tree = await openFocus(server, "Talos n'a pas encore proposé de focus cette semaine");
    const mounted = tree;
    expect(mounted.container.textContent).toContain('0/3 choisis');
    expect(mounted.container.textContent).not.toContain('semaine du');
    expect(getValidate(mounted).disabled).toBe(true);
    addOwnFocus(mounted, '   ');
    await flushUntil(() => readOwnFocusRefusal(mounted) === 'À remplir');
    expect(mounted.container.textContent).toContain('0/3 choisis');
    addOwnFocus(mounted, '  Préparer Noël ');
    await flushUntil(() => mounted.container.textContent.includes('Préparer Noël'));
    expect(getCard(mounted, 'Préparer Noël').getAttribute('aria-pressed')).toBe('true');
    expect(
      mounted.container.querySelector<HTMLInputElement>('input[aria-label="Ton propre sujet"]')
        ?.value,
    ).toBe('');
    expect(mounted.container.textContent).toContain('1/3 choisi');
    expect(mounted.container.textContent).not.toContain('1/3 choisis');
    fireEvent.click(getValidate(mounted));
    await flushUntil(() => window.location.pathname === '/');
    expect(server.writes).toEqual([{ items: [{ title: 'Préparer Noël' }] }]);
  });

  it('starts from the current focus, kept, and offers the candidates it does not hold yet', async () => {
    const server: FocusServer = {
      candidates: CANDIDATES,
      focusItems: [{ title: 'Relancer Acme', horizon: '2026-12-20' }, { title: 'Voir Mamie' }],
      writes: [],
    };
    tree = await openFocus(server, 'Voir Mamie');
    const mounted = tree;
    expect(mounted.container.textContent).toContain('2/3 choisis');
    expect(getCard(mounted, 'Voir Mamie').getAttribute('aria-pressed')).toBe('true');
    expect(getCard(mounted, 'Livrer la revue Atlas').getAttribute('aria-pressed')).toBe('false');
    const acmeCards = [...mounted.container.querySelectorAll('button[aria-pressed]')].filter(
      (button) => button.textContent.includes('Relancer Acme'),
    );
    expect(acmeCards).toHaveLength(1);
    addOwnFocus(mounted, 'voir mamie');
    await flushUntil(() => readOwnFocusRefusal(mounted) === 'Déjà dans la liste');
    expect(mounted.container.textContent).toContain('2/3 choisis');
    fireEvent.click(getValidate(mounted));
    await flushUntil(() => window.location.pathname === '/');
    expect(server.writes).toEqual([
      { items: [{ title: 'Relancer Acme', horizon: '2026-12-20' }, { title: 'Voir Mamie' }] },
    ]);
  });

  async function retryWhileReadIsHeld(mounted: MountedTree, heldRead: HeldRead): Promise<void> {
    const ownField = mounted.container.querySelector('input[aria-label="Ton propre sujet"]');
    fireEvent.click(getButton(mounted, 'Réessayer'));
    await flushUntil(() => mounted.container.querySelector('[role="status"]') !== null);
    expect(ownField?.isConnected).toBe(true);
    expect(mounted.container.textContent).not.toContain('Chargement impossible');
    heldRead.release();
    await flushUntil(() => mounted.container.querySelector('[role="status"]') === null);
    expect(ownField?.isConnected).toBe(true);
  }

  it('keeps the current focus, Hugo’s picks and own titles when the candidates fail, and loads them on retry', async () => {
    const server: FocusServer = {
      candidates: CANDIDATES,
      focusItems: [{ title: 'Voir Mamie' }],
      failingReads: new Set(['/api/focus/candidates']),
      writes: [],
    };
    tree = await openFocus(server, 'Chargement impossible');
    const mounted = tree;
    expect(getCard(mounted, 'Voir Mamie').getAttribute('aria-pressed')).toBe('true');
    expect(mounted.container.querySelector('input[aria-label="Ton propre sujet"]')).not.toBeNull();
    expect(mounted.container.textContent).not.toContain("Talos n'a pas encore proposé");
    expect(getValidate(mounted).disabled).toBe(false);
    addOwnFocus(mounted, 'Mon idée');
    await flushUntil(() => mounted.container.textContent.includes('Mon idée'));
    expect(mounted.container.textContent).toContain('2/3 choisis');
    const heldRead = holdRead();
    server.heldRead = heldRead.promise;
    server.failingReads = new Set();
    await retryWhileReadIsHeld(mounted, heldRead);
    expect(mounted.container.textContent).toContain('Livrer la revue Atlas');
    expect(mounted.container.textContent).not.toContain('Chargement impossible');
    expect(getCard(mounted, 'Voir Mamie').getAttribute('aria-pressed')).toBe('true');
    expect(getCard(mounted, 'Mon idée').getAttribute('aria-pressed')).toBe('true');
    expect(mounted.container.textContent).toContain('2/3 choisis');
  });

  it('offers the candidates but refuses to validate while the current focus fails to load, and keeps Hugo’s choices through the retry', async () => {
    const server: FocusServer = {
      candidates: CANDIDATES,
      focusItems: [{ title: 'Voir Mamie' }],
      failingReads: new Set(['/api/focus']),
      writes: [],
    };
    tree = await openFocus(server, 'Chargement impossible');
    const mounted = tree;
    fireEvent.click(getCard(mounted, 'Livrer la revue Atlas'));
    expect(getCard(mounted, 'Livrer la revue Atlas').getAttribute('aria-pressed')).toBe('true');
    addOwnFocus(mounted, 'Appeler le notaire');
    await flushUntil(() => mounted.container.textContent.includes('Appeler le notaire'));
    expect(getValidate(mounted).disabled).toBe(true);
    typeOwnFocus(mounted, 'Pas encore ajouté');
    const heldRead = holdRead();
    server.heldRead = heldRead.promise;
    server.failingReads = new Set();
    await retryWhileReadIsHeld(mounted, heldRead);
    expect(mounted.container.textContent).toContain('Voir Mamie');
    expect(mounted.container.textContent).not.toContain('Chargement impossible');
    expect(getCard(mounted, 'Voir Mamie').getAttribute('aria-pressed')).toBe('true');
    expect(getCard(mounted, 'Livrer la revue Atlas').getAttribute('aria-pressed')).toBe('true');
    expect(getCard(mounted, 'Appeler le notaire').getAttribute('aria-pressed')).toBe('true');
    expect(
      mounted.container.querySelector<HTMLInputElement>('input[aria-label="Ton propre sujet"]')
        ?.value,
    ).toBe('Pas encore ajouté');
    expect(getValidate(mounted).disabled).toBe(false);
    fireEvent.click(getValidate(mounted));
    await flushUntil(() => window.location.pathname === '/');
    expect(server.writes.at(0)?.items.map((item) => item.title)).toEqual([
      'Voir Mamie',
      'Livrer la revue Atlas',
      'Appeler le notaire',
    ]);
  });

  it('keeps Hugo’s picks and own titles when a read fails on refetch, and adds the current focus once a retry loads it', async () => {
    const server: FocusServer = { candidates: CANDIDATES, writes: [] };
    const queryClient = createIsolatedQueryClient();
    tree = await openFocus(server, 'Livrer la revue Atlas', queryClient);
    const mounted = tree;
    fireEvent.click(getCard(mounted, 'Livrer la revue Atlas'));
    addOwnFocus(mounted, 'Préparer Noël');
    await flushUntil(() => mounted.container.textContent.includes('Préparer Noël'));
    expect(mounted.container.textContent).toContain('2/3 choisis');
    server.failingReads = new Set(['/api/focus', '/api/focus/candidates']);
    server.focusItems = [{ title: 'Voir Mamie' }];
    await act(async () => {
      await queryClient.refetchQueries();
    });
    await flushUntil(() => mounted.container.textContent.includes('Chargement impossible'));
    expect(getCard(mounted, 'Livrer la revue Atlas').getAttribute('aria-pressed')).toBe('true');
    expect(getCard(mounted, 'Préparer Noël').getAttribute('aria-pressed')).toBe('true');
    expect(mounted.container.textContent).toContain('2/3 choisis');
    server.failingReads = new Set();
    fireEvent.click(getButton(mounted, 'Réessayer'));
    await flushUntil(() => mounted.container.textContent.includes('Voir Mamie'));
    expect(mounted.container.textContent).not.toContain('Chargement impossible');
    expect(getCard(mounted, 'Voir Mamie').getAttribute('aria-pressed')).toBe('true');
    expect(getCard(mounted, 'Livrer la revue Atlas').getAttribute('aria-pressed')).toBe('true');
    expect(getCard(mounted, 'Préparer Noël').getAttribute('aria-pressed')).toBe('true');
    expect(mounted.container.textContent).toContain('3/3 choisis');
    fireEvent.click(getValidate(mounted));
    await flushUntil(() => window.location.pathname === '/');
    expect(server.writes.at(0)?.items.map((item) => item.title)).toEqual([
      'Voir Mamie',
      'Livrer la revue Atlas',
      'Préparer Noël',
    ]);
  });

  it('shows the focus on « Jour » as chips, dashed past three, without a count line', async () => {
    stub = serve({
      candidates: CANDIDATES,
      focusItems: [{ title: 'Un' }, { title: 'Deux' }, { title: 'Trois' }, { title: 'Quatre' }],
      writes: [],
    });
    tree = mountWithClient(createIsolatedQueryClient(), <App />);
    const mounted = tree;
    await openFocusTab(mounted);
    await flushUntil(() => mounted.container.textContent.includes('Quatre'));
    const chips = [...mounted.container.querySelectorAll('main section li button')].filter(
      (button) => ['Un', 'Deux', 'Trois', 'Quatre'].includes(button.textContent),
    );
    expect(chips.map((chip) => chip.classList.contains('border-dashed'))).toEqual([
      false,
      false,
      false,
      true,
    ]);
    expect(mounted.container.textContent).not.toContain('conseillés');
  });

  it('links the « Focus de la semaine » label of « Jour » to the focus screen', async () => {
    stub = serve({ candidates: CANDIDATES, writes: [] });
    tree = mountWithClient(createIsolatedQueryClient(), <App />);
    const mounted = tree;
    await openFocusTab(mounted);
    await flushUntil(
      () =>
        mounted.container.querySelector('a[href="/focus"]')?.textContent === 'Focus de la semaine',
    );
    const link = mounted.container.querySelector('a[href="/focus"]');
    if (link === null) throw new Error('no focus link');
    fireEvent.click(link);
    await flushUntil(() => mounted.container.textContent.includes('Garde trois sujets'));
    expect(window.location.pathname).toBe('/focus');
  });
});
