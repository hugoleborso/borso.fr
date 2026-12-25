// @vitest-environment jsdom
import { fireEvent } from '@testing-library/react';
import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import './i18n/i18n.setup';
import { App } from './App';
import { closeActionSheet } from './lib/action-sheet.hook';
import { addDaysToIsoDay, DISPLAY_LOCALE, formatLongDay, toIsoDay } from './lib/calendar-day.utils';
import {
  createIsolatedQueryClient,
  flushTasks,
  flushUntil,
  jsonResponse,
  type MountedTree,
  mountWithClient,
  stubFetch,
} from './lib/queries/queries.test-utils';

const WATCH = {
  id: 'veille-meteo',
  title: 'Veille météo',
  cadence: 'hebdomadaire',
  routine: 'nuit',
  what: 'Relever les prévisions de la semaine.',
  lastRunOn: '2026-10-01',
  nextRunOn: '2026-10-15',
  isDue: false,
};

const RECURRING_TASKS = [
  WATCH,
  { ...WATCH, id: 'tri-photos', title: 'Tri des photos', nextRunOn: '2026-10-07', isDue: true },
  { ...WATCH, id: 'bilan-budget', title: 'Bilan du budget', nextRunOn: '2026-10-06', isDue: true },
];

const TODAY = toIsoDay(new Date());
const TOMORROW = addDaysToIsoDay(TODAY, 1);
const ATLAS_PAGE = 'second-brain/projets/revue-atlas';
const PREP_PAGE = 'second-brain/reunions/revue-atlas';

const PERSONAL_TODOS = [
  { id: 'a1', text: 'Envoyer le devis', done: false, dueDate: addDaysToIsoDay(TODAY, -2) },
  {
    id: 'b2',
    text: 'Appeler Bruno',
    done: false,
    dueDate: TODAY,
    ready: { link: 'https://example.com/bruno', recap: null },
  },
  { id: 'c3', text: 'Ranger le garage', done: false },
  { id: 'd4', text: 'Consolider les chiffres', done: false, topic: ATLAS_PAGE },
];

const WORK_TODOS = [{ id: 'w1', text: 'Préparer la démo', done: false, topic: ATLAS_PAGE }];

const DAY_PLAN = {
  generatedAt: `${TODAY}T07:00:00+01:00`,
  date: TODAY,
  place: 'Lyon',
  meetings: [
    { startsAt: `${TODAY}T00:00:00+01:00`, title: 'Point passé', prepPage: null, matters: true },
    {
      startsAt: `${TOMORROW}T14:00:00+01:00`,
      title: 'Revue trimestrielle Atlas',
      prepPage: PREP_PAGE,
      matters: true,
    },
    {
      startsAt: `${TOMORROW}T09:30:00+01:00`,
      title: 'Point équipe',
      prepPage: null,
      matters: false,
    },
  ],
  todoIds: ['b2', 'inconnu', 'a1', 'c3', 'd4'],
};

const WEEK_DAYS = [0, 1, 2, 3, 4, 5, 6].map((offset) => ({
  date: addDaysToIsoDay(TODAY, offset),
  meetingHours: offset === 0 ? 5.5 : 0,
  hoursToConfirm: offset === 0 ? 1.5 : 0,
  evening: offset === 0 ? 'Dîner chez des amis' : offset === 2 ? 'Concert' : null,
  eveningKind: offset === 0 ? 'block' : offset === 2 ? 'meeting' : null,
  load: offset === 0 ? 'orange' : 'green',
  sport: offset === 1 ? 'Course 18:00' : null,
}));

const WEEK = {
  generatedAt: `${TODAY}T03:00:00+01:00`,
  from: TODAY,
  to: addDaysToIsoDay(TODAY, 6),
  score: 4,
  verdict: 'busy',
  advice: 'Garde tes soirées.',
  deadlineCount: 3,
  days: WEEK_DAYS,
};

const TOPICS = {
  generatedAt: `${TODAY}T03:00:00+01:00`,
  topics: [
    {
      page: ATLAS_PAGE,
      title: 'Revue Atlas',
      weather: 'orange',
      reason: 'Chiffres à consolider',
      commitmentPaths: [],
    },
  ],
};

const TODAY_SUMMARY = {
  commitmentCounts: { owed: 4, awaited: 2 },
  lastRuns: {
    scan: { at: '2026-10-08T05:00:00Z', failedSources: ['Strava'] },
    macCollection: null,
  },
  pendingProposalCount: 3,
  readyDraftCount: 0,
};

