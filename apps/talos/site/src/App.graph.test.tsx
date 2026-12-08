import { fireEvent } from '@testing-library/react';
import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import './i18n/i18n.setup';
import { App } from './App';
import { addDaysToIsoDay, toIsoDay } from './lib/calendar-day.utils';
import {
  createIsolatedQueryClient,
  type FetchStub,
  flushUntil,
  jsonResponse,
  type MountedTree,
  mountWithClient,
  stubFetch,
} from './lib/queries/queries.test-utils';

function readChainedMethod(target: object): () => object {
  return () => new Proxy(target, { get: readChainedMethod });
}

function ChainableGraph(): object {
  return new Proxy({}, { get: readChainedMethod });
}

vi.mock('force-graph', () => ({ default: ChainableGraph }));

const TODAY = toIsoDay(new Date());
const OWNER = 'second-brain/moi';
const ALICE = 'second-brain/personnes/alice-martin';
const BRUNO = 'second-brain/personnes/bruno-durand';
const ACME = 'second-brain/organisations/acme';
const ATLAS = 'second-brain/projets/atlas';

const GRAPH = {
  nodes: [
    { id: OWNER, title: 'Moi', type: 'moi' },
    { id: ALICE, title: 'Alice Martin', type: 'personne', proximity: 4, createdOn: TODAY },
    { id: BRUNO, title: 'Bruno Durand', type: 'personne', proximity: 3 },
    { id: ACME, title: 'Acme', type: 'organisation' },
    { id: ATLAS, title: 'Projet Atlas', type: 'projet', createdOn: addDaysToIsoDay(TODAY, -2) },
  ],
  edges: [
    { source: OWNER, target: ACME, relation: 'travaille_chez', since: '2019', isClosed: false },
    { source: ALICE, target: OWNER, relation: 'ami_de', isClosed: false },
    {
      source: BRUNO,
      target: OWNER,
      relation: 'ami_de',
      since: '2010',
      until: '2015',
      isClosed: true,
    },
    { source: ALICE, target: ATLAS, relation: 'travaille_sur', isClosed: false, createdOn: TODAY },
  ],
};

const RELATIONS = {
  generatedAt: `${TODAY}T03:00:00+01:00`,
  toReconnect: [
    { page: BRUNO, title: 'Bruno Durand', closeness: 4, lastContactOn: null, silentDays: 120 },
    { page: ALICE, title: 'Alice Martin', closeness: 3, lastContactOn: null, silentDays: 20 },
    {
      page: 'second-brain/personnes/sans',
      title: 'Sans Note',
      closeness: null,
      lastContactOn: null,
      silentDays: 200,
    },
  ],
  birthdays: [],
};

const TOPICS = {
  generatedAt: `${TODAY}T03:00:00+01:00`,
  topics: [
    { page: ATLAS, title: 'Projet Atlas', weather: 'orange', reason: null, commitmentPaths: [] },
  ],
};

function serve(routes: Record<string, unknown>): FetchStub {
  return stubFetch((request) => {
    const body = routes[new URL(request.url).pathname];
    return Promise.resolve(
      body === undefined ? jsonResponse({ error: 'non' }, 500) : jsonResponse(body),
    );
  });
}

const ROUTES: Record<string, unknown> = {
  '/api/session': { signedIn: true, registered: true },
  '/api/graph': GRAPH,
  '/api/relations': RELATIONS,
  '/api/topics': TOPICS,
};

function getButton(tree: MountedTree, name: string): HTMLButtonElement {
  const button = [...tree.container.querySelectorAll('button')].find(
    (candidate) => (candidate.getAttribute('aria-label') ?? candidate.textContent) === name,
  );
  if (button === undefined) throw new Error(`no button ${name}`);
  return button;
}

function readFocus(): string | null {
  return new URLSearchParams(window.location.search).get('focus');
}

