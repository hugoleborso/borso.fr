import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import '../i18n/i18n.setup';
import { openScreen } from '../lib/navigation.core';
import { replaceWith } from '../lib/navigation.store';
import type { Competition, SignedInMember } from '../lib/queries/account.queries';
import { TasksPage } from './TasksPage';

const NOW = '2027-01-17T11:00:00.000Z';
const MEMBER: SignedInMember = {
  id: 'me',
  pseudo: 'Pantoufle',
  goalPoints: null,
  isAdmin: false,
  photoVersion: null,
};
const ADMIN = { ...MEMBER, isAdmin: true };
const RUNNING: Competition = {
  phase: 'running',
  now: NOW,
  startsAt: '2026-12-31T23:00:00.000Z',
  endsAt: '2027-01-31T23:00:00.000Z',
};
const FACTS = {
  detail: null,
  limit: 'once',
  proposedBy: { memberId: 'm2', pseudo: 'Barbecue' },
  submittedAt: '2027-01-16T17:00:00.000Z',
};
const ADOPTED = {
  ...FACTS,
  id: 'adopted',
  title: 'Trier ses papiers',
  detail: 'Même ceux du garage.',
  status: { kind: 'adopted', points: 25 },
  votes: [
    { adminId: 'a1', adminPseudo: 'Moustache', vote: { kind: 'points', points: 25 } },
    { adminId: 'a2', adminPseudo: 'Perceuse', vote: { kind: 'refusal' } },
  ],
};
const VOTING = {
  ...FACTS,
  id: 'voting',
  title: 'Changer les draps',
  status: { kind: 'voting', closesAt: '2027-01-17T17:00:00.000Z' },
  ownVote: null,
};
const OWN_VOTING = { ...VOTING, proposedBy: { memberId: 'me', pseudo: 'Pantoufle' } };
const DISCARDED = {
  ...FACTS,
  id: 'discarded',
  title: 'Regarder le foot',
  status: { kind: 'discarded', reason: 'refused' },
  votes: [],
};
const TASKS = [VOTING, ADOPTED, DISCARDED];
const OWN_SUCCESS = {
  id: 's1',
  task: { id: 'adopted', title: ADOPTED.title },
  declaredBy: { memberId: 'me', pseudo: 'Pantoufle' },
  declaredAt: NOW,
  isRefused: false,
};

type Answer = readonly [status: number, body: unknown];

interface Visit {
  readonly member?: SignedInMember;
  readonly competition?: Competition;
  readonly answers?: Readonly<Record<string, Answer>>;
}

function visitTasks({ member = MEMBER, competition = RUNNING, answers = {} }: Visit = {}) {
  const answerByRequest = new Map<string, Answer>(
    Object.entries({
      'GET /api/me': [200, { member, competition }],
      'GET /api/tasks': [200, { tasks: TASKS }],
      'GET /api/successes': [200, { successes: [] }],
      ...answers,
    }),
  );
  const send = vi.fn<typeof fetch>((input, init) => {
    const { pathname } = new URL(input instanceof Request ? input.url : String(input), 'http://s');
    const [status, body] = answerByRequest.get(`${init?.method ?? 'GET'} ${pathname}`)!;
    const response =
      body === undefined ? new Response(null, { status }) : Response.json(body, { status });
    return Promise.resolve(response);
  });
  vi.stubGlobal('fetch', send);
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <TasksPage member={member} competition={competition} />
    </QueryClientProvider>,
  );
  return {
    answer: (request: string, answer: Answer) => {
      answerByRequest.set(request, answer);
    },
    listRequests: () =>
      send.mock.calls.map(([input, init]) => {
        const { pathname } = new URL(
          input instanceof Request ? input.url : String(input),
          'http://s',
        );
        return `${init?.method ?? 'GET'} ${pathname}`;
      }),
    readSentBody: (method: string) =>
      send.mock.calls.find(([, init]) => init?.method === method)?.[1]?.body,
  };
}

function openTask(taskId: string): void {
  replaceWith({ ...openScreen('tasks'), view: 'au-vote', taskId });
}

