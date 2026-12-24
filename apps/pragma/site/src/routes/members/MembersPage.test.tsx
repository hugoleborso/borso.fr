import { QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import '../../i18n/i18n.setup';
import {
  createIsolatedQueryClient,
  deferred,
  type FetchStub,
  jsonResponse,
  stubFetch,
} from '../../lib/queries/queries.test-utils';
import { MembersPage } from './MembersPage';

const MEMBERS = [
  { id: 'member-ada', firstName: 'Ada', color: '#c0392b' },
  { id: 'member-bo', firstName: 'Bo', color: '#2f8f6b' },
  { id: 'member-cy', firstName: 'Cy', color: '#3a6ee0' },
];

function answerApi(request: Request): Response {
  const { pathname } = new URL(request.url);
  if (pathname === '/api/members') return jsonResponse({ members: MEMBERS });
  if (pathname.endsWith('/instruments') && pathname.startsWith('/api/members/')) {
    return jsonResponse({ instruments: [] });
  }
  if (pathname === '/api/instruments') return jsonResponse({ instruments: [] });
  if (pathname.startsWith('/api/mastery')) return jsonResponse({ cells: [], mastery: [] });
  return new Response(null, { status: 404 });
}

function renderMembersPage(): void {
  render(
    <QueryClientProvider client={createIsolatedQueryClient()}>
      <MemoryRouter initialEntries={['/members']}>
        <MembersPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

function saveFirstName(value: string): void {
  const sheet = within(screen.getByRole('dialog'));
  fireEvent.change(sheet.getByLabelText('First name'), { target: { value } });
  fireEvent.click(sheet.getByRole('button', { name: 'Save' }));
}

// @FollowsBlueprint test-component-render
describe('the members page', () => {
  let stub: FetchStub | null = null;

  beforeEach(() => {
    stub = stubFetch((request) => Promise.resolve(answerApi(request)));
  });

  afterEach(() => {
    cleanup();
    stub?.restore();
  });

  it('opens on the member list alone, with Members and Mastery tabs in its fixed header', async () => {
    renderMembersPage();
    expect(await screen.findByRole('button', { name: 'Ada' })).toBeTruthy();
    const header = screen.getByRole('heading', { level: 1, name: 'Members' }).closest('header');
    if (header === null) throw new Error('no page header');
    expect(header.classList.contains('fixed')).toBe(true);
    expect(within(header).getByRole('link', { name: 'Band' }).getAttribute('href')).toBe('/band');
    expect(
      within(header)
        .getAllByRole('tab')
        .map((tab) => tab.textContent),
    ).toEqual(['Members', 'Mastery']);
    expect(screen.queryByLabelText('First name')).toBeNull();
    expect(screen.queryByTestId('mastery-matrix')).toBeNull();
  });

  it('names each delete button after its member, so a screen reader tells them apart', async () => {
    renderMembersPage();
    expect(await screen.findByRole('button', { name: 'Delete Ada' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Delete Bo' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Delete Cy' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Delete' })).toBeNull();
  });

  it('opens an empty sheet from New member', async () => {
    renderMembersPage();
    fireEvent.click(await screen.findByRole('button', { name: 'New member' }));
    const sheet = screen.getByRole('dialog', { name: 'New member' });
    expect(within(sheet).getByLabelText('First name')).toHaveProperty('value', '');
  });

  it('opens the same sheet filled in when a member is tapped', async () => {
    renderMembersPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Bo' }));
    const sheet = screen.getByRole('dialog', { name: 'Edit member' });
    expect(within(sheet).getByLabelText('First name')).toHaveProperty('value', 'Bo');
  });

  it('says a refused save though the member saved after it is accepted', async () => {
    const refusal = deferred<Response>();
    const answers = [
      refusal.promise,
      Promise.resolve(jsonResponse({ member: MEMBERS[1] })),
    ].values();
    stub?.restore();
    stub = stubFetch((request) =>
      request.method === 'PUT'
        ? (answers.next().value ?? refusal.promise)
        : Promise.resolve(answerApi(request)),
    );
    renderMembersPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Ada' }));
    saveFirstName('Ada 2');
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Bo' }));
    saveFirstName('Bo 2');
    refusal.resolve(jsonResponse({}, 500));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getByRole('alert')).toBeTruthy();
  });

  it('says a refused deletion', async () => {
    stub?.restore();
    stub = stubFetch(async (request) =>
      request.method === 'DELETE' ? jsonResponse({}, 500) : answerApi(request),
    );
    renderMembersPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Delete Ada' }));
    fireEvent.click(
      within(screen.getByRole('alertdialog')).getAllByRole('button').at(-1) ?? document.body,
    );

    expect((await screen.findByRole('alert')).textContent).toBe(
      'The change could not be saved. Try again.',
    );
  });

  it('shows the mastery matrix alone on its tab, with no New member action', async () => {
    renderMembersPage();
    fireEvent.click(await screen.findByRole('tab', { name: 'Mastery' }));
    expect(await screen.findByTestId('mastery-matrix')).toBeTruthy();
    expect(screen.queryByRole('heading', { name: /mastery/i })).toBeNull();
    expect(screen.queryByRole('list', { name: 'Members' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'New member' })).toBeNull();
  });
});