const DAY_ROUTES: Record<string, unknown> = {
  '/api/session': { signedIn: true, registered: true },
  '/api/messages/claude-code': {
    repository: 'proprietaire/notes',
    environments: { talos: 'env_lecture', build: null },
  },
  '/api/today': TODAY_SUMMARY,
  '/api/day-plan': { plan: DAY_PLAN },
  '/api/week-load': { week: WEEK },
  '/api/topics': TOPICS,
  '/api/focus': {
    updatedOn: TODAY,
    items: [
      { title: 'revue atlas', why: 'La revue approche' },
      { title: '  ' },
      { title: 'Atelier Acme', why: 'Le devis bloque' },
    ],
  },
  '/api/todos': { items: PERSONAL_TODOS },
  '/api/work-todos': { items: WORK_TODOS },
  '/api/recurring-tasks': { generatedAt: '2026-10-08T05:00:00Z', tasks: RECURRING_TASKS },
};

const TALK_ROUTES: Record<string, unknown> = {
  ...DAY_ROUTES,
  '/api/messages/claude-code': {
    repository: 'proprietaire/notes',
    environments: { talos: 'env_lecture', build: 'env_construction' },
  },
};
const DAY_ROUTES_WITHOUT_TARGET: Record<string, unknown> = Object.fromEntries(
  Object.entries(DAY_ROUTES).filter(([path]) => path !== '/api/messages/claude-code'),
);
const TALK_ADDRESS =
  'https://claude.ai/code/new?repo=proprietaire%2Fnotes&environment=env_construction';

function readTalkLink(container: HTMLElement): HTMLAnchorElement | null {
  return (
    [...container.querySelectorAll<HTMLAnchorElement>('nav a')].find(
      (link) => link.textContent === 'Parler à Talos',
    ) ?? null
  );
}

function answerFrom(routes: Record<string, unknown>): (request: Request) => Promise<Response> {
  return (request) => {
    const body = routes[new URL(request.url).pathname];
    return Promise.resolve(
      body === undefined ? jsonResponse({ error: 'non' }, 500) : jsonResponse(body),
    );
  };
}

