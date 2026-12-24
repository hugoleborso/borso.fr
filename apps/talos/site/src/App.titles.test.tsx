// @vitest-environment jsdom
import { fireEvent } from '@testing-library/react';
import { act } from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import './i18n/i18n.setup';
import { App } from './App';
import { closeActionSheet } from './lib/action-sheet.hook';
import { addDaysToIsoDay, toIsoDay } from './lib/calendar-day.utils';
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
import { dismissToast } from './lib/toast.hook';

const PERSON = 'second-brain/personnes/berenice';
const NAME = 'Bérénice de Castelnau';
const NAME_REBUILT_FROM_PATH = 'Berenice';
const pageTitles = { [PERSON]: NAME };
const TODAY = toIsoDay(new Date());
const LONG_PRESS_MS = 450;

function link(words: string): string {
  return `${words} [[${PERSON}]]`;
}

function named(words: string): string {
  return `${words} ${NAME}`;
}

const PROPOSAL = {
  slug: 'relance',
  category: 'action',
  status: 'proposee',
  title: link('Relancer *vite*'),
  priority: 'haute',
  createdOn: TODAY,
  why: link('Sans réponse de'),
  draft: link('Écrire à'),
  options: [link('Appeler'), 'Attendre'],
  decisions: [],
  pageTitles,
};

const TOPIC = {
  page: 'second-brain/projets/devis',
  title: link('Devis pour'),
  weather: 'rain',
  reason: link('Attend'),
  commitmentPaths: ['engagements/attendu'],
};

const TODO = {
  id: 'a1b2c3d4e5',
  text: link('Rappeler'),
  done: false,
  topic: TOPIC.page,
  ready: { link: 'https://example.com', recap: link('Prêt pour') },
  pageTitles,
};

const ROUTES: Readonly<Record<string, unknown>> = {
  '/api/session': { signedIn: true, registered: true },
  '/api/today': {
    commitmentCounts: { owed: 1, awaited: 1 },
    lastRuns: null,
    pendingProposalCount: 1,
    pendingLearningCount: 1,
    readyDraftCount: 1,
  },
  '/api/proposals': [
    PROPOSAL,
    { ...PROPOSAL, slug: 'simple', title: link('Prévenir'), options: [] },
    {
      ...PROPOSAL,
      slug: 'decidee',
      title: link('Inviter'),
      status: 'refusee',
      decisions: [link('refusée pour')],
    },
    {
      ...PROPOSAL,
      slug: 'appris',
      category: 'apprentissage',
      title: link('Retenir'),
      options: [],
      learning: { destination: 'doctrine', branch: '', commit: '', diff: '' },
    },
  ],
  '/api/proposals/simple/decision': {
    ...PROPOSAL,
    slug: 'simple',
    title: link('Prévenir'),
    status: 'acceptee',
  },
  '/api/drafts': {
    items: [
      {
        slug: 'cafe',
        channel: 'gmail',
        recipients: [{ name: NAME, page: PERSON }],
        subject: link('Café avec'),
        status: 'pret',
        createdOn: TODAY,
        body: link('Bonjour'),
        pageTitles,
      },
    ],
  },
  '/api/todos': { items: [TODO] },
  '/api/work-todos': { items: [] },
  '/api/commitments': {
    items: [
      { path: 'engagements/du', title: link('Payer *provisoire*'), direction: 'owed', pageTitles },
      {
        path: 'engagements/attendu',
        title: link('Retour de'),
        action: link('Signer *provisoire*'),
        direction: 'awaited',
        counterpart: PERSON,
        pageTitles,
      },
    ],
  },
  '/api/topics': { generatedAt: TODAY, topics: [TOPIC], pageTitles },
  '/api/focus': {
    updatedOn: TODAY,
    items: [{ title: link('Boucler'), why: link('Compte pour') }],
    pageTitles,
  },
  '/api/focus/candidates': {
    generatedAt: TODAY,
    candidates: [{ title: link('Préparer'), why: link('Attendu par'), horizon: null, topic: null }],
    pageTitles,
  },
  '/api/day-plan': {
    plan: {
      generatedAt: TODAY,
      date: TODAY,
      place: null,
      meetings: [
        {
          startsAt: `${addDaysToIsoDay(TODAY, 1)}T10:00:00+01:00`,
          title: link('Point avec'),
          prepPage: null,
          matters: true,
        },
      ],
      todoIds: [TODO.id],
    },
    pageTitles,
  },
  '/api/week-load': {
    week: {
      generatedAt: TODAY,
      from: TODAY,
      to: TODAY,
      score: 3,
      verdict: 'normal',
      advice: link('Souffler avec'),
      deadlineCount: null,
      days: [
        {
          date: TODAY,
          meetingHours: 1,
          hoursToConfirm: 0,
          evening: link('Dîner chez'),
          eveningKind: null,
          load: null,
          sport: link('Course avec'),
        },
      ],
    },
    pageTitles,
  },
  '/api/recurring-tasks': {
    generatedAt: TODAY,
    tasks: [
      {
        id: 'tri',
        title: link('Trier avec'),
        cadence: 'mensuel',
        routine: 'nuit',
        what: link('Relire'),
        lastRunOn: null,
        nextRunOn: TODAY,
        isDue: true,
      },
    ],
    pageTitles,
  },
  '/api/birthdays': {
    generatedAt: TODAY,
    birthdays: [{ page: 'p/a', title: link('Fils de'), date: TODAY, daysUntil: 0, age: null }],
    pageTitles,
  },
  '/api/freshness': {
    generatedAt: TODAY,
    lateCount: 1,
    pages: [
      {
        slug: 'r/point',
        title: link('Revue avec'),
        kind: 'reunion',
        closeness: null,
        summarizedOn: TODAY,
        factCount: 1,
        containedFactCount: 0,
        lateness: 3,
      },
    ],
    pageTitles,
  },
  '/api/history': {
    briefs: [],
    reviews: [{ week: '2026-S40', title: link('Semaine de') }],
    pageTitles,
  },
  '/api/history/briefs/2026-10-05': { date: '2026-10-05', markdown: link('Voir'), pageTitles },
  '/api/history/reviews/2026-S40': {
    week: '2026-S40',
    title: link('Semaine de'),
    markdown: `# Semaine\n\n${link('Vu')}`,
    pageTitles,
  },
  '/api/search': [
    { path: 'r/point', title: link('Point avec'), excerpt: link('Le budget de'), pageTitles },
  ],
};

