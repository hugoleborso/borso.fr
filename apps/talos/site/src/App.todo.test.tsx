// @vitest-environment jsdom
import { fireEvent } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import './i18n/i18n.setup';
import { App } from './App';
import {
  addDaysToIsoDay,
  DISPLAY_LOCALE,
  formatShortDay,
  selectWeekEnd,
  toIsoDay,
} from './lib/calendar-day.utils';
import {
  createIsolatedQueryClient,
  type FetchStub,
  flushTasks,
  flushUntil,
  jsonResponse,
  type MountedTree,
  mountWithClient,
  stubFetch,
} from './lib/queries/queries.test-utils';

const TODAY = toIsoDay(new Date());
const OVERDUE_DAY = addDaysToIsoDay(TODAY, -3);
const LATER_DAY = addDaysToIsoDay(selectWeekEnd(TODAY), 2);
const ATLAS_PAGE = 'second-brain/projets/revue-atlas';
const SERRE_PAGE = 'second-brain/projets/serre';
const ACTIVE_TAB_CLASS_NAME = 'bg-on-shell/12';

const PERSONAL_TODOS = [
  { id: 'p1', text: 'Arroser le ficus', done: false, addedOn: '2026-10-04' },
  { id: 'p2', text: 'Envoyer le devis', done: false, dueDate: OVERDUE_DAY },
  { id: 'p3', text: 'Appeler la banque', done: false, dueDate: TODAY, topic: ATLAS_PAGE },
  {
    id: 'p4',
    text: 'Remplir le formulaire',
    done: false,
    dueDate: LATER_DAY,
    ready: { link: 'https://example.com/formulaire', recap: 'Formulaire pré-rempli' },
  },
  { id: 'p5', text: 'Fait hier', done: true, doneOn: addDaysToIsoDay(TODAY, -1) },
  { id: 'p6', text: 'Fait ce matin', done: true, doneOn: TODAY, dueDate: TODAY },
];
const WORK_TODO = {
  id: 'w1',
  text: 'Relire la maquette',
  done: false,
  addedOn: '2026-10-05',
  topic: ATLAS_PAGE,
};

const AWAITED_NAMED = {
  path: 'engagements/chiffres-atlas',
  title: 'Chiffres Atlas',
  direction: 'awaited',
  counterpartName: 'Alice Martin',
  action: 'Envoyer les chiffres',
  dueDate: addDaysToIsoDay(TODAY, 2),
};
const AWAITED_LOOSE = {
  path: 'engagements/contrat',
  title: 'Retour du contrat',
  direction: 'awaited',
  counterpartName: 'Camille Durand',
  action: 'Renvoyer le contrat',
};

const TOPICS = {
  generatedAt: `${TODAY}T03:00:00+01:00`,
  topics: [
    {
      page: ATLAS_PAGE,
      title: 'Revue Atlas',
      weather: 'orange',
      reason: 'Chiffres à consolider',
      commitmentPaths: [AWAITED_NAMED.path, 'engagements/clos'],
    },
    { page: SERRE_PAGE, title: 'Serre', weather: 'green', reason: null, commitmentPaths: [] },
  ],
};

const READS: Record<string, unknown> = {
  '/api/session': { signedIn: true, registered: true },
  '/api/todos': { items: PERSONAL_TODOS },
  '/api/work-todos': { items: [WORK_TODO] },
  '/api/topics': TOPICS,
  '/api/commitments': {
    items: [AWAITED_NAMED, AWAITED_LOOSE, { ...AWAITED_LOOSE, path: 'x', direction: 'owed' }],
  },
};

function serve(reads: Record<string, unknown>): FetchStub {
  return stubFetch((request) => {
    const path = new URL(request.url).pathname;
    if (request.method === 'POST') {
      return Promise.resolve(
        jsonResponse({ id: 'n1', text: 'Nouvelle', done: false, addedOn: TODAY }, 201),
      );
    }
    if (request.method === 'PATCH') {
      return Promise.resolve(jsonResponse({ ...WORK_TODO, done: true, doneOn: TODAY }));
    }
    const body = reads[path];
    return Promise.resolve(
      body === undefined ? jsonResponse({ error: 'non' }, 500) : jsonResponse(body),
    );
  });
}

