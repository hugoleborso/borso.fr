import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '../i18n/i18n.setup';
import { openScreen } from '../lib/navigation.core';
import { replaceWith } from '../lib/navigation.store';
import { RootPage } from './RootPage';

const MEMBER = {
  id: 'm1',
  pseudo: 'Pantoufle',
  goalPoints: null,
  isAdmin: false,
  photoVersion: null,
};
const BEFORE = {
  phase: 'before',
  now: '2026-12-23T10:00:00.000Z',
  startsAt: '2026-12-31T23:00:00.000Z',
  endsAt: '2027-01-31T23:00:00.000Z',
};
const RUNNING = { ...BEFORE, phase: 'running', now: '2027-01-02T10:00:00.000Z' };
const NOBODY = {
  days: [{ dayKey: '2027-01-01', points: 0, successes: [] }],
  ranking: [],
  waiting: [
    { memberId: 'm3', pseudo: 'Tondeuse', photoVersion: null, goalPoints: 350 },
    { memberId: 'm1', pseudo: 'Pantoufle', photoVersion: null, goalPoints: 250 },
  ],
  race: { days: ['2027-01-01'], lines: [] },
  records: [],
};
const SCORED = {
  days: [
    {
      dayKey: '2027-01-01',
      points: 40,
      successes: [
        { memberId: 'm2', pseudo: 'Moustache', taskTitle: 'Aller chez le dentiste', points: 40 },
      ],
    },
    { dayKey: '2027-01-02', points: 0, successes: [] },
  ],
  ranking: [
    {
      rank: 1,
      memberId: 'm2',
      pseudo: 'Moustache',
      photoVersion: null,
      points: 40,
      goalPoints: 80,
    },
  ],
  waiting: [{ memberId: 'm3', pseudo: 'Tondeuse', photoVersion: null, goalPoints: 350 }],
  race: {
    days: ['2027-01-01', '2027-01-02'],
    lines: [{ memberId: 'm2', pseudo: 'Moustache', cumulativePoints: [40, 40] }],
  },
  records: [
    {
      kind: 'biggest-day',
      holder: { id: 'm2', name: 'Moustache' },
      sharedWith: 1,
      value: 40,
      day: '2027-01-01',
    },
  ],
};

const BOARD = {
  id: 'b1',
  author: { memberId: 'm2', pseudo: 'Moustache' },
  published: { name: 'Le point du matin', components: [] },
  waiting: null,
  draft: null,
  isLastVersionRefused: false,
};

function renderVisit(answers: Readonly<Record<string, unknown>>) {
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>((input) => {
      const { pathname } = new URL(
        input instanceof Request ? input.url : String(input),
        'http://site',
      );
      const answer = answers[pathname];
      return Promise.resolve(
        Response.json(answer ?? { error: 'unknown' }, { status: answer === undefined ? 500 : 200 }),
      );
    }),
  );
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <RootPage />
    </QueryClientProvider>,
  );
}

function visitAs(competition: unknown, standings: unknown = NOBODY) {
  renderVisit({
    '/api/me': { member: MEMBER, competition },
    '/api/standings': standings,
    '/api/tasks': { tasks: [{ id: 't1', status: { kind: 'adopted' } }] },
    '/api/boards': { boards: [BOARD], members: [] },
  });
}

beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn());
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  replaceWith(openScreen('standings'));
});