function readDrawnTexts(tree: MountedTree): string {
  const labels = [...tree.container.querySelectorAll('[aria-label]')].map((element) =>
    element.getAttribute('aria-label'),
  );
  return [tree.container.textContent, ...labels].join('\n');
}

function getElement(tree: MountedTree, selector: string, text: string): HTMLElement {
  const found = [...tree.container.querySelectorAll<HTMLElement>(selector)].find((element) =>
    (element.getAttribute('aria-label') ?? element.textContent).includes(text),
  );
  if (found === undefined) throw new Error(`no ${selector} says ${text}`);
  return found;
}

function longPress(element: HTMLElement): void {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  fireEvent.pointerDown(element, { button: 0, clientX: 5, clientY: 5 });
  act(() => {
    vi.advanceTimersByTime(LONG_PRESS_MS);
  });
  vi.useRealTimers();
  fireEvent.pointerUp(element);
  fireEvent.click(element);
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

describe('a text that links a page, on every screen that draws it', () => {
  let fetchStub: FetchStub | null = null;
  let tree: MountedTree | null = null;

  async function openApp(address: string, shownText: string): Promise<MountedTree> {
    window.history.replaceState(null, '', address);
    fetchStub = stubFetch((request) => {
      const body = ROUTES[decodeURI(new URL(request.url).pathname)];
      return Promise.resolve(
        body === undefined ? jsonResponse({ error: 'non' }, 500) : jsonResponse(body),
      );
    });
    const opened = mountWithClient(createIsolatedQueryClient(), <App />);
    tree = opened;
    await flushUntil(() => readDrawnTexts(opened).includes(shownText));
    await flushTasks();
    return opened;
  }

  beforeEach(() => {
    vi.stubGlobal('matchMedia', () => ({
      matches: true,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }));
  });

  afterEach(() => {
    act(() => {
      closeActionSheet();
      dismissToast();
    });
    tree?.unmount();
    fetchStub?.restore();
    vi.unstubAllGlobals();
    window.history.replaceState(null, '', '/');
  });

  it.each([
    ['the pending proposals', '/proposals', [], ['Relancer vite', 'Sans réponse de']],
    ['a proposal', '/proposals/relance', [], ['Relancer vite', 'Sans réponse de']],
    ['the draft of a proposal', '/proposals/relance', ['Brouillon'], ['Écrire à']],
    ['the choices of a proposal', '/proposals/relance', ['Choix'], ['Appeler']],
    ['a decided proposal', '/proposals/decidee', [], ['Inviter', 'refusée pour']],
    ['the learnings', '/learnings', [], ['Retenir', 'Sans réponse de']],
    ['a learning', '/learnings', ['Retenir'], ['Retenir', 'Sans réponse de']],
    ['the drafts', '/drafts', [], ['Café avec', 'Bonjour']],
    ['a draft', '/drafts/cafe', [], ['Café avec', 'Bonjour']],
    ['the todos', '/todos', [], ['Rappeler', 'Prêt pour', 'Devis pour']],
    [
      'the todos by topic',
      '/todos',
      ['Par sujet'],
      ['Rappeler', 'Devis pour', 'Attend', 'Signer provisoire'],
    ],
    ['a todo', '/todos/a1b2c3d4e5', [], ['Rappeler']],
    ['the commitments', '/commitments', [], ['Payer provisoire', 'Signer provisoire']],
    ['the day', '/', [], ['Point avec', 'Rappeler']],
    ['the week', '/', ['Semaine'], ['Souffler avec', 'Dîner chez', 'Course avec']],
    ['a day of the week', '/', ['Semaine', 'Dîner chez'], ['Dîner chez', 'Course avec']],
    ['the focus', '/', ['Focus'], ['Boucler']],
    ['an item of the focus', '/', ['Focus', 'Boucler'], ['Boucler', 'Compte pour']],
    ['the choice of the focus', '/focus', [], ['Boucler', 'Compte pour', 'Préparer']],
    ['the recurring tasks', '/recurring', [], ['Trier avec', 'Relire']],
    ['the birthdays', '/relations', [], ['Fils de']],
    ['the late pages', '/brain', ['En retard'], ['Revue avec']],
    ['the history', '/history?view=reviews', [], ['Semaine de']],
    ['a past brief', '/history/briefs/2026-10-05', [], ['Voir']],
    ['a past review', '/history/reviews/2026-S40', [], ['Semaine de', 'Vu']],
  ])('names the page by its title in %s', async (_screen, address, taps, words) => {
    const shown = await openApp(address, taps[0] ?? named(words[0] ?? ''));
    for (const label of taps) {
      await flushUntil(() => readDrawnTexts(shown).includes(label));
      fireEvent.click(getElement(shown, 'button', label));
    }
    await flushUntil(() =>
      words.every((written) => readDrawnTexts(shown).includes(named(written))),
    );
    const drawn = readDrawnTexts(shown);
    expect(words.filter((written) => !drawn.includes(named(written)))).toStrictEqual([]);
    expect(drawn).not.toContain('[[');
    expect(drawn).not.toContain(NAME_REBUILT_FROM_PATH);
  });

  it('names the page by its title in the results of a search', async () => {
    const shown = await openApp('/brain', 'En retard');
    const field = shown.container.querySelector('input[type="search"]');
    if (field === null) throw new Error('no search');
    fireEvent.change(field, { target: { value: 'budget' } });
    await flushUntil(() => readDrawnTexts(shown).includes(named('Point avec')));
    expect(readDrawnTexts(shown)).toContain(named('Le budget de'));
    expect(readDrawnTexts(shown)).not.toContain('[[');
  });

  it.each([
    ['a proposal', '/proposals', 'li button', 'Relancer vite'],
    ['a learning', '/learnings', 'li button', 'Retenir'],
    ['a draft', '/drafts', 'a', 'Café avec'],
    ['a todo', '/todos', 'li button', 'Rappeler'],
    ['a commitment', '/commitments', 'a', 'Payer provisoire'],
  ])('names it in the sheet a long press opens on %s', async (_item, address, target, words) => {
    const shown = await openApp(address, named(words));
    longPress(getElement(shown, target, words));
    expect(shown.container.querySelector('dialog')?.getAttribute('aria-label')).toBe(named(words));
  });

  it('names it in the toast of a decision', async () => {
    const shown = await openApp('/proposals', named('Prévenir'));
    longPress(getElement(shown, 'li button', 'Prévenir'));
    fireEvent.click(getElement(shown, 'dialog button', 'Accepter'));
    await flushUntil(() => readDrawnTexts(shown).includes('Annuler'));
    expect(shown.container.querySelector('[role="status"]')?.textContent).toContain(
      named('Prévenir'),
    );
  });

  it('copies the message of a draft as it is shown', async () => {
    const writeText = vi.fn(() => Promise.resolve());
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    const shown = await openApp('/drafts/cafe', named('Bonjour'));
    fireEvent.click(getElement(shown, 'button', 'Copier'));
    expect(writeText).toHaveBeenCalledWith(named('Bonjour'));
  });

  it.each(['/todos', '/todos/a1b2c3d4e5'])(
    'keeps the link in the field that edits a todo opened from %s',
    async (address) => {
      const shown = await openApp(address, named('Rappeler'));
      if (address === '/todos') longPress(getElement(shown, 'li button', 'Rappeler'));
      fireEvent.click(getElement(shown, 'button', 'Modifier'));
      const field = shown.container.querySelector<HTMLInputElement>('li form input');
      expect(field?.value).toBe(link('Rappeler'));
    },
  );

  it('saves a focus with the title it is stored under', async () => {
    const shown = await openApp('/focus', named('Boucler'));
    fireEvent.click(getElement(shown, 'button', 'Valider le focus'));
    await flushUntil(() => fetchStub?.calls.some((call) => call.method === 'PUT') === true);
    const write = fetchStub?.calls.find((call) => call.method === 'PUT');
    expect(await write?.clone().json()).toStrictEqual({
      items: [{ title: link('Boucler'), why: link('Compte pour') }],
    });
  });
});
