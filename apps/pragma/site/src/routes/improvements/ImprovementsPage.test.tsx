// @vitest-environment jsdom
import { FailureNotice } from '../../components/organisms/FailureNotice';
import { QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, onTestFinished } from 'vitest';
import '../../i18n/i18n.setup';
import {
  createIsolatedQueryClient,
  type FetchStub,
  jsonResponse,
  stubFetch,
} from '../../lib/queries/queries.test-utils';
import { outbox } from '../../lib/api.client';
import { forgetSessionMember, rememberSessionMember } from '../../lib/session-marker.adapter';
import { stubLayout } from '../../components/molecules/layout.test-utils';
import { ImprovementsPage } from './ImprovementsPage';

const DARK_MODE = {
  id: 'improvement-dark',
  title: 'Dark mode on stage',
  details: '',
  status: 'idea',
  kind: 'idea',
  voteCount: 2,
  votedByViewer: false,
  createdAt: '2026-10-01T00:00:00.000Z',
  updatedAt: '2026-10-01T00:00:00.000Z',
};
const CRASH_ON_RELOAD = {
  ...DARK_MODE,
  id: 'improvement-crash',
  title: 'Setlist crashes on reload',
  kind: 'bug',
  details: 'The list stays blank after a reload.',
  voteCount: 1,
};
const SHIPPED_PLACEHOLDER = {
  ...DARK_MODE,
  id: 'improvement-placeholder',
  title: 'Lineup placeholder is empty',
  status: 'shipped',
  voteCount: 0,
};

function answerApi(request: Request): Response {
  const { pathname } = new URL(request.url);
  if (pathname === '/api/improvements' && request.method === 'POST') {
    return jsonResponse({ improvement: { ...DARK_MODE, id: 'improvement-new' } }, 201);
  }
  if (pathname === '/api/improvements')
    return jsonResponse({ improvements: [DARK_MODE, CRASH_ON_RELOAD, SHIPPED_PLACEHOLDER] });
  return new Response(null, { status: 404 });
}

