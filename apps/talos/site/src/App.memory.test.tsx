// @vitest-environment jsdom
import { fireEvent } from '@testing-library/react';
import { act } from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import './i18n/i18n.setup';
import { App } from './App';
import { closeActionSheet } from './lib/action-sheet.hook';
import {
  createIsolatedQueryClient,
  flushTasks,
  flushUntil,
  jsonResponse,
  type MountedTree,
  mountWithClient,
  stubFetch,
} from './lib/queries/queries.test-utils';

const GARDEN = 'second-brain/domaines/jardin';
const GREENHOUSE = 'second-brain/projets/serre';
const FRESHNESS_PATH = '/api/freshness';
const RECURRING_TASKS_PATH = '/api/recurring-tasks';
const LONG_PRESS_MS = 450;
const ALERT_TEXT_CLASS = 'text-danger';

const LATE_PAGE = {
  slug: 'second-brain/personnes/alice-martin',
  title: 'Alice Martin',
  kind: 'personne',
  closeness: 4,
  summarizedOn: '2026-10-16',
  factCount: 3,
  containedFactCount: 0,
  lateness: 12,
};

const FRESHNESS = {
  generatedAt: '2026-11-11T20:10:00+01:00',
  lateCount: 7,
  pages: [
    LATE_PAGE,
    {
      ...LATE_PAGE,
      slug: GREENHOUSE,
      title: 'Serre',
      kind: 'projet',
      summarizedOn: '2026-09-12',
      lateness: 48,
    },
    {
      ...LATE_PAGE,
      slug: 'second-brain/projets/potager',
      title: 'Potager',
      kind: 'projet',
      closeness: null,
      summarizedOn: '2026-10-01',
      lateness: 30,
    },
    {
      ...LATE_PAGE,
      slug: 'second-brain/domaines/cuisine',
      title: 'Cuisine',
      kind: 'domaine',
      closeness: 2,
      summarizedOn: '2026-10-05',
      lateness: 20,
    },
  ],
};

function page(path: string, title: string, markdown: string, summarizedOn: string | null) {
  return {
    path,
    title,
    type: 'page',
    frontMatter: {},
    markdown,
    outgoingLinks: [],
    incomingLinks: [],
    summarizedOn,
  };
}

const ROUTES: Record<string, unknown> = {
  '/api/session': { signedIn: true, registered: true },
  '/api/today': {
    commitmentCounts: { owed: 0, awaited: 2 },
    lastRuns: null,
    pendingProposalCount: 0,
    readyDraftCount: 1,
  },
  [RECURRING_TASKS_PATH]: {
    generatedAt: '2026-11-11T05:00:00Z',
    tasks: [
      { id: 'tri', title: 'Tri', cadence: 'mensuel', routine: 'nuit', what: 'Trier.', isDue: true },
      {
        id: 'bilan',
        title: 'Bilan',
        cadence: 'mensuel',
        routine: 'nuit',
        what: 'Faire.',
        isDue: true,
      },
    ],
  },
  [FRESHNESS_PATH]: FRESHNESS,
  [`/api/pages/${GARDEN}`]: page(
    GARDEN,
    'Jardin',
    `# Jardin\n\n## En bref\n\nLe jardin.\n\n## Comprend\n\n- [[${GREENHOUSE}]] | statut: en-pause\n`,
    '2026-10-20',
  ),
  [`/api/pages/${GREENHOUSE}`]: page(
    GREENHOUSE,
    'Serre',
    '# Serre\n\nVitres à poser.\n',
    '2026-09-12',
  ),
  '/api/pages/journal/2026-10-05': page('journal/2026-10-05', '2026-10-05', '# 2026-10-05\n', null),
};

function answer(routes: Record<string, unknown>): (request: Request) => Promise<Response> {
  return (request) => {
    const body = routes[decodeURI(new URL(request.url).pathname)];
    return Promise.resolve(
      body === undefined ? jsonResponse({ error: 'non' }, 500) : jsonResponse(body),
    );
  };
}

function getSummaryLine(tree: MountedTree): HTMLParagraphElement {
  const line = [...tree.container.querySelectorAll('p')].find((paragraph) =>
    paragraph.textContent.startsWith('Résumé du'),
  );
  if (line === undefined) throw new Error('no summary line');
  return line;
}

// @FollowsBlueprint test-jsdom-gap-stub
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.open = false;
  };
});