async function openApp(address: string, shownText: string): Promise<MountedTree> {
  window.history.replaceState(null, '', address);
  const tree = mountWithClient(createIsolatedQueryClient(), <App />);
  await flushUntil(() => tree.container.textContent.includes(shownText));
  await flushTasks();
  return tree;
}

function viewToggle(tree: MountedTree): HTMLButtonElement[] {
  return [...tree.container.querySelectorAll<HTMLButtonElement>('[aria-label="Vue"] button')];
}

function chooseView(tree: MountedTree, label: string): void {
  const button = viewToggle(tree).find((candidate) => candidate.textContent === label);
  if (button === undefined) throw new Error(`no view ${label}`);
  fireEvent.click(button);
}

function readGroups(tree: MountedTree): { label: string | undefined; rows: string[] }[] {
  return listGroups(tree).map((group) => ({
    label: group.querySelector('h2')?.textContent,
    rows: listGroupRows(group).map((row) => row.textContent),
  }));
}

function listGroups(tree: MountedTree): HTMLLIElement[] {
  const groups = [
    ...tree.container.querySelectorAll<HTMLLIElement>('[data-todo-list] [data-list-group]'),
  ];
  if (new Set(groups.map((group) => group.parentElement)).size > 1) {
    throw new Error('more than one list');
  }
  return groups;
}

function listGroupRows(group: HTMLLIElement): HTMLLIElement[] {
  return [...group.querySelectorAll('li')];
}

function readStretches(rows: readonly HTMLLIElement[] | undefined): (string | null)[] {
  return (rows ?? []).map(
    (row) => row.querySelector('[data-meander-line]')?.getAttribute('data-meander-line') ?? null,
  );
}

function getRow(tree: MountedTree, text: string): HTMLLIElement {
  const row = [
    ...tree.container.querySelectorAll<HTMLLIElement>('main li:not([data-list-group])'),
  ].find((candidate) => candidate.textContent.includes(text));
  if (row === undefined) throw new Error(`no row ${text}`);
  return row;
}