async function proposeTitle(title: string) {
  await userEvent.click((await screen.findAllByRole('button', { name: 'Proposer une tâche' }))[0]!);
  await screen.findByRole('button', { name: /Trier ses papiers/u });
  await userEvent.type(screen.getByLabelText('Titre'), title);
  await userEvent.type(screen.getByLabelText('Détail (facultatif)'), 'Au garage');
  await userEvent.click(screen.getByRole('button', { name: 'Proposer' }));
  return within(screen.getByRole('dialog'));
}

async function comeBackToTheWindow(): Promise<void> {
  await act(async () => {
    document.dispatchEvent(new Event('visibilitychange', { bubbles: true }));
    await Promise.resolve();
  });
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

beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn());
  replaceWith(openScreen('tasks'));
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

// @FollowsBlueprint test-component-render
describe('TasksPage', () => {
  it('shows the points, the time left and why a task was discarded', async () => {
    visitTasks();
    const toDo = await screen.findByRole('button', { name: /Trier ses papiers/u });
    expect(toDo.textContent).toContain('25');
    expect(screen.getByRole('button', { name: /Changer les draps/u }).textContent).toMatch(
      /[56] h$/u,
    );
    expect(screen.getByRole('button', { name: /Regarder le foot/u }).textContent).toContain(
      'Refusée',
    );
  });

  it('checks a task whose limit the member has used up, and offers no second declaration', async () => {
    visitTasks({ answers: { 'GET /api/successes': [200, { successes: [OWN_SUCCESS] }] } });
    await userEvent.click(await screen.findByRole('button', { name: /papiers.*Déjà fait/u }));
    const sheet = within(screen.getByRole('dialog'));
    expect(sheet.getByText('Déjà fait')).toBeTruthy();
    expect(sheet.queryByRole('button', { name: "C'est fait" })).toBeNull();
  });

  it('names each vote once closed, and leads to the declaration', async () => {
    visitTasks();
    await userEvent.click(await screen.findByRole('button', { name: /Trier ses papiers/u }));
    expect(window.location.search).toBe('?ecran=taches&tache=adopted');
    const sheet = within(screen.getByRole('dialog'));
    expect(sheet.getByText('Même ceux du garage.')).toBeTruthy();
    expect(sheet.getByText('Moustache')).toBeTruthy();
    expect(sheet.getByText('Refus')).toBeTruthy();
    await userEvent.click(sheet.getByRole('button', { name: "C'est fait" }));
    expect(window.location.search).toBe('?ecran=cest-fait&tache=adopted');
  });

  it('shows a member nothing about an open vote but the time left', async () => {
    openTask('voting');
    visitTasks();
    const sheet = within(await screen.findByRole('dialog', { name: 'Changer les draps' }));
    expect(sheet.getAllByRole('button').map((button) => button.ariaLabel)).toEqual(['Fermer']);
    expect(sheet.queryByText(/vote$|Votes|Refus/u)).toBeNull();
  });

  it('shows no time on a vote nobody gave points to, then the time left once an admin does', async () => {
    const waiting = { ...VOTING, status: { kind: 'voting', closesAt: null } };
    openTask('voting');
    visitTasks({
      member: ADMIN,
      answers: {
        'GET /api/tasks': [200, { tasks: [waiting] }],
        'PUT /api/tasks/voting/vote': [
          200,
          { task: { ...VOTING, ownVote: { kind: 'points', points: 30 } } },
        ],
      },
    });
    const sheet = within(await screen.findByRole('dialog', { name: 'Changer les draps' }));
    expect(screen.queryByText('Fin du vote dans')).toBeNull();
    expect(screen.queryByText(/\d (h|min)$|Clos/u)).toBeNull();
    await userEvent.type(sheet.getByLabelText('Points'), '30');
    await userEvent.click(sheet.getByRole('button', { name: 'Voter' }));
    expect(await sheet.findByText('Fin du vote dans')).toBeTruthy();
  });

  it('marks the tasks an admin voted on, with their vote, below the ones that wait for it', async () => {
    const valued = {
      ...VOTING,
      id: 'v1',
      title: 'Purger',
      ownVote: { kind: 'points', points: 30 },
    };
    const refused = {
      ...VOTING,
      id: 'v2',
      title: 'Bouder',
      status: { kind: 'voting', closesAt: null },
      ownVote: { kind: 'refusal' },
    };
    visitTasks({
      member: ADMIN,
      answers: { 'GET /api/tasks': [200, { tasks: [valued, refused, VOTING] }] },
    });
    const column = within(await screen.findByRole('region', { name: 'Au vote' }));
    const rows = (await column.findAllByRole('button')).map(({ textContent }) => textContent);
    expect(rows).toEqual([
      expect.stringMatching(/^Changer les draps.*[56] h$/u),
      expect.stringMatching(/^PurgerUne fois · .*[56] hTon vote 30$/u),
      expect.stringMatching(/^BouderUne foisTon vote Refus$/u),
    ]);
  });

  it('takes the vote of an admin from the alert, then lets them change it', async () => {
    openTask('voting');
    const { readSentBody } = visitTasks({
      member: ADMIN,
      answers: {
        'PUT /api/tasks/voting/vote': [
          200,
          { task: { ...VOTING, ownVote: { kind: 'points', points: 30 } } },
        ],
      },
    });
    const points = await screen.findByLabelText('Points');
    await userEvent.type(points, '101');
    await userEvent.click(screen.getByRole('button', { name: 'Voter' }));
    expect(points.getAttribute('aria-invalid')).toBe('true');
    expect(readSentBody('PUT')).toBeUndefined();

    await userEvent.clear(points);
    await userEvent.type(points, '30');
    await userEvent.click(screen.getByRole('button', { name: 'Voter' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Changer mon vote' }));
    expect(readSentBody('PUT')).toBe('{"kind":"points","points":30}');
    expect(screen.getByLabelText<HTMLInputElement>('Points').value).toBe('30');
  });

  it('reveals the votes at once when the refusal closes the vote', async () => {
    openTask('voting');
    const refused = {
      ...DISCARDED,
      id: 'voting',
      votes: [{ adminId: 'a1', adminPseudo: 'Moustache', vote: { kind: 'refusal' } }],
    };
    const { readSentBody } = visitTasks({
      member: ADMIN,
      answers: { 'PUT /api/tasks/voting/vote': [200, { task: refused }] },
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Refuser' }));
    expect(await screen.findByText('Moustache')).toBeTruthy();
    expect(readSentBody('PUT')).toBe('{"kind":"refusal"}');
  });

  it.each([
    [409, 'vote-closed', 'Le vote est clos.'],
    [409, 'competition-over', 'Le mois est terminé.'],
    [403, 'admin-required', 'Seuls les admins peuvent faire ça.'],
    [404, 'task-not-found', "Cette tâche n'existe pas."],
  ])('says why a vote is refused with %i %s', async (status, error, sentence) => {
    openTask('voting');
    visitTasks({
      member: ADMIN,
      answers: { 'PUT /api/tasks/voting/vote': [status, { error }] },
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Refuser' }));
    expect((await screen.findByRole('alert')).textContent).toBe(sentence);
  });

  it('changes the limit of a task for an admin', async () => {
    openTask('adopted');
    const { readSentBody } = visitTasks({
      member: ADMIN,
      answers: {
        'PATCH /api/tasks/adopted/limit': [200, { task: { ...ADOPTED, limit: 'weekly' } }],
      },
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Changer la limite' }));
    await userEvent.click(screen.getByRole('radio', { name: 'Chaque semaine' }));
    expect(readSentBody('PATCH')).toBe(`{"limit":"weekly","seen":{"limit":"${ADOPTED.limit}"}}`);
    await vi.waitFor(() => {
      expect(within(screen.getByRole('dialog')).getAllByText('Chaque semaine')).toHaveLength(2);
    });
  });

  it('takes the next pick once the first one is saved, over the limit it stored', async () => {
    openTask('adopted');
    visitTasks({ member: ADMIN });
    await userEvent.click(await screen.findByRole('button', { name: 'Changer la limite' }));
    const sent: unknown[] = [];
    const pendingAnswers: (() => void)[] = [];
    const answerReads = fetch;
    vi.stubGlobal('fetch', async (...[input, init]: Parameters<typeof fetch>) => {
      if (init?.method !== 'PATCH') return await answerReads(input, init);
      const change = JSON.parse(await new Response(init.body).text());
      sent.push(change);
      await new Promise<void>((resolve) => pendingAnswers.push(resolve));
      return Response.json({ task: { ...ADOPTED, limit: change.limit } });
    });
    await userEvent.click(screen.getByRole('radio', { name: 'Chaque semaine' }));
    const daily = screen.getByRole<HTMLInputElement>('radio', { name: 'Chaque jour' });
    await userEvent.click(daily);
    expect(daily.disabled).toBe(true);
    expect(sent).toEqual([{ limit: 'weekly', seen: { limit: ADOPTED.limit } }]);
    pendingAnswers[0]?.();
    await vi.waitFor(() => {
      expect(daily.disabled).toBe(false);
    });
    await userEvent.click(daily);
    expect(sent[1]).toEqual({ limit: 'daily', seen: { limit: 'weekly' } });
  });

  it('takes no second pick during a save, even once the choice is closed and opened again', async () => {
    openTask('adopted');
    visitTasks({ member: ADMIN });
    await userEvent.click(await screen.findByRole('button', { name: 'Changer la limite' }));
    const sent: unknown[] = [];
    const pendingAnswers: (() => void)[] = [];
    const answerReads = fetch;
    vi.stubGlobal('fetch', async (...[input, init]: Parameters<typeof fetch>) => {
      if (init?.method !== 'PATCH') return await answerReads(input, init);
      const change = JSON.parse(await new Response(init.body).text());
      sent.push(change);
      await new Promise<void>((resolve) => pendingAnswers.push(resolve));
      return Response.json({ task: { ...ADOPTED, limit: change.limit } });
    });
    await userEvent.click(screen.getByRole('radio', { name: 'Chaque semaine' }));
    await userEvent.click(screen.getByRole('button', { name: 'Changer la limite' }));
    await userEvent.click(screen.getByRole('button', { name: 'Changer la limite' }));
    const daily = screen.getByRole<HTMLInputElement>('radio', { name: 'Chaque jour' });
    await userEvent.click(daily);
    expect(daily.disabled).toBe(true);
    expect(sent).toEqual([{ limit: 'weekly', seen: { limit: ADOPTED.limit } }]);
    pendingAnswers[0]?.();
    await vi.waitFor(() => {
      expect(daily.disabled).toBe(false);
    });
    await userEvent.click(daily);
    expect(sent[1]).toEqual({ limit: 'daily', seen: { limit: 'weekly' } });
  });

  it('keeps the limit just saved when a read sent before it answers late, and reads again', async () => {
    openTask('adopted');
    const { answer } = visitTasks({
      member: ADMIN,
      answers: {
        'PATCH /api/tasks/adopted/limit': [200, { task: { ...ADOPTED, limit: 'weekly' } }],
      },
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Changer la limite' }));
    const sent: unknown[] = [];
    const lateReads: (() => void)[] = [];
    const answerAtOnce = fetch;
    vi.stubGlobal('fetch', async (...[input, init]: Parameters<typeof fetch>) => {
      if ((init?.method ?? 'GET') === 'GET') {
        const answered = await answerAtOnce(input, init);
        await new Promise<void>((resolve) => lateReads.push(resolve));
        return answered;
      }
      sent.push(JSON.parse(await new Response(init?.body).text()));
      return await answerAtOnce(input, init);
    });
    window.dispatchEvent(new Event('visibilitychange'));
    await vi.waitFor(() => {
      expect(lateReads.length).toBeGreaterThan(0);
    });
    answer('GET /api/tasks', [
      200,
      {
        tasks: [
          { ...ADOPTED, limit: 'weekly' },
          { ...VOTING, title: 'Réparer le vélo' },
        ],
      },
    ]);
    await userEvent.click(screen.getByRole('radio', { name: 'Chaque semaine' }));
    await vi.waitFor(() => {
      expect(within(screen.getByRole('dialog')).getAllByText('Chaque semaine')).toHaveLength(2);
    });
    for (const answerRead of lateReads) answerRead();
    expect(await screen.findByText('Réparer le vélo')).toBeTruthy();
    await userEvent.click(screen.getByRole('radio', { name: 'Chaque jour' }));
    expect(sent[1]).toEqual({ limit: 'daily', seen: { limit: 'weekly' } });
  });

  it('forgets a refused pick ten seconds after the choice is closed', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    openTask('adopted');
    visitTasks({
      member: ADMIN,
      answers: { 'PATCH /api/tasks/adopted/limit': [409, { error: 'task-limit-changed' }] },
    });
    const change = await screen.findByRole('button', { name: 'Changer la limite' });
    fireEvent.click(change);
    fireEvent.click(screen.getByRole('radio', { name: 'Chaque semaine' }));
    expect(await screen.findByRole('alert')).toBeTruthy();
    fireEvent.click(change);
    await vi.advanceTimersByTimeAsync(10_000);
    vi.useRealTimers();
    await userEvent.click(change);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('takes the next pick over the stored limit when the first one failed', async () => {
    openTask('adopted');
    visitTasks({ member: ADMIN, answers: { 'PATCH /api/tasks/adopted/limit': [500, {}] } });
    await userEvent.click(await screen.findByRole('button', { name: 'Changer la limite' }));
    await userEvent.click(screen.getByRole('radio', { name: 'Chaque semaine' }));
    expect(await screen.findByRole('alert')).toBeTruthy();
    await userEvent.click(screen.getByRole('radio', { name: 'Chaque jour' }));
    const bodies = vi
      .mocked(fetch)
      .mock.calls.flatMap(([, init]) => (init?.method === 'PATCH' ? [init.body] : []));
    expect(bodies[1]).toBe(`{"limit":"daily","seen":{"limit":"${ADOPTED.limit}"}}`);
  });

  it('names the limit refused and shows the one another admin picked', async () => {
    openTask('adopted');
    const { answer } = visitTasks({
      member: ADMIN,
      answers: { 'PATCH /api/tasks/adopted/limit': [409, { error: 'task-limit-changed' }] },
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Changer la limite' }));
    answer('GET /api/tasks', [200, { tasks: [{ ...ADOPTED, limit: 'daily' }] }]);
    await userEvent.click(screen.getByRole('radio', { name: 'Chaque semaine' }));
    expect((await screen.findByRole('alert')).textContent).toBe(
      '« Chaque semaine »\u00a0: trop tard, limite changée.',
    );
    expect(screen.getByRole<HTMLInputElement>('radio', { name: 'Chaque jour' }).checked).toBe(true);
  });

  it('deletes the own task of a member after a question, then closes its detail', async () => {
    openTask('voting');
    const { listRequests } = visitTasks({
      answers: {
        'GET /api/tasks': [200, { tasks: [OWN_VOTING, ADOPTED] }],
        'DELETE /api/tasks/voting': [204, undefined],
      },
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Supprimer cette tâche' }));
    const question = within(screen.getByRole('dialog', { name: 'Supprimer cette tâche ?' }));
    await userEvent.click(question.getByRole('button', { name: 'Fermer' }));
    expect(listRequests()).not.toContain('DELETE /api/tasks/voting');

    await userEvent.click(screen.getByRole('button', { name: 'Supprimer cette tâche' }));
    await userEvent.click(screen.getByRole('button', { name: 'Supprimer' }));
    await vi.waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });
    expect(listRequests()).toContain('DELETE /api/tasks/voting');
    expect(screen.queryByText('Changer les draps')).toBeNull();
    expect(screen.getByText('Trier ses papiers')).toBeTruthy();
    expect(window.location.search).toBe('?ecran=taches&vue=au-vote');
  });

  it('keeps the question open and says why a deletion is refused', async () => {
    openTask('voting');
    visitTasks({
      answers: {
        'GET /api/tasks': [200, { tasks: [OWN_VOTING] }],
        'DELETE /api/tasks/voting': [409, { error: 'vote-closed' }],
      },
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Supprimer cette tâche' }));
    await userEvent.click(screen.getByRole('button', { name: 'Supprimer' }));
    const question = within(screen.getByRole('dialog', { name: 'Supprimer cette tâche ?' }));
    expect((await question.findByRole('alert')).textContent).toBe('Le vote est clos.');
  });

  it('closes the detail of a task already deleted from another device, as after a deletion', async () => {
    openTask('voting');
    visitTasks({
      answers: {
        'GET /api/tasks': [200, { tasks: [OWN_VOTING] }],
        'DELETE /api/tasks/voting': [404, { error: 'task-not-found' }],
      },
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Supprimer cette tâche' }));
    await userEvent.click(screen.getByRole('button', { name: 'Supprimer' }));
    await vi.waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });
    expect(window.location.search).toBe('?ecran=taches&vue=au-vote');
  });

  it('leaves the address of a task the list no longer holds once it is read again', async () => {
    replaceWith({ ...openScreen('tasks'), view: 'au-vote' });
    const { answer } = visitTasks({
      answers: { 'GET /api/tasks': [200, { tasks: [OWN_VOTING] }] },
    });
    const entryCount = window.history.length;
    await userEvent.click(await screen.findByRole('button', { name: /Changer les draps/u }));
    expect(window.location.search).toContain('tache=voting');
    answer('GET /api/tasks', [200, { tasks: [] }]);
    await comeBackToTheWindow();
    await vi.waitFor(() => {
      expect(window.location.search).toBe('?ecran=taches&vue=au-vote');
    });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(window.history.length).toBe(entryCount + 1);
  });

  it('proposes a task, then shows it among the open votes', async () => {
    const proposed = { ...VOTING, id: 'new', title: 'Appeler la mutuelle' };
    const { readSentBody } = visitTasks({
      answers: { 'POST /api/tasks': [201, { task: proposed }] },
    });
    await userEvent.click(screen.getAllByRole('button', { name: 'Proposer une tâche' })[0]!);
    await userEvent.click(screen.getByRole('button', { name: 'Proposer' }));
    expect(screen.getByText('Il manque un titre')).toBeTruthy();

    await userEvent.type(screen.getByLabelText('Titre'), 'Appeler la mutuelle');
    await userEvent.click(screen.getByRole('button', { name: 'Proposer' }));
    expect(await screen.findByRole('button', { name: /Appeler la mutuelle/u })).toBeTruthy();
    expect(readSentBody('POST')).toBe('{"title":"Appeler la mutuelle","detail":"","limit":"once"}');
    expect(window.location.search).toBe('?ecran=taches&vue=au-vote');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('shows the task a proposal looks like, and sends nothing when the member gives up', async () => {
    const { readSentBody } = visitTasks();
    const sheet = await proposeTitle('Tri des papiers');
    expect(sheet.getByRole('status').textContent).toBe('Elle existe peut-être déjà');
    expect(sheet.getByRole('button', { name: /Trier ses papiers.*25/u })).toBeTruthy();
    expect(sheet.queryByRole('button', { name: /draps|foot/u })).toBeNull();
    await userEvent.click(sheet.getByRole('button', { name: 'Ne pas proposer' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(readSentBody('POST')).toBeUndefined();
  });

  it('opens the task a proposal looks like', async () => {
    const { readSentBody } = visitTasks();
    const sheet = await proposeTitle('Tri des papiers');
    await userEvent.click(sheet.getByRole('button', { name: /Trier ses papiers/u }));
    expect(screen.getByRole('dialog', { name: 'Trier ses papiers' })).toBeTruthy();
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    expect(readSentBody('POST')).toBeUndefined();
  });

  it('drops from the question a task deleted meanwhile, then gives back what was typed', async () => {
    const twin = { ...VOTING, id: 'twin', title: 'Changer ses draps' };
    const { answer } = visitTasks({
      answers: { 'GET /api/tasks': [200, { tasks: [...TASKS, twin] }] },
    });
    const sheet = await proposeTitle('Changer des draps');
    expect(sheet.getByRole('button', { name: /Changer les draps/u })).toBeTruthy();

    answer('GET /api/tasks', [200, { tasks: [ADOPTED, twin] }]);
    await comeBackToTheWindow();
    await vi.waitFor(() => {
      expect(sheet.queryByRole('button', { name: /Changer les draps/u })).toBeNull();
    });
    expect(sheet.getByRole('button', { name: /Changer ses draps/u })).toBeTruthy();

    answer('GET /api/tasks', [200, { tasks: [ADOPTED] }]);
    await comeBackToTheWindow();
    expect((await sheet.findByLabelText<HTMLInputElement>('Titre')).value).toBe(
      'Changer des draps',
    );
    expect(sheet.getByLabelText<HTMLInputElement>('Détail (facultatif)').value).toBe('Au garage');
  });

  it('sends the proposal as typed when the member insists', async () => {
    const proposed = { ...VOTING, id: 'new', title: 'Tri des papiers' };
    const { readSentBody } = visitTasks({
      answers: { 'POST /api/tasks': [201, { task: proposed }] },
    });
    const sheet = await proposeTitle('Tri des papiers');
    await userEvent.click(sheet.getByRole('button', { name: 'Proposer quand même' }));
    expect(await screen.findByRole('button', { name: /Tri des papiers/u })).toBeTruthy();
    expect(readSentBody('POST')).toBe(
      '{"title":"Tri des papiers","detail":"Au garage","limit":"once"}',
    );
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('leaves the failure of an earlier proposal out of the question', async () => {
    visitTasks({ answers: { 'POST /api/tasks': [500, {}] } });
    const sheet = await proposeTitle('Appeler la mutuelle');
    expect(await sheet.findByRole('alert')).toBeTruthy();
    await userEvent.clear(sheet.getByLabelText('Titre'));
    await userEvent.type(sheet.getByLabelText('Titre'), 'Tri des papiers');
    await userEvent.click(sheet.getByRole('button', { name: 'Proposer' }));
    expect(sheet.getByRole('status').textContent).toBe('Elle existe peut-être déjà');
    expect(sheet.queryByRole('alert')).toBeNull();
  });

  it('keeps the sheet being typed in when the answer of a closed one arrives', async () => {
    visitTasks();
    const sheet = await proposeTitle('Tri des papiers');
    vi.mocked(fetch).mockImplementationOnce(async () => {
      await vi.waitFor(() => {
        expect(screen.getByLabelText<HTMLInputElement>('Titre').value).toBe('Vider le grenier');
      });
      const task = { ...VOTING, id: 'new', title: 'Tri des papiers' };
      return Response.json({ task }, { status: 201 });
    });
    await userEvent.click(sheet.getByRole('button', { name: 'Proposer quand même' }));
    expect(sheet.getByRole<HTMLButtonElement>('button', { name: 'Ne pas proposer' }).disabled).toBe(
      true,
    );
    await userEvent.click(sheet.getByRole('button', { name: 'Fermer' }));
    await userEvent.click(screen.getAllByRole('button', { name: 'Proposer une tâche' })[0]!);
    await userEvent.type(screen.getByLabelText('Titre'), 'Vider le grenier');
    expect(await screen.findByText('Tri des papiers')).toBeTruthy();
    expect(screen.getByLabelText<HTMLInputElement>('Titre').value).toBe('Vider le grenier');
  });

  it('says in the sheet that the insisted proposal did not go through', async () => {
    visitTasks({ answers: { 'POST /api/tasks': [500, {}] } });
    const sheet = await proposeTitle('Tri des papiers');
    await userEvent.click(sheet.getByRole('button', { name: 'Proposer quand même' }));
    expect(await sheet.findByRole('alert')).toBeTruthy();
    expect(sheet.getByRole('button', { name: 'Proposer quand même' })).toBeTruthy();
  });

  it('keeps the form filled when the proposal does not go through', async () => {
    visitTasks({ answers: { 'POST /api/tasks': [500, {}] } });
    await userEvent.click(screen.getAllByRole('button', { name: 'Proposer une tâche' })[0]!);
    await userEvent.type(screen.getByLabelText('Titre'), 'Appeler la mutuelle');
    await userEvent.click(screen.getByRole('button', { name: 'Proposer' }));
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.getByLabelText<HTMLInputElement>('Titre').value).toBe('Appeler la mutuelle');
  });

  it('leaves nothing to press but the rows once the month is over', async () => {
    openTask('adopted');
    visitTasks({ member: ADMIN, competition: { ...RUNNING, phase: 'over' } });
    const sheet = within(await screen.findByRole('dialog'));
    expect(sheet.getAllByRole('button').map((button) => button.ariaLabel)).toEqual(['Fermer']);
    expect(screen.queryByRole('button', { name: 'Proposer une tâche' })).toBeNull();
  });

  it('offers to try again when the tasks cannot be read', async () => {
    visitTasks({ answers: { 'GET /api/tasks': [500, {}] } });
    expect(await screen.findByRole('button', { name: 'Réessayer' })).toBeTruthy();
  });
});