describe('the memory, its late pages made visible', () => {
  let restoreFetch: (() => void) | null = null;

  async function openApp(
    address: string,
    isShown: (tree: MountedTree) => boolean,
    handler = answer(ROUTES),
  ): Promise<MountedTree> {
    window.history.replaceState(null, '', address);
    const fetchStub = stubFetch(handler);
    restoreFetch = fetchStub.restore;
    const tree = mountWithClient(createIsolatedQueryClient(), <App />);
    await flushUntil(() => isShown(tree));
    await flushTasks();
    return tree;
  }

  beforeEach(() => {
    vi.stubGlobal('matchMedia', () => ({
      matches: true,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }));
  });

  afterEach(() => {
    closeActionSheet();
    restoreFetch?.();
    vi.unstubAllGlobals();
    window.history.replaceState(null, '', '/');
  });

  it('lists six doors below the graph and the index, each with the count its old tile had, each opening its screen', async () => {
    const tree = await openApp('/brain', (shown) => shown.container.textContent.includes('1 prêt'));
    const block = tree.container.querySelector('nav[aria-label="Ailleurs dans Talos"]');
    if (block === null) throw new Error('no shortcuts block');
    const graph = tree.container.querySelector('a[href="/brain/graph"]');
    expect(
      (graph?.compareDocumentPosition(block) ?? 0) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).not.toBe(0);
    const tiles = [...block.querySelectorAll('a')];
    expect(tiles.map((tile) => tile.getAttribute('href'))).toStrictEqual([
      '/commitments',
      '/drafts',
      '/relations',
      '/recurring',
      '/runs',
      '/history',
    ]);
    expect(tiles.map((tile) => tile.textContent)).toStrictEqual([
      'Engagements2 attendus · 0 dû',
      'Brouillons1 prêt',
      'Relations',
      'Récurrentes2 en retard',
      'Lancements',
      'Historique',
    ]);
    expect(tiles[0]?.querySelector('.text-ink-faint')?.textContent).toBe(' · 0 dû');
    const drafts = tiles[1];
    if (drafts === undefined) throw new Error('no drafts tile');
    fireEvent.click(drafts);
    expect(window.location.pathname).toBe('/drafts');
    tree.unmount();
  });

  it.each([
    ['no count', 'while they are loading', () => new Promise<Response>(() => undefined)],
    ['no count', 'when they failed to load', () => Promise.resolve(jsonResponse({}, 500))],
    [
      'a muted zero',
      'once loaded with none due',
      () => Promise.resolve(jsonResponse({ generatedAt: null, tasks: [] })),
    ],
  ])('shows %s of due recurring tasks on their tile %s', async (count, _state, answerTasks) => {
    const answerRoutes = answer(ROUTES);
    const tree = await openApp(
      '/brain',
      (shown) => shown.container.textContent.includes('1 prêt'),
      (request) =>
        new URL(request.url).pathname === RECURRING_TASKS_PATH
          ? answerTasks()
          : answerRoutes(request),
    );
    await flushTasks();
    const tile = tree.container.querySelector('a[href="/recurring"]');
    expect(tile?.textContent).toBe(count === 'no count' ? 'Récurrentes' : 'Récurrentes0 en retard');
    expect(tile?.querySelector('.text-ink-faint')?.textContent).toBe(
      count === 'no count' ? undefined : '0 en retard',
    );
    tree.unmount();
  });

  it('opens the action sheet of a door on a long press, except on the runs', async () => {
    const tree = await openApp('/brain', (shown) => shown.container.textContent.includes('1 prêt'));
    const relations = tree.container.querySelector('a[href="/relations"]');
    const runs = tree.container.querySelector('a[href="/runs"]');
    if (relations === null || runs === null) throw new Error('no tile');
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    fireEvent.pointerDown(runs, { button: 0, clientX: 5, clientY: 5 });
    act(() => {
      vi.advanceTimersByTime(LONG_PRESS_MS);
    });
    fireEvent.pointerUp(runs);
    expect(tree.container.querySelector('dialog')).toBeNull();
    fireEvent.pointerDown(relations, { button: 0, clientX: 5, clientY: 5 });
    act(() => {
      vi.advanceTimersByTime(LONG_PRESS_MS);
    });
    vi.useRealTimers();
    fireEvent.pointerUp(relations);
    const scrim = tree.container.querySelector('button[aria-label="Fermer"]');
    if (scrim === null) throw new Error('no scrim');
    fireEvent.click(scrim);
    expect(tree.container.querySelector('dialog')?.getAttribute('aria-label')).toBe('Relations');
    tree.unmount();
  });

  it('lists the late pages above the search, in a sheet opened on a tap, the most late first, each with the name of its level by its kind and none without a closeness, each opening its page', async () => {
    const tree = await openApp('/brain', (shown) =>
      shown.container.textContent.includes('En retard'),
    );
    const opener = [...tree.container.querySelectorAll('button')].find(
      (button) => button.textContent === 'En retard · 7',
    );
    if (opener === undefined) throw new Error('no late pages');
    expect(tree.container.textContent).not.toContain('Potager');
    const search = tree.container.querySelector('input[type="search"]');
    if (search === null) throw new Error('no search');
    expect(opener.compareDocumentPosition(search) & Node.DOCUMENT_POSITION_FOLLOWING).not.toBe(0);
    fireEvent.click(opener);
    const section = tree.container.querySelector('dialog[open]');
    if (section === null) throw new Error('no late sheet');
    expect([...section.querySelectorAll('li')].map((row) => row.textContent)).toStrictEqual([
      'Serreprojet · Important · Résumé du sam. 12 sept.',
      'Potagerprojet · Résumé du jeu. 1 oct.',
      'Cuisinedomaine · Secondaire · Résumé du lun. 5 oct.',
      'Alice Martinpersonne · Proches · Résumé du ven. 16 oct.',
    ]);
    const first = section.querySelector('a');
    if (first === null) throw new Error('no late page');
    fireEvent.click(first);
    await flushUntil(() => tree.container.textContent.includes('Vitres à poser.'));
    expect(decodeURI(window.location.pathname)).toBe(`/brain/page/${GREENHOUSE}`);
    tree.unmount();
  });

  it.each([
    ['nothing is late', { generatedAt: null, lateCount: 0, pages: [] }],
    ['the state failed to load', undefined],
  ])('shows no late section when %s', async (_state, freshness) => {
    const tree = await openApp(
      '/brain',
      (shown) => shown.container.querySelector('input[type="search"]') !== null,
      answer({ ...ROUTES, [FRESHNESS_PATH]: freshness }),
    );
    await flushTasks();
    expect(tree.container.textContent).not.toContain('En retard');
    tree.unmount();
  });

  it('shows the results of a search in place of everything under the field, until it is cleared', async () => {
    const answerRoutes = answer(ROUTES);
    const tree = await openApp(
      '/brain',
      (shown) => shown.container.textContent.includes('En retard'),
      (request) =>
        new URL(request.url).pathname.startsWith('/api/search')
          ? Promise.resolve(
              jsonResponse([
                { path: GARDEN, title: 'Jardin', excerpt: '# Les tomates.' },
                { path: GREENHOUSE, title: 'Serre à tomates', excerpt: '# Serre à tomates' },
              ]),
            )
          : answerRoutes(request),
    );
    const { container } = tree;
    const field = container.querySelector<HTMLInputElement>('input[type="search"]');
    if (field === null) throw new Error('no search');
    fireEvent.change(field, { target: { value: 'tomates' } });
    await flushUntil(() => container.textContent.includes('Les tomates.'));
    expect(container.textContent).not.toContain('#');
    expect(container.textContent.split('Serre à tomates')).toHaveLength(2);
    expect(container.textContent).not.toContain('En retard');
    expect(container.querySelector('a[href="/brain/graph"]')).toBeNull();
    expect(container.querySelector('nav[aria-label="Ailleurs dans Talos"]')).toBeNull();
    expect(container.querySelector('input[type="search"]')).toBe(field);
    fireEvent.change(field, { target: { value: '' } });
    await flushUntil(() => container.textContent.includes('En retard'));
    expect(container.querySelector('nav[aria-label="Ailleurs dans Talos"] h2')).toBeNull();
    tree.unmount();
  });

  it('says under the title of a page when its summary was written, calmly when the page is not late', async () => {
    const tree = await openApp(`/brain/page/${GARDEN}`, (shown) =>
      shown.container.textContent.includes('Résumé du'),
    );
    const line = getSummaryLine(tree);
    expect(line.textContent).toBe('Résumé du mar. 20 oct.');
    expect(line.className).not.toContain(ALERT_TEXT_CLASS);
    expect(tree.container.querySelector('h1')?.textContent).toBe('Jardin');
    expect(tree.container.querySelectorAll('h1')).toHaveLength(1);
    expect(tree.container.textContent).not.toContain(GARDEN);
    expect(line.nextElementSibling?.textContent).toContain('Le jardin.');
    expect(tree.container.textContent).toContain('Comprend');
    expect(tree.container.textContent).not.toContain('Projets liés');
    tree.unmount();
  });

  it('says in words and in the alert colour that the summary of a late page is late', async () => {
    const tree = await openApp(`/brain/page/${GREENHOUSE}`, (shown) =>
      shown.container.textContent.includes('en retard'),
    );
    const line = getSummaryLine(tree);
    expect(line.textContent).toBe('Résumé du sam. 12 sept., en retard');
    expect(line.className).toContain(ALERT_TEXT_CLASS);
    tree.unmount();
  });

  it('shows no summary line on what is not an entity', async () => {
    const tree = await openApp(
      '/brain/page/journal/2026-10-05',
      (shown) => shown.container.querySelector('h1')?.textContent === '2026-10-05',
    );
    await flushTasks();
    expect(tree.container.textContent).not.toContain('Résumé du');
    tree.unmount();
  });
});