describe('the one todo tab', () => {
  let stub: FetchStub | undefined;
  let tree: MountedTree | undefined;

  afterEach(() => {
    tree?.unmount();
    stub?.restore();
    localStorage.clear();
    window.history.replaceState(null, '', '/');
  });

  it('keeps the tabs, opens by moment, and merges both lists without the old switches', async () => {
    stub = serve(READS);
    tree = await openApp('/todos', WORK_TODO.text);
    expect(
      [...tree.container.querySelectorAll('nav[aria-label="Navigation principale"] a')].map(
        (tab) => tab.textContent,
      ),
    ).toStrictEqual(['Jour', 'Todo', 'Décider', 'Mémoire', 'Parler à Talos']);
    expect(viewToggle(tree).map((button) => button.getAttribute('aria-pressed'))).toStrictEqual([
      'true',
      'false',
    ]);
    expect(viewToggle(tree).map((button) => button.textContent)).toStrictEqual([
      'Par moment',
      'Par sujet',
    ]);
    expect(tree.container.querySelector('[aria-label="Liste"]')).toBeNull();
    expect(tree.container.querySelector('[aria-label="Filtre"]')).toBeNull();
    expect(getRow(tree, WORK_TODO.text).querySelector('button p')?.textContent).toBe(
      `${WORK_TODO.text} taff`,
    );
    expect(getRow(tree, 'Arroser le ficus').querySelector('button p')?.textContent).toBe(
      'Arroser le ficus',
    );
  });

  it('groups the todos by moment, overdue first with its red line, the topic under its todo, done today struck and not counted', async () => {
    stub = serve(READS);
    tree = await openApp('/todos', WORK_TODO.text);
    const groups = readGroups(tree);
    expect(groups.map((group) => group.label)).toStrictEqual([
      "Aujourd'hui2",
      'Plus tard1',
      'Sans date2',
    ]);
    expect(groups[0]?.rows).toStrictEqual([
      `Envoyer le devisen retard · ${formatShortDay(OVERDUE_DAY, DISPLAY_LOCALE)}`,
      'Appeler la banqueRevue Atlas',
      'Fait ce matin',
    ]);
    expect(groups[1]?.rows[0]).toContain(`Remplir le formulaire prêt`);
    expect(groups[1]?.rows[0]).toContain(formatShortDay(LATER_DAY, DISPLAY_LOCALE));
    expect(tree.container.textContent).not.toContain('Fait hier');
    const overdue = getRow(tree, 'Envoyer le devis');
    expect(overdue.querySelector('input')?.className).toContain('ring-danger');
    expect(overdue.querySelector('p.text-danger')?.textContent).toContain('en retard');
    expect(getRow(tree, 'Appeler la banque').querySelector('input')?.className).toContain(
      'ring-meander-now',
    );
    expect(getRow(tree, 'Fait ce matin').querySelector('.line-through')).not.toBeNull();
    const [today, later, undated] = listGroups(tree).map(listGroupRows);
    expect(today?.some((row) => row.querySelector('.bg-meander-now') !== null)).toBe(true);
    expect(undated?.some((row) => row.querySelector('.bg-meander') !== null)).toBe(true);
    expect(undated?.some((row) => row.querySelector('.bg-meander-now') !== null)).toBe(false);
    expect(readStretches(later)).toStrictEqual([null]);
    expect(readStretches(undated)).toStrictEqual(['first', 'last']);
  });

  it('opens a prepared step in a new tab from its own link, outside the row text', async () => {
    stub = serve(READS);
    tree = await openApp('/todos', WORK_TODO.text);
    const row = getRow(tree, 'Remplir le formulaire');
    const link = row.querySelector('a[aria-label="Ouvrir la démarche"]');
    expect(link?.getAttribute('href')).toBe('https://example.com/formulaire');
    expect(link?.getAttribute('target')).toBe('_blank');
    expect(link?.getAttribute('rel')).toBe('noopener noreferrer');
    expect(link?.closest('button')).toBeNull();
    expect(link?.parentElement?.textContent).toBe('Formulaire pré-rempli');
  });

  it('groups by subject with the weather, the awaited commitments under their topic, then the loose ones', async () => {
    stub = serve(READS);
    tree = await openApp('/todos', WORK_TODO.text);
    chooseView(tree, 'Par sujet');
    await flushUntil(() => tree?.container.textContent.includes('Renvoyer le contrat') === true);
    const groups = readGroups(tree);
    expect(groups.map((group) => group.label)).toStrictEqual([
      'Revue AtlasChiffres à consolider',
      'Serre',
      'Sans sujet',
    ]);
    expect(groups[0]?.rows).toStrictEqual([
      'Appeler la banque',
      `${WORK_TODO.text} taff`,
      `Alice · Envoyer les chiffresen attente · ${formatShortDay(AWAITED_NAMED.dueDate, DISPLAY_LOCALE)}`,
    ]);
    expect(groups[1]?.rows).toStrictEqual(["Rien d'ouvert"]);
    expect(groups[2]?.rows[0]).toContain('Envoyer le devis');
    expect(groups[2]?.rows.at(-1)).toBe('Camille · Renvoyer le contraten attente');
    const awaited = tree.container.querySelector<HTMLAnchorElement>(
      `a[href="/commitments/${AWAITED_NAMED.path}"]`,
    );
    expect(awaited?.querySelector('[data-awaited-station]')?.className).toContain('border-dashed');
    expect(awaited?.querySelector('input')).toBeNull();
    expect(tree.container.querySelector('[data-divider] .bg-weather-orange')).not.toBeNull();
    const stretches = listGroups(tree).map((group) => readStretches(listGroupRows(group)));
    expect(stretches[0]).toStrictEqual(['first', 'middle', 'last']);
    expect(stretches[2]?.at(-1)).toBe('last');
  });

  it('puts everything in « Sans sujet » under a line when the topics are not sorted yet', async () => {
    stub = serve({ ...READS, '/api/topics': { generatedAt: null, topics: [] } });
    tree = await openApp('/todos', WORK_TODO.text);
    chooseView(tree, 'Par sujet');
    await flushUntil(() => tree?.container.textContent.includes('Renvoyer le contrat') === true);
    expect(tree.container.textContent).toContain("Talos n'a pas encore rangé tes sujets");
    expect(readGroups(tree).map((group) => group.label)).toStrictEqual(['Sans sujet']);
  });

  it('shows the sorted topics without the not-sorted line when the state has topics but no generation time', async () => {
    stub = serve({ ...READS, '/api/topics': { ...TOPICS, generatedAt: null } });
    tree = await openApp('/todos', WORK_TODO.text);
    chooseView(tree, 'Par sujet');
    await flushUntil(() => tree?.container.textContent.includes('Renvoyer le contrat') === true);
    expect(tree.container.textContent).not.toContain("Talos n'a pas encore rangé tes sujets");
    expect(readGroups(tree).map((group) => group.label)).toStrictEqual([
      'Revue AtlasChiffres à consolider',
      'Serre',
      'Sans sujet',
    ]);
  });

  it('shows the retry instead of « Sans sujet » when the topics fail, and the groups once they answer', async () => {
    const reads: Record<string, unknown> = { ...READS, '/api/topics': undefined };
    stub = serve(reads);
    tree = await openApp('/todos', WORK_TODO.text);
    chooseView(tree, 'Par sujet');
    await flushUntil(() => tree?.container.textContent.includes('Réessayer') === true);
    expect(readGroups(tree)).toStrictEqual([]);
    expect(tree.container.textContent).not.toContain('Sans sujet');
    reads['/api/topics'] = TOPICS;
    const retry = [...tree.container.querySelectorAll('[data-todo-list] button')].find(
      (button) => button.textContent === 'Réessayer',
    );
    if (retry === undefined) throw new Error('no retry in the topic view');
    fireEvent.click(retry);
    await flushUntil(() => tree?.container.textContent.includes('Revue Atlas') === true);
    expect(readGroups(tree).map((group) => group.label)).toStrictEqual([
      'Revue AtlasChiffres à consolider',
      'Serre',
      'Sans sujet',
    ]);
  });

  it('checks a work row on the work list, and adds to the personal list whatever the view', async () => {
    stub = serve(READS);
    tree = await openApp('/todos', WORK_TODO.text);
    const check = tree.container.querySelector(`input[aria-label="Cocher « ${WORK_TODO.text} »"]`);
    if (check === null) throw new Error('no check on the work row');
    fireEvent.click(check);
    const { calls } = stub;
    await flushUntil(() => calls.some((call) => call.method === 'PATCH'));
    expect(new URL(calls.find((call) => call.method === 'PATCH')?.url ?? '').pathname).toBe(
      '/api/work-todos/w1',
    );
    chooseView(tree, 'Par sujet');
    const input = tree.container.querySelector<HTMLInputElement>(
      'input[placeholder="Nouvelle tâche"]',
    );
    if (input === null) throw new Error('no quick add');
    fireEvent.change(input, { target: { value: 'Nouvelle' } });
    const form = input.closest('form');
    if (form === null) throw new Error('no quick add form');
    fireEvent.submit(form);
    await flushUntil(() => calls.some((call) => call.method === 'POST'));
    expect(new URL(calls.find((call) => call.method === 'POST')?.url ?? '').pathname).toBe(
      '/api/todos',
    );
  });

  it('still shows the personal rows with a retry when the work list fails', async () => {
    stub = serve({ ...READS, '/api/work-todos': undefined });
    tree = await openApp('/todos', 'Réessayer');
    expect(tree.container.textContent).toContain('Arroser le ficus');
    expect(tree.container.textContent).not.toContain(WORK_TODO.text);
  });

  it('opens the former work address on the same screen, and comes back there from a work todo', async () => {
    stub = serve(READS);
    tree = await openApp('/work-todos', WORK_TODO.text);
    const { container } = tree;
    expect(`${window.location.pathname}${window.location.search}`).toBe('/todos?list=work');
    expect(container.textContent).toContain('Arroser le ficus');
    const row = [...container.querySelectorAll('main li button')].find((button) =>
      button.textContent.includes(WORK_TODO.text),
    );
    if (row === undefined) throw new Error('no work row');
    fireEvent.click(row);
    await flushUntil(() => container.querySelector('main h1')?.textContent === WORK_TODO.text);
    expect(window.location.pathname).toBe('/work-todos/w1');
    expect(
      [...container.querySelectorAll('nav a')]
        .filter((tab) => tab.className.includes(ACTIVE_TAB_CLASS_NAME))
        .map((tab) => tab.textContent),
    ).toStrictEqual(['Todo']);
    const back = container.querySelector('button[aria-label="Retour"]');
    if (back === null) throw new Error('no back link');
    fireEvent.click(back);
    await flushUntil(() => container.querySelector('[aria-label="Vue"]') !== null);
    expect(`${window.location.pathname}${window.location.search}`).toBe('/todos?list=work');
    expect(container.textContent).toContain(WORK_TODO.text);
  });
});
