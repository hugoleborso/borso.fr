// @vitest-environment jsdom
import { FailureNotice } from '../../components/organisms/FailureNotice';
import { cleanup, fireEvent, render, screen, within, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import '../../i18n/i18n.setup';
import {
  createIsolatedQueryClient,
  type FetchStub,
  jsonResponse,
  stubFetch,
} from '../../lib/queries/queries.test-utils';
import { MembersPage } from './MembersPage';
import { BandProvider } from '../../lib/band/band-provider.test-utils';

const MEMBERS = [
  { id: 'member-ada', firstName: 'Ada', color: '#c0392b' },
  { id: 'member-bo', firstName: 'Bo', color: '#2f8f6b' },
  { id: 'member-cy', firstName: 'Cy', color: '#3a6ee0' },
];

function answerApi(request: Request): Response {
  const { pathname } = new URL(request.url);
  if (pathname === '/api/members') return jsonResponse({ members: MEMBERS });
  if (pathname === '/api/members/instruments') return jsonResponse({ memberInstruments: [] });
  if (pathname === '/api/instruments') return jsonResponse({ instruments: [] });
  if (pathname.startsWith('/api/mastery')) return jsonResponse({ cells: [], mastery: [] });
  return new Response(null, { status: 404 });
}

function renderMembersPage(): void {
  render(
    <BandProvider isSendingChanges client={createIsolatedQueryClient()}>
      <FailureNotice />
      <MemoryRouter initialEntries={['/members']}>
        <MembersPage />
      </MemoryRouter>
    </BandProvider>,
  );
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
    expect(header.classList.contains('pinned')).toBe(true);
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

  it('shows the mastery matrix alone on its tab, with no New member action', async () => {
    renderMembersPage();
    fireEvent.click(await screen.findByRole('tab', { name: 'Mastery' }));
    expect(await screen.findByTestId('mastery-matrix')).toBeTruthy();
    expect(screen.queryByRole('heading', { name: /mastery/i })).toBeNull();
    expect(screen.queryByRole('list', { name: 'Members' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'New member' })).toBeNull();
  });

  it('says a refused save once, over its open sheet, until the member closes it', async () => {
    stub?.restore();
    stub = stubFetch((request) =>
      Promise.resolve(
        request.method === 'POST' ? jsonResponse({ error: 'refused' }, 400) : answerApi(request),
      ),
    );
    renderMembersPage();
    fireEvent.click(await screen.findByRole('button', { name: 'New member' }));
    const sheet = screen.getByRole('dialog', { name: 'New member' });
    fireEvent.change(within(sheet).getByLabelText('First name'), { target: { value: 'Di' } });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Save' }));

    expect((await screen.findByRole('alert')).textContent).toBe(
      'The server refused a change. Members · Di',
    );
    expect(screen.getAllByRole('alert')).toHaveLength(1);

    fireEvent.click(within(sheet).getByRole('button', { name: 'Close' }));
    expect(screen.getByRole('alert').textContent).toBe('The server refused a change. Members · Di');

    fireEvent.click(screen.getByRole('button', { name: 'Show' }));
    fireEvent.click(screen.getByRole('button', { name: 'Drop this change' }));
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
  });

  it('says in a sentence that the latest data could not be loaded when the server refuses the read', async () => {
    stub?.restore();
    stub = stubFetch(() => Promise.resolve(jsonResponse({ error: 'refused' }, 400)));
    renderMembersPage();
    expect((await screen.findByRole('alert')).textContent).toBe(
      'The latest data could not be loaded. Check the connection.',
    );
  });
});