function renderImprovementsPage(): void {
  render(
    <QueryClientProvider client={createIsolatedQueryClient()}>
      <FailureNotice />
      <MemoryRouter initialEntries={['/improvements']}>
        <ImprovementsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

// @FollowsBlueprint test-component-render
describe('the improvements page', () => {
  let stub: FetchStub | null = null;

  beforeEach(() => {
    stub = stubFetch((request) => Promise.resolve(answerApi(request)));
  });

  afterEach(() => {
    cleanup();
    stub?.restore();
  });

  it('holds the list and one New improvement action, with no form below the list', async () => {
    renderImprovementsPage();
    expect(await screen.findByText('Dark mode on stage')).toBeTruthy();
    expect(screen.queryByLabelText('Title')).toBeNull();
    const add = screen.getByRole('button', { name: 'New improvement' });
    expect(add.dataset.variant).toBe('primary');
    const header = screen
      .getByRole('heading', { level: 1, name: 'Improvements' })
      .closest('header');
    expect(header?.classList.contains('fixed')).toBe(true);
    expect(header?.querySelector('a')?.getAttribute('href')).toBe('/band');
  });

  it('adds an improvement from the sheet that New improvement opens', async () => {
    renderImprovementsPage();
    fireEvent.click(await screen.findByRole('button', { name: 'New improvement' }));
    const sheet = screen.getByRole('dialog', { name: 'New improvement' });
    fireEvent.change(within(sheet).getByLabelText('Title'), { target: { value: ' Setlist PDF ' } });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Add' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    const creation = stub?.calls.find((request) => request.method === 'POST');
    expect(await creation?.clone().json()).toMatchObject({ title: 'Setlist PDF', status: 'idea' });
  });

  it('opens the same sheet filled in when an improvement is tapped', async () => {
    renderImprovementsPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Dark mode on stage' }));
    const sheet = screen.getByRole('dialog', { name: 'Edit improvement' });
    expect(within(sheet).getByLabelText('Title')).toHaveProperty('value', 'Dark mode on stage');
  });

  it('keeps the details of an improvement on two lines, and opens them whole', async () => {
    const restoreLayout = stubLayout({ clientHeight: 40, scrollHeight: 900 });
    renderImprovementsPage();
    const details = await screen.findByText('The list stays blank after a reload.');
    expect(details.classList.contains('line-clamp-2')).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: /^Read it all/ }));
    expect(document.querySelector('[data-text-viewer]')?.textContent).toBe(
      'The list stays blank after a reload.',
    );
    restoreLayout();
  });

  it('marks a bug report in the list and leaves an idea unmarked', async () => {
    renderImprovementsPage();
    const bugRow = (await screen.findByText('Setlist crashes on reload')).closest('li');
    const ideaRow = screen.getByText('Dark mode on stage').closest('li');
    expect(bugRow === null ? null : within(bugRow).queryByText('Bug')).not.toBeNull();
    expect(ideaRow === null ? null : within(ideaRow).queryByText('Bug')).toBeNull();
  });

  it('files an idea by default and a bug report when Bug is chosen', async () => {
    renderImprovementsPage();
    fireEvent.click(await screen.findByRole('button', { name: 'New improvement' }));
    const sheet = screen.getByRole('dialog', { name: 'New improvement' });
    const kindGroup = within(sheet).getByRole('radiogroup', { name: 'Kind' });
    expect(within(kindGroup).getByRole('radio', { name: 'Idea' })).toHaveProperty('checked', true);
    fireEvent.click(within(kindGroup).getByRole('radio', { name: 'Bug' }));
    fireEvent.change(within(sheet).getByLabelText('Title'), { target: { value: 'Crash' } });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Add' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    const creation = stub?.calls.find((request) => request.method === 'POST');
    expect(await creation?.clone().json()).toMatchObject({ title: 'Crash', kind: 'bug' });
  });

  it('keeps the counts in the menu of its one filter button', async () => {
    const user = userEvent.setup();
    renderImprovementsPage();
    await screen.findByText('Dark mode on stage');
    await user.click(screen.getByRole('button', { name: 'Filter: Open (2)' }));
    await user.click(await screen.findByRole('menuitem', { name: 'shipped (1)' }));
    expect(screen.getByText('Lineup placeholder is empty')).toBeTruthy();
    expect(screen.queryByText('Dark mode on stage')).toBeNull();
  });

  it('hides shipped improvements until Shipped or All is picked', async () => {
    renderImprovementsPage();
    expect(await screen.findByText('Dark mode on stage')).toBeTruthy();
    expect(screen.queryByText('Lineup placeholder is empty')).toBeNull();
    fireEvent.click(screen.getByRole('radio', { name: /shipped/i }));
    expect(screen.getByText('Lineup placeholder is empty')).toBeTruthy();
    expect(screen.queryByText('Dark mode on stage')).toBeNull();
  });

  it('says a refused save once, over its open sheet, and with the words typed once it is closed', async () => {
    rememberSessionMember('member-1');
    onTestFinished(async () => {
      await Promise.all(outbox.read().refused.map(({ key }) => outbox.dismissRefusal(key)));
      forgetSessionMember();
    });
    stub?.restore();
    stub = stubFetch((request) =>
      Promise.resolve(
        request.method === 'POST' ? jsonResponse({ error: 'refused' }, 400) : answerApi(request),
      ),
    );
    renderImprovementsPage();
    fireEvent.click(await screen.findByRole('button', { name: 'New improvement' }));
    const sheet = screen.getByRole('dialog', { name: 'New improvement' });
    fireEvent.change(within(sheet).getByLabelText('Title'), { target: { value: 'Louder' } });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Add' }));

    expect((await screen.findByRole('alert')).textContent).toContain(
      'The server refused a change.',
    );
    expect(within(sheet).getByLabelText('Title')).toHaveProperty('value', 'Louder');

    fireEvent.click(within(sheet).getByRole('button', { name: 'Close' }));
    fireEvent.click(screen.getByRole('button', { name: 'Show' }));
    expect(document.querySelector('[data-failure-notice]')?.textContent).toContain('Louder');
  });

  it('says in a sentence that the latest data could not be loaded when the server refuses the read', async () => {
    stub?.restore();
    stub = stubFetch(() => Promise.resolve(jsonResponse({ error: 'refused' }, 400)));
    renderImprovementsPage();
    expect((await screen.findByRole('alert')).textContent).toBe(
      'The latest data could not be loaded. Check the connection.',
    );
  });
});