// @FollowsBlueprint test-component-render
describe('RootPage', () => {
  it('offers to try again when the session cannot be read', async () => {
    renderVisit({});
    expect(await screen.findByRole('button', { name: 'Réessayer' })).toBeTruthy();
  });

  it('invites a new member to pick a goal, and lets them leave it for later', async () => {
    renderVisit({
      '/api/me': { member: null, competition: BEFORE },
      '/api/accounts/sign-up': { member: MEMBER },
      '/api/tasks': { tasks: [] },
    });
    await userEvent.type(await screen.findByLabelText('Pseudo'), 'Pantoufle');
    await userEvent.type(screen.getByLabelText('Mot de passe'), 'marteau-42');
    await userEvent.click(screen.getByRole('button', { name: 'Rejoindre le défi' }));

    expect(await screen.findByLabelText('Points')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Plus tard' }));
    expect(await screen.findByRole('button', { name: /Tâches prêtes|Tâche prête/u })).toBeTruthy();
  });

  it('opens the consent, with no bar, on the address an assistant sent', async () => {
    window.history.replaceState(null, '', '/?client_id=c1&sig=s1');
    visitAs(RUNNING);
    expect(await screen.findByRole('heading', { name: 'Autoriser' })).toBeTruthy();
    expect(screen.queryByRole('navigation')).toBeNull();
  });

  it('counts the days before the month', async () => {
    visitAs(BEFORE);
    expect(await screen.findByText('J-9')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: /Tâche prête/u }));
    expect(window.location.search).toBe('?ecran=taches');
  });

  it('opens the boards from the countdown, under the lit ranking, and comes back', async () => {
    visitAs(BEFORE);
    await userEvent.click(await screen.findByRole('button', { name: /^Tableaux ?1$/u }));
    expect(window.location.search).toBe('?ecran=tableaux');
    expect(screen.getByText('Le point du matin')).toBeTruthy();
    expect(screen.getByRole('button', { current: 'page' }).textContent).toBe('Classement');
    await userEvent.click(screen.getByRole('button', { name: 'Retour' }));
    expect(await screen.findByText('J-9')).toBeTruthy();
  });

  it('opens a board from the tab of the ranking', async () => {
    visitAs(RUNNING, SCORED);
    await userEvent.click((await screen.findAllByRole('radio', { name: 'Tableaux' }))[0]!);
    expect(window.location.search).toBe('?ecran=classement&vue=tableaux');
    await userEvent.click(await screen.findByRole('button', { name: /Le point du matin/u }));
    expect(window.location.search).toBe('?ecran=tableaux&tableau=b1');
  });

  it('names the goal of each member before the month', async () => {
    visitAs(BEFORE);
    const goals = (await screen.findByRole('heading', { name: 'Objectifs' })).closest('section')!;
    const rows = within(goals).getAllByRole('listitem');
    expect(rows.map((row) => row.textContent)).toEqual(['TTondeuse350', 'PPantoufle250']);
  });

  it('puts the members still without a success under the ranking, with their goal alone', async () => {
    visitAs(RUNNING, SCORED);
    const waiting = (await screen.findByText('Tondeuse')).closest('li')!;
    expect(waiting.textContent).toBe('Tondeuseobjectif350');
    expect(screen.getAllByText('Moustache')[0]?.closest('li')?.textContent).toBe(
      '1Moustacheobjectif8040',
    );
  });

  it('asks for the first task when nobody has scored, and still names the goals', async () => {
    visitAs(RUNNING);
    expect(await screen.findByText('Tout reste à faire')).toBeTruthy();
    expect(screen.getByText('Tondeuse')).toBeTruthy();
  });

  it('shows each view of the month and keeps it in the address', async () => {
    visitAs(RUNNING, SCORED);
    await userEvent.click((await screen.findAllByRole('radio', { name: 'Course' }))[0]!);
    expect(window.location.search).toContain('vue=course');
    expect(screen.getByRole('slider', { name: /./u })).toBeTruthy();

    await userEvent.click(screen.getAllByRole('radio', { name: 'Records' })[0]!);
    expect(screen.getByText(/Meilleure journée/u)).toBeTruthy();

    await userEvent.click(screen.getAllByRole('radio', { name: 'Jours' })[0]!);
    await userEvent.click(screen.getByRole('button', { name: /^1er janvier|^1 janvier/u }));
    expect(screen.getByText('Aller chez le dentiste')).toBeTruthy();
  });
});