describe('the graph in four views', () => {
  let stub: FetchStub | null = null;
  let tree: MountedTree | null = null;

  afterEach(() => {
    tree?.unmount();
    stub?.restore();
    window.history.replaceState(null, '', '/');
  });

  async function openGraph(
    address: string,
    shownText: string,
    routes = ROUTES,
  ): Promise<MountedTree> {
    window.history.replaceState(null, '', address);
    stub = serve(routes);
    const mounted = mountWithClient(createIsolatedQueryClient(), <App />);
    await flushUntil(() => mounted.container.textContent.includes(shownText));
    return mounted;
  }

  it('centres the owner by default, with its legend, its count, its chip and its list grouped by role', async () => {
    tree = await openGraph('/brain/graph', 'Moi · au centre');
    const mounted = tree;
    expect(mounted.container.textContent).toContain('3 liens · 1 terminé');
    const legend = mounted.container.querySelector('ul[aria-label="Légende"]');
    expect(legend?.textContent).toBe('MoiPersonneOrganisationlien terminé');
    const chip = mounted.container.querySelector(`a[href="/brain/page/${OWNER}"]`);
    expect(chip?.textContent).toBe('MoiMoi · au centre');
    fireEvent.click(getButton(mounted, 'Liste'));
    const headings = [...mounted.container.querySelectorAll('h3')].map(
      (heading) => heading.textContent,
    );
    expect(headings).toEqual(['ami·e2', 'employeur1']);
    expect(mounted.container.textContent).toContain('Personne · 2010 → 2015');
    fireEvent.click(getButton(mounted, 'AcmeOrganisation · depuis 2019'));
    await flushUntil(() => readFocus() === ACME);
    expect(mounted.container.textContent).toContain('Organisation · au centre');
    expect(getButton(mounted, 'Carte').getAttribute('aria-pressed')).toBe('true');
  });

  it('centres a searched page, and says so when nothing matches', async () => {
    tree = await openGraph('/brain/graph', 'Moi · au centre');
    const mounted = tree;
    const field = mounted.container.querySelector<HTMLInputElement>('input[type="search"]');
    if (field === null) throw new Error('no search field');
    expect(field.value).toBe('Moi');
    expect(
      [...mounted.container.querySelectorAll('datalist option')].map((option) =>
        option.getAttribute('value'),
      ),
    ).toEqual(['Moi', 'Alice Martin', 'Bruno Durand', 'Acme', 'Projet Atlas']);
    fireEvent.change(field, { target: { value: 'zèbre' } });
    act(() => {
      field.form?.requestSubmit();
    });
    expect(mounted.container.textContent).toContain('Aucune page ne correspond');
    fireEvent.change(field, { target: { value: 'atlas' } });
    act(() => {
      field.form?.requestSubmit();
    });
    await flushUntil(() => readFocus() === ATLAS);
    expect(mounted.container.textContent).not.toContain('Aucune page ne correspond');
  });

  it('says so when the centred page is not in the graph, and when the graph is empty', async () => {
    tree = await openGraph(
      '/brain/graph?focus=second-brain/disparu',
      "Cette page n'est pas dans le graphe",
    );
    tree.unmount();
    stub?.restore();
    tree = await openGraph('/brain/graph', 'Le graphe est vide', {
      ...ROUTES,
      '/api/graph': { nodes: [], edges: [] },
    });
    expect(tree.container.querySelector('a[href^="/brain/page/"]')).toBeNull();
  });

  it('keeps the view in the address, so Back returns to « Autour de »', async () => {
    tree = await openGraph('/brain/graph', 'Moi · au centre');
    const mounted = tree;
    fireEvent.click(getButton(mounted, 'Négligés'));
    await flushUntil(() => mounted.container.textContent.includes('À rappeler en premier :'));
    expect(window.location.search).toBe('?view=neglected');
    act(() => {
      window.history.back();
    });
    await flushUntil(() => mounted.container.textContent.includes('Moi · au centre'));
    expect(window.location.search).toBe('');
  });

  it('plots the people with a closeness, names whom to call first, and opens a person around them', async () => {
    tree = await openGraph('/brain/graph?view=neglected', 'À rappeler en premier :');
    const mounted = tree;
    expect(mounted.container.textContent).toContain('Proximité × jours depuis le dernier contact.');
    const dots = [
      ...mounted.container.querySelectorAll('button[aria-label*="jours sans contact"]'),
    ];
    expect(dots.map((dot) => dot.getAttribute('aria-label'))).toEqual([
      'Bruno Durand, proximité 4, 120 jours sans contact',
      'Alice Martin, proximité 3, 20 jours sans contact',
    ]);
    expect(mounted.container.textContent).toContain('Bruno Durand120 j');
    expect(mounted.container.textContent).toContain('Sans Note200 j');
    const first = dots[0];
    if (first === undefined) throw new Error('no dot');
    fireEvent.click(first);
    await flushUntil(() => readFocus() === BRUNO);
    expect(new URLSearchParams(window.location.search).get('view')).toBe('around');
  });

  it('counts one link, one closed link and one silent day in the singular', async () => {
    tree = await openGraph(`/brain/graph?focus=${BRUNO}`, 'Personne · au centre');
    expect(tree.container.textContent).toContain('1 lien · 1 terminé');
    tree.unmount();
    stub?.restore();
    tree = await openGraph(
      '/brain/graph?view=neglected',
      'Proximité × jours depuis le dernier contact.',
      {
        ...ROUTES,
        '/api/relations': {
          ...RELATIONS,
          toReconnect: [{ ...RELATIONS.toReconnect[1], silentDays: 1 }],
        },
      },
    );
    expect(
      tree.container
        .querySelector('button[aria-label$="sans contact"]')
        ?.getAttribute('aria-label'),
    ).toBe('Alice Martin, proximité 3, 1 jour sans contact');
  });

  it('says so when the relations were never computed, or nobody is to call', async () => {
    tree = await openGraph(
      '/brain/graph?view=neglected',
      "Talos n'a pas encore calculé tes relations",
      {
        ...ROUTES,
        '/api/relations': { generatedAt: null, toReconnect: [], birthdays: [] },
      },
    );
    tree.unmount();
    stub?.restore();
    tree = await openGraph('/brain/graph?view=neglected', "Personne à rappeler pour l'instant", {
      ...ROUTES,
      '/api/relations': { ...RELATIONS, toReconnect: [] },
    });
    tree.unmount();
    stub?.restore();
    tree = await openGraph('/brain/graph?view=neglected', 'Personne au-delà de trois mois', {
      ...ROUTES,
      '/api/relations': { ...RELATIONS, toReconnect: RELATIONS.toReconnect.slice(1, 2) },
    });
    expect(tree.container.textContent).not.toContain('Alice Martin20 j');
  });

  it('lists the topics with their weather and people, each opening around its page', async () => {
    tree = await openGraph('/brain/graph?view=topics', 'à pousser · Alice Martin');
    fireEvent.click(getButton(tree, 'Projet Atlasà pousser · Alice Martin'));
    await flushUntil(() => readFocus() === ATLAS);
    expect(new URLSearchParams(window.location.search).get('view')).toBe('around');
  });

  it('leaves the people out of the topics until the graph is read, and offers a retry when it fails', async () => {
    const { '/api/graph': graph, ...withoutGraph } = ROUTES;
    tree = await openGraph('/brain/graph?view=topics', 'Réessayer', withoutGraph);
    expect(tree.container.textContent).toContain('Projet Atlasà pousser');
    expect(tree.container.textContent).not.toContain('aucune personne liée');
    stub?.restore();
    stub = serve({ ...withoutGraph, '/api/graph': graph });
    fireEvent.click(getButton(tree, 'Réessayer'));
    const mounted = tree;
    await flushUntil(() => mounted.container.textContent.includes('à pousser · Alice Martin'));
    expect(mounted.container.textContent).not.toContain('Réessayer');
  });

  it('says so when Talos has not sorted the topics', async () => {
    tree = await openGraph('/brain/graph?view=topics', "Talos n'a pas encore rangé tes sujets", {
      ...ROUTES,
      '/api/topics': { generatedAt: null, topics: [] },
    });
    expect(tree.container.textContent).not.toContain('aucune personne liée');
  });

  it('lists the pages and links of the week, newest first, a link opening around its source', async () => {
    tree = await openGraph('/brain/graph?view=week', 'Nouveaux liens · 1');
    const mounted = tree;
    expect(mounted.container.textContent).toContain('Nouvelles pages · 2');
    expect(mounted.container.textContent).toContain('Alice Martin travaille sur Projet Atlas');
    const rows = [...mounted.container.querySelectorAll('li button')].map((row) => row.textContent);
    expect(rows[0]).toContain('Alice MartinPersonne');
    expect(rows[1]).toContain('Projet AtlasProjet');
    const link = rows.findIndex((row) => row.includes('travaille sur'));
    const linkRow = mounted.container.querySelectorAll('li button')[link];
    if (linkRow === undefined) throw new Error('no link row');
    fireEvent.click(linkRow);
    await flushUntil(() => readFocus() === ALICE);
    expect(new URLSearchParams(window.location.search).get('view')).toBe('around');
  });

  it('says so when nothing is new this week', async () => {
    tree = await openGraph('/brain/graph?view=week', 'Rien de nouveau cette semaine', {
      ...ROUTES,
      '/api/graph': { nodes: [{ id: OWNER, title: 'Moi', type: 'moi' }], edges: [] },
    });
    expect(tree.container.textContent).not.toContain('Nouvelles pages');
  });
});