function stubStandaloneDisplay(): void {
  vi.stubGlobal('matchMedia', () => ({
    matches: true,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
}

function stubDialogs(): void {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.open = false;
  };
}

function getButton(container: HTMLElement, text: string): HTMLButtonElement {
  const button = [...container.querySelectorAll('button')].find(
    (candidate) => candidate.textContent === text,
  );
  if (button === undefined) throw new Error(`no button ${text}`);
  return button;
}

describe('the application shell', () => {
  let restoreFetch: (() => void) | null = null;
  let calls: Request[] = [];

  afterEach(() => {
    closeActionSheet();
    restoreFetch?.();
    vi.unstubAllGlobals();
    vi.useRealTimers();
    Reflect.deleteProperty(navigator, 'serviceWorker');
    window.history.replaceState(null, '', '/');
  });

  it('sends a visitor without a session to the bootstrap step before any passkey exists', async () => {
    vi.stubGlobal('PublicKeyCredential', function PublicKeyCredential() {
      return null;
    });
    restoreFetch = stubFetch(() =>
      Promise.resolve(jsonResponse({ signedIn: false, registered: false })),
    ).restore;
    const tree = mountWithClient(createIsolatedQueryClient(), <App />);
    await flushUntil(() => tree.container.textContent.includes('Code de démarrage'));
    expect(window.location.pathname).toBe('/login');
    expect(tree.container.textContent).toContain('Code de démarrage');
    tree.unmount();
  });

  it.each([
    ['today to a signed-in owner', true, '/'],
    ['the sign-in screen without a session', false, '/login'],
  ])('answers the former consent address with %s', async (_label, signedIn, landing) => {
    window.history.replaceState(null, '', '/oauth/consent?client_id=client-1&state=s-1');
    restoreFetch = stubFetch((request) =>
      Promise.resolve(
        new URL(request.url).pathname === '/api/session'
          ? jsonResponse({ signedIn, registered: true })
          : jsonResponse({ error: 'non' }, 500),
      ),
    ).restore;
    const tree = mountWithClient(createIsolatedQueryClient(), <App />);
    await flushUntil(() => window.location.pathname === landing);
    expect(window.location.pathname).toBe(landing);
    tree.unmount();
  });

  it('opens today behind the tab bar once signed in', async () => {
    restoreFetch = stubFetch((request) =>
      Promise.resolve(
        new URL(request.url).pathname === '/api/session'
          ? jsonResponse({ signedIn: true, registered: true })
          : jsonResponse({ error: 'non' }, 500),
      ),
    ).restore;
    const tree = mountWithClient(createIsolatedQueryClient(), <App />);
    await flushUntil(() => tree.container.querySelector('h1') !== null);
    expect(tree.container.querySelector('nav')?.getAttribute('aria-label')).toBe(
      'Navigation principale',
    );
    expect(tree.container.querySelector('h1')?.textContent).toBe(
      formatLongDay(toIsoDay(new Date()), DISPLAY_LOCALE),
    );
    const titleMark = tree.container.querySelector('h1 img[data-opening-dock]');
    expect(titleMark?.getAttribute('src')).toBe('/icons/coin-face.webp');
    expect(titleMark?.getAttribute('width')).toBe('28');
    expect(tree.container.querySelectorAll('[data-opening-dock]')).toHaveLength(1);
    tree.unmount();
  });

  it('lists the passkeys in the settings and signs out back to the sign-in screen', async () => {
    window.history.replaceState(null, '', '/settings');
    stubDialogs();
    vi.stubGlobal('PublicKeyCredential', function PublicKeyCredential() {
      return null;
    });
    const fetchStub = stubFetch((request) => {
      const routes: Record<string, unknown> = {
        '/api/session': { signedIn: true, registered: true },
        '/api/auth/passkeys': {
          items: [
            { id: '0b6f1c8e-7c1a-4f1e-9a3b-2d4e5f6a7b8c', createdAt: '2026-10-05T08:00:00Z' },
          ],
        },
        '/api/auth/logout': { ok: true },
        '/api/today': DAY_ROUTES['/api/today'],
        '/api/messages/claude-code': DAY_ROUTES['/api/messages/claude-code'],
      };
      const body = routes[new URL(request.url).pathname];
      return Promise.resolve(
        body === undefined ? jsonResponse({ error: 'non' }, 500) : jsonResponse(body),
      );
    });
    restoreFetch = fetchStub.restore;
    const tree = mountWithClient(createIsolatedQueryClient(), <App />);
    await flushUntil(() => tree.container.textContent.includes('Passkeys1'));
    fireEvent.click(getButton(tree.container, 'Passkeys1'));
    expect(tree.container.querySelector('h1')?.textContent).toBe('Réglages');
    expect(tree.container.textContent).toContain('Ajoutée le 5 octobre 2026');
    expect(tree.container.querySelector('[aria-label^="Retirer la passkey"]')).toBeNull();
    expect(
      tree.container.querySelector('dialog')?.contains(getButton(tree.container, 'Ajouter')),
    ).toBe(true);
    const closeSheet = tree.container.querySelector('dialog button[aria-label="Fermer"]');
    if (closeSheet === null) throw new Error('no close button');
    fireEvent.click(closeSheet);
    expect(tree.container.textContent).not.toContain('Passkey 1');
    expect(tree.container.querySelector('main a[aria-label="Retour"]')?.getAttribute('href')).toBe(
      '/',
    );
    await flushUntil(() => tree.container.textContent.includes('Scan il y a'));
    expect(
      [...tree.container.querySelectorAll('main h2')].map((title) => title.textContent),
    ).toStrictEqual(['Scan', 'Notifications']);
    const scanLink = tree.container.querySelector('a[aria-label="Scanner"]');
    expect(scanLink?.getAttribute('href')).toContain('environment=env_lecture');
    expect(scanLink?.getAttribute('href')).toContain('skill%20scanner-sources%20sur');
    expect(
      tree.container.querySelector('button[aria-label="Dernier scan"]')?.textContent,
    ).toContain('1');
    const signOut = [...tree.container.querySelectorAll('button')].find(
      (button) => button.textContent === 'Se déconnecter',
    );
    await act(async () => {
      signOut?.click();
      await Promise.resolve();
    });
    await flushUntil(() => window.location.pathname === '/login');
    expect(window.location.pathname).toBe('/login');
    expect(
      fetchStub.calls.some(
        (call) => call.method === 'POST' && new URL(call.url).pathname === '/api/auth/logout',
      ),
    ).toBe(true);
    tree.unmount();
  });

  async function openDay(routes: Record<string, unknown>, shownText: string): Promise<MountedTree> {
    stubStandaloneDisplay();
    stubDialogs();
    const fetchStub = stubFetch(answerFrom(routes));
    restoreFetch = fetchStub.restore;
    calls = fetchStub.calls;
    const tree = mountWithClient(createIsolatedQueryClient(), <App />);
    await flushUntil(() => tree.container.textContent.includes(shownText));
    await flushTasks();
    return tree;
  }

  it('heads the day with the place, the date and the next meeting that matters, the card opening its prep inside the app', async () => {
    const tree = await openDay(DAY_ROUTES, 'Revue trimestrielle Atlas');
    const { container } = tree;
    const header = container.querySelector('main header');
    expect(header?.querySelector('p')?.textContent).toBe('Lyon');
    expect(header?.querySelector('h1')?.textContent).toBe(formatLongDay(TODAY, DISPLAY_LOCALE));
    expect(header?.querySelector('a[href="/settings"]')).not.toBeNull();
    const card = container.querySelector<HTMLAnchorElement>(`a[href="/brain/page/${PREP_PAGE}"]`);
    expect(card?.textContent).toBe("14:00Revue trimestrielle Atlas+2 autres réunions aujourd'hui");
    expect(card?.hasAttribute('target')).toBe(false);
    expect(card?.querySelector('svg.lucide-chevron-right')).not.toBeNull();
    expect(container.textContent).not.toContain('Point passé');
    for (const removed of ['Brief', 'Activité', 'En attente', 'Raccourcis', 'Scan il y a']) {
      expect(container.textContent).not.toContain(removed);
    }
    tree.unmount();
  });

  it('opens on the first of three tabs, which leads to the learnings that wait', async () => {
    const tree = await openDay(
      { ...DAY_ROUTES, '/api/today': { ...TODAY_SUMMARY, pendingLearningCount: 2 } },
      'Revue trimestrielle Atlas',
    );
    const tabs = [...tree.container.querySelectorAll('main [role="group"] button')];
    expect(tabs.map((tab) => tab.textContent)).toStrictEqual(["Aujourd'hui", 'Semaine', 'Focus']);
    expect(tree.container.querySelector('main a[href="/learnings"]')?.textContent).toBe(
      '2 apprentissages à trancher',
    );
    tree.unmount();
  });

  it('lists the todos Talos picked for today on the meander line, three at most, and checks one on its list', async () => {
    const tree = await openDay(DAY_ROUTES, 'Tes 3 todos du jour');
    const { container } = tree;
    expect(getButton(container, "Aujourd'hui").getAttribute('aria-pressed')).toBe('true');
    const rows = [...container.querySelectorAll('main ul li')].filter(
      (row) => row.querySelector('input[type="checkbox"]') !== null,
    );
    expect(rows.map((row) => row.querySelector('button p')?.textContent)).toStrictEqual([
      'Appeler Bruno prêt',
      'Envoyer le devis',
      'Ranger le garage',
    ]);
    expect(rows[0]?.querySelector('a')).toBeNull();
    expect(rows[0]?.querySelector('input')?.className).toContain('ring-meander-now');
    expect(rows[1]?.querySelector('input')?.className).toContain('ring-danger');
    expect(rows[0]?.querySelector('.bg-meander-now')).not.toBeNull();
    const check = rows[0]?.querySelector('input');
    if (check === null || check === undefined) throw new Error('no check');
    fireEvent.click(check);
    await flushUntil(() => calls.some((call) => call.method === 'PATCH'));
    expect(new URL(calls.find((call) => call.method === 'PATCH')?.url ?? '').pathname).toBe(
      '/api/todos/b2',
    );
    tree.unmount();
  });

  it('opens Claude Code on a long-pressed todo of the day', async () => {
    const tree = await openDay(DAY_ROUTES, 'Appeler Bruno');
    const row = [...tree.container.querySelectorAll('button')].find((button) =>
      button.textContent.includes('Appeler Bruno'),
    );
    if (row === undefined) throw new Error('no row');
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    fireEvent.pointerDown(row, { button: 0, clientX: 5, clientY: 5 });
    act(() => {
      vi.advanceTimersByTime(450);
    });
    const dialog = tree.container.querySelector('dialog');
    expect(dialog?.getAttribute('aria-label')).toBe('Appeler Bruno');
    const discuss = dialog?.querySelector('a');
    const address = new URL(discuss?.getAttribute('href') ?? '');
    expect(address.searchParams.get('repo')).toBe('proprietaire/notes');
    expect(address.searchParams.get('environment')).toBe('env_lecture');
    expect(address.searchParams.get('q')).toContain(
      'Tu vas discuter de la tâche « Appeler Bruno » (todo: personal).',
    );
    const writeText = vi.fn(() => Promise.resolve());
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    if (discuss === undefined || discuss === null) throw new Error('no discuss link');
    fireEvent.pointerDown(discuss);
    fireEvent.click(discuss);
    expect(writeText).toHaveBeenCalledWith(address.searchParams.get('q'));
    Reflect.deleteProperty(navigator, 'clipboard');
    vi.useRealTimers();
    tree.unmount();
  });

  it('shows the week on its toggle, its score, its verdict and seven rows on the rail, and opens a day in a sheet that closes', async () => {
    const tree = await openDay(DAY_ROUTES, 'Revue trimestrielle Atlas');
    const { container } = tree;
    fireEvent.click(getButton(container, 'Semaine'));
    await flushUntil(() => container.textContent.includes('Semaine chargée'));
    const week = container.querySelector('section[aria-label="Semaine"]');
    expect(week?.textContent).toContain('4/5');
    const score = [...(week?.querySelectorAll('span') ?? [])].find(
      (element) => element.textContent === '4/5',
    );
    expect(score?.className).toContain('shrink-0 whitespace-nowrap');
    expect(container.textContent).not.toContain('Revue trimestrielle Atlas');
    expect(week?.textContent).toContain('Garde tes soirées. · 3 échéances');
    const rows = [...(week?.querySelectorAll<HTMLButtonElement>('li > button') ?? [])];
    expect(rows).toHaveLength(7);
    expect(rows[0]?.getAttribute('aria-label')).toBe(
      `${formatLongDay(TODAY, DISPLAY_LOCALE)}, 5 h 30 de réunions, 1 h 30 à confirmer, Soirée : Dîner chez des amis, ton bloc, charge soutenue`,
    );
    expect(rows[1]?.getAttribute('aria-label')).toBe(
      `${formatLongDay(addDaysToIsoDay(TODAY, 1), DISPLAY_LOCALE)}, Aucune réunion, Soirée : libre, Sport : Course 18:00, charge légère`,
    );
    expect(rows[0]?.textContent).toContain('5 h 30');
    expect(rows[0]?.textContent).toContain('Dîner chez des amiston bloc+1 h 30 à confirmer');
    expect(rows[1]?.querySelector('.font-mono')?.textContent).toBe('libre');
    expect(rows[1]?.textContent).toContain('Soirée libre');
    expect(rows[1]?.textContent).toContain('sport : Course 18:00');
    expect(rows[2]?.textContent).toContain("Concertavec d'autres");
    expect(rows[3]?.textContent).not.toContain('ton bloc');
    const firstRing = rows[0]?.querySelector('[data-station-ring]');
    expect(firstRing?.className).toContain('border-weather-orange');
    expect(firstRing?.className).toContain('ring-meander-now');
    expect(rows[1]?.querySelector('[data-station-ring]')?.className).not.toContain(
      'ring-meander-now',
    );
    expect(rows[0]?.querySelector<HTMLElement>('[data-track-filled]')?.style.width).toBe('68.75%');
    expect(rows[0]?.querySelector<HTMLElement>('[data-track-pending]')?.style.width).toBe('18.75%');
    const firstRow = rows[0];
    if (firstRow === undefined) throw new Error('no first row');
    fireEvent.click(firstRow);
    const sheet = container.querySelector('dialog[open]');
    expect(sheet?.textContent).toContain('5 h 30 de réunions');
    expect(sheet?.textContent).toContain('1 h 30 à confirmer');
    expect(sheet?.textContent).toContain('Soirée : Dîner chez des amiston bloc');
    expect(sheet?.textContent).toContain('Sport : repos');
    expect(sheet?.querySelector('.bg-weather-orange')).toBeNull();
    const close = sheet?.querySelector('button[aria-label="Fermer"]');
    if (close === null || close === undefined) throw new Error('no close button');
    fireEvent.click(close);
    expect(container.querySelector('dialog')).toBeNull();
    const secondRow = rows[1];
    if (secondRow === undefined) throw new Error('no second row');
    fireEvent.click(secondRow);
    expect(container.querySelector('dialog[open] h2')?.textContent).toBe('Aucune réunion');
    tree.unmount();
  });

  it('hides the score and the verdict of a week that has none', async () => {
    const tree = await openDay(
      { ...DAY_ROUTES, '/api/week-load': { week: { ...WEEK, score: null, verdict: null } } },
      'Revue trimestrielle Atlas',
    );
    const { container } = tree;
    fireEvent.click(getButton(container, 'Semaine'));
    await flushUntil(() => container.textContent.includes('Garde tes soirées.'));
    const week = container.querySelector('section[aria-label="Semaine"]');
    expect(week?.firstElementChild?.textContent).toBe('Garde tes soirées. · 3 échéances');
    tree.unmount();
  });

  it('lists the focus with the weather of its topic, and opens the open todos of that topic from both lists', async () => {
    const tree = await openDay(DAY_ROUTES, 'Revue trimestrielle Atlas');
    const { container } = tree;
    expect(container.textContent).not.toContain('Focus de la semaine');
    fireEvent.click(getButton(container, 'Focus'));
    await flushUntil(() => container.textContent.includes('à pousser'));
    expect(container.textContent).not.toContain('Revue trimestrielle Atlas');
    const focusBlock = [...container.querySelectorAll('main section')].find((section) =>
      section.textContent.startsWith('Focus de la semaine'),
    );
    const focusRows = [...(focusBlock?.querySelectorAll('li button') ?? [])];
    expect(focusRows.map((row) => row.textContent)).toStrictEqual([
      'revue atlas, à pousser',
      'Atelier Acme',
    ]);
    expect(focusRows[0]?.querySelector('.sr-only')?.textContent).toBe(', à pousser');
    const first = focusRows[0];
    if (first === undefined) throw new Error('no focus row');
    fireEvent.click(first);
    await flushUntil(
      () =>
        container.querySelector('dialog[open]')?.textContent.includes('Préparer la démo') === true,
    );
    const sheet = container.querySelector('dialog[open]');
    expect(sheet?.textContent).toContain('Chiffres à consolider');
    expect(sheet?.textContent).toContain('Consolider les chiffres');
    expect(sheet?.textContent).toContain('Préparer la démo taff');
    const workCheck = sheet?.querySelector('input[aria-label="Cocher « Préparer la démo »"]');
    if (workCheck === null || workCheck === undefined) throw new Error('no work check');
    fireEvent.click(workCheck);
    await flushUntil(() => calls.some((call) => call.method === 'PATCH'));
    expect(new URL(calls.find((call) => call.method === 'PATCH')?.url ?? '').pathname).toBe(
      '/api/work-todos/w1',
    );
    tree.unmount();
  });

  it('says so in each block when Talos has prepared nothing yet', async () => {
    const tree = await openDay(
      {
        ...DAY_ROUTES,
        '/api/day-plan': { plan: null },
        '/api/week-load': { week: null },
        '/api/focus': { updatedOn: null, items: [] },
      },
      "Talos n'a pas encore préparé ta journée",
    );
    const { container } = tree;
    expect(container.textContent).toContain("Talos n'a pas encore choisi tes todos du jour");
    expect(container.querySelector('main header p')).toBeNull();
    fireEvent.click(getButton(container, 'Focus'));
    await flushUntil(() => container.textContent.includes('Pas de focus cette semaine'));
    fireEvent.click(getButton(container, 'Semaine'));
    await flushUntil(() => container.textContent.includes('Pas encore de semaine calculée'));
    tree.unmount();
  });

  it('says when no counted meeting is left and no picked todo exists', async () => {
    const tree = await openDay(
      {
        ...DAY_ROUTES,
        '/api/day-plan': {
          plan: { ...DAY_PLAN, meetings: DAY_PLAN.meetings.slice(0, 1), todoIds: ['inconnu'] },
        },
      },
      "Plus de réunion qui compte aujourd'hui",
    );
    expect(tree.container.textContent).toContain("Pas de todo choisie pour aujourd'hui");
    expect(tree.container.textContent).not.toContain('todos du jour');
    tree.unmount();
  });

  it('keeps the other blocks when one read fails', async () => {
    const tree = await openDay(
      { ...DAY_ROUTES, '/api/week-load': undefined, '/api/focus': undefined },
      'Revue trimestrielle Atlas',
    );
    const { container } = tree;
    expect(container.textContent).not.toContain('Réessayer');
    fireEvent.click(getButton(container, 'Semaine'));
    await flushUntil(() => container.textContent.includes('Réessayer'));
    fireEvent.click(getButton(container, 'Focus'));
    await flushUntil(() => container.textContent.includes('Focus de la semaine'));
    await flushUntil(() => container.textContent.includes('Réessayer'));
    fireEvent.click(getButton(container, "Aujourd'hui"));
    expect(container.textContent).toContain('Revue trimestrielle Atlas');
    tree.unmount();
  });

  it('shows the retry in the focus block when the topics fail, and the rows once they answer', async () => {
    const routes: Record<string, unknown> = { ...DAY_ROUTES, '/api/topics': undefined };
    const tree = await openDay(routes, 'Revue trimestrielle Atlas');
    const { container } = tree;
    fireEvent.click(getButton(container, 'Focus'));
    await flushUntil(() => container.textContent.includes('Réessayer'));
    const focusBlock = [...container.querySelectorAll('main section')].find((section) =>
      section.textContent.startsWith('Focus de la semaine'),
    );
    expect(focusBlock?.textContent).toContain('Réessayer');
    expect(focusBlock?.textContent).not.toContain('Atelier Acme');
    routes['/api/topics'] = TOPICS;
    const retry = focusBlock?.querySelector('button');
    if (retry === null || retry === undefined) throw new Error('no retry in the focus block');
    fireEvent.click(retry);
    await flushUntil(() => container.textContent.includes('à pousser'));
    expect(container.textContent).toContain('Atelier Acme');
    tree.unmount();
  });

  it('shortens the screen by the height of the offline banner, and only while it shows', async () => {
    const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
    const tree = await openDay(DAY_ROUTES, 'Revue trimestrielle Atlas');
    expect(tree.container.innerHTML).not.toContain('[--offline-banner-height:3.25rem]');
    online.mockReturnValue(false);
    act(() => {
      globalThis.dispatchEvent(new Event('offline'));
    });
    const banner = tree.container.querySelector('[role="status"].h-\\(--offline-banner-height\\)');
    expect(banner?.textContent).toBe('Hors ligne');
    const shell = banner?.closest(String.raw`.\[--offline-banner-height\:3\.25rem\]`);
    expect(shell?.className).toContain('100svh-var(--tab-bar-room)-var(--offline-banner-height');
    expect(shell?.querySelector('main > div')?.className).toContain('h-(--screen-frame-height)');
    vi.restoreAllMocks();
    act(() => {
      globalThis.dispatchEvent(new Event('online'));
    });
    tree.unmount();
  });

  it('opens « Décider » on its « Apprentissages » view at /learnings, the tab lit', async () => {
    window.history.replaceState(null, '', '/learnings');
    restoreFetch = stubFetch(
      answerFrom({
        '/api/session': { signedIn: true, registered: true },
        '/api/proposals': [],
        '/api/drafts': { items: [] },
      }),
    ).restore;
    const tree = mountWithClient(createIsolatedQueryClient(), <App />);
    await flushUntil(() => tree.container.textContent.includes('Apprentissages\n0'));
    const pressed = tree.container.querySelector('[role="group"] button[aria-pressed="true"]');
    expect(pressed?.textContent).toBe('Apprentissages\n0');
    expect(tree.container.querySelector('nav a[aria-current="page"]')?.textContent).toContain(
      'Décider',
    );
    tree.unmount();
  });

  it('puts « Parler à Talos » in the tab bar of every screen, opening Claude Code on the build environment', async () => {
    window.history.replaceState(null, '', '/recurring');
    restoreFetch = stubFetch(answerFrom(TALK_ROUTES)).restore;
    const tree = mountWithClient(createIsolatedQueryClient(), <App />);
    await flushUntil(() => readTalkLink(tree.container)?.hasAttribute('href') === true);
    const link = readTalkLink(tree.container);
    expect(link?.getAttribute('href')).toBe(TALK_ADDRESS);
    expect(link?.getAttribute('target')).toBe('_blank');
    expect(link?.getAttribute('rel')).toBe('noopener');
    tree.unmount();
  });

  it('answers /talk, the address of the home-screen shortcut, with the link to talk to Talos', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    window.history.replaceState(null, '', '/talk');
    restoreFetch = stubFetch(answerFrom(TALK_ROUTES)).restore;
    const tree = mountWithClient(createIsolatedQueryClient(), <App />);
    await flushUntil(() => tree.container.querySelector(`main a[href="${TALK_ADDRESS}"]`) !== null);
    expect(tree.container.querySelector('h1')?.textContent).toBe('Parler à Talos');
    tree.unmount();
    vi.restoreAllMocks();
  });

  it('writes the link for the Claude app, without the environment it would refuse, from the iOS home screen', async () => {
    stubStandaloneDisplay();
    Object.defineProperty(navigator, 'standalone', { value: true, configurable: true });
    restoreFetch = stubFetch(answerFrom(TALK_ROUTES)).restore;
    const tree = mountWithClient(createIsolatedQueryClient(), <App />);
    await flushUntil(() => readTalkLink(tree.container)?.hasAttribute('href') === true);
    const link = readTalkLink(tree.container);
    expect(link?.getAttribute('href')).toBe('claude://code/new?repo=proprietaire%2Fnotes');
    expect(link?.hasAttribute('target')).toBe(false);
    tree.unmount();
    Reflect.deleteProperty(navigator, 'standalone');
  });

  it('offers a retry on /talk when the Claude Code target cannot be read', async () => {
    window.history.replaceState(null, '', '/talk');
    restoreFetch = stubFetch(answerFrom(DAY_ROUTES_WITHOUT_TARGET)).restore;
    const tree = mountWithClient(createIsolatedQueryClient(), <App />);
    await flushUntil(() => tree.container.textContent.includes('Réessayer'));
    expect(tree.container.textContent).toContain('Chargement impossible');
    expect(readTalkLink(tree.container)?.getAttribute('aria-disabled')).toBe('true');
    tree.unmount();
  });

  it('says so when no routine run was ever fired', async () => {
    window.history.replaceState(null, '', '/runs');
    restoreFetch = stubFetch(
      answerFrom({ ...DAY_ROUTES, '/api/routine/runs': { items: [] } }),
    ).restore;
    const tree = mountWithClient(createIsolatedQueryClient(), <App />);
    await flushUntil(() => tree.container.textContent.includes('Aucun lancement pour l’instant'));
    expect(tree.container.querySelector('h1')?.textContent).toBe('Lancements');
    expect(tree.container.querySelectorAll('main li')).toHaveLength(0);
    tree.unmount();
  });

  it('lists the routine runs on a screen of their own', async () => {
    window.history.replaceState(null, '', '/runs');
    restoreFetch = stubFetch(
      answerFrom({
        ...DAY_ROUTES,
        '/api/routine/runs': {
          items: [
            {
              id: '00000000-0000-4000-8000-000000000001',
              firedAt: '2026-10-08T05:00:00Z',
              trigger: 'proposition',
              subject: 'etat/propositions/2026-10-08-devis',
              sessionUrl: 'https://claude.ai/code/session_01Exemple',
            },
          ],
        },
      }),
    ).restore;
    const tree = mountWithClient(createIsolatedQueryClient(), <App />);
    await flushUntil(() => tree.container.textContent.includes('2026-10-08-devis'));
    expect(tree.container.querySelector('h1')?.textContent).toBe('Lancements');
    expect(
      tree.container.querySelector('main a[href="https://claude.ai/code/session_01Exemple"]')
        ?.textContent,
    ).toBe('Ouvrir');
    tree.unmount();
  });

  it('shows the recurring tasks at their address, reached from their tile in the memory tab', async () => {
    stubStandaloneDisplay();
    window.history.replaceState(null, '', '/brain');
    restoreFetch = stubFetch(answerFrom(DAY_ROUTES)).restore;
    const tree = mountWithClient(createIsolatedQueryClient(), <App />);
    await flushUntil(() => tree.container.querySelector('a[href="/recurring"]') !== null);
    const tile = tree.container.querySelector<HTMLAnchorElement>('a[href="/recurring"]');
    if (tile === null) throw new Error('no recurring tile');
    fireEvent.click(tile);
    await flushUntil(() => tree.container.querySelector('summary') !== null);
    expect(window.location.pathname).toBe('/recurring');
    expect(tree.container.querySelector('h1')?.textContent).toBe('Tâches récurrentes');
    expect(tree.container.textContent).toContain('3 tâches · 2 dues');
    expect(
      [...tree.container.querySelectorAll('summary')].map((summary) => summary.textContent),
    ).toStrictEqual([
      'dueBilan du budgethebdomadaire · Dernier lancement jeu. 1 oct. → Prochain lancement mar. 6 oct.',
      'dueTri des photoshebdomadaire · Dernier lancement jeu. 1 oct. → Prochain lancement mer. 7 oct.',
      'à jourVeille météohebdomadaire · Dernier lancement jeu. 1 oct. → Prochain lancement jeu. 15 oct.',
    ]);
    tree.unmount();
  });
});
