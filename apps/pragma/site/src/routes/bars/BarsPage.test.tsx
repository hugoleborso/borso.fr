// @vitest-environment jsdom
import { FailureNotice } from '../../components/organisms/FailureNotice';
import { QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, within, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '../../i18n/i18n.setup';
import {
  createIsolatedQueryClient,
  type FetchStub,
  jsonResponse,
  stubFetch,
} from '../../lib/queries/queries.test-utils';
import { BarsPage } from './BarsPage';

const MEMBER = { id: 'member-1', firstName: 'Ada', color: '#c0392b' };
const SIGNED_IN = {
  memberId: MEMBER.id,
  firstName: MEMBER.firstName,
  color: MEMBER.color,
  username: 'ada',
  phone: null,
  email: null,
  calendarFeeds: [],
};
const OWNED_BAR = {
  id: 'bar-1',
  name: 'Le Zinc',
  status: 'lead',
  city: null,
  capacity: null,
  contactName: null,
  contactEmail: null,
  contactPhone: null,
  notes: '',
  concertMood: null,
  ownerMemberId: MEMBER.id,
};
const ONE_PRIMARY = 1;

function renderBarsPage(): void {
  render(
    <QueryClientProvider client={createIsolatedQueryClient()}>
      <FailureNotice />
      <MemoryRouter initialEntries={['/bars']}>
        <BarsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

function answerBarsApi(request: Request): Response {
  if (request.url.includes('/api/bars')) return jsonResponse({ bars: [] });
  if (request.url.includes('/api/members')) return jsonResponse({ members: [MEMBER] });
  if (request.url.includes('/api/outreach')) return jsonResponse({ body: null });
  if (request.url.includes('/api/me')) return jsonResponse(SIGNED_IN);
  return new Response(null, { status: 404 });
}

// @FollowsBlueprint test-component-render
describe('the bars page', () => {
  let stub: FetchStub | null = null;

  beforeEach(() => {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: false,
      media: query,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }));
    stub = stubFetch((request) => Promise.resolve(answerBarsApi(request)));
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    stub?.restore();
  });

  it('carries New bar as its one primary action, with no form on the page', async () => {
    renderBarsPage();
    const newBar = await screen.findByRole('button', { name: 'New bar' });
    const primaries = document.querySelectorAll('[data-variant="primary"]');
    expect(primaries).toHaveLength(ONE_PRIMARY);
    expect(primaries[0]).toBe(newBar);
    expect(screen.queryByLabelText('Name')).toBeNull();
    expect(screen.queryByRole('searchbox')).toBeNull();
  });

  it('opens the bar form in a sheet from New bar, with the place search at its top', async () => {
    renderBarsPage();
    fireEvent.click(await screen.findByRole('button', { name: 'New bar' }));
    const sheet = screen.getByRole('dialog', { name: 'New bar' });
    expect(within(sheet).getByRole('searchbox')).toBeTruthy();
    expect(within(sheet).getByRole('button', { name: 'Save' }).dataset.variant).toBe('primary');
  });

  it('opens the outreach message from the header, in a sheet', async () => {
    renderBarsPage();
    const header = screen.getByRole('heading', { level: 1, name: 'Bars' }).closest('header');
    if (header === null) throw new Error('no page header');
    expect(within(header).getByRole('link', { name: 'Band' }).getAttribute('href')).toBe('/band');
    fireEvent.click(await within(header).findByRole('button', { name: 'Outreach message' }));
    expect(screen.getByRole('dialog', { name: 'Outreach message' })).toBeTruthy();
  });

  it('says a refused save once, over its open sheet, until the member closes it', async () => {
    stub?.restore();
    stub = stubFetch((request) =>
      Promise.resolve(
        request.method === 'POST'
          ? jsonResponse({ error: 'refused' }, 400)
          : answerBarsApi(request),
      ),
    );
    renderBarsPage();
    fireEvent.click(await screen.findByRole('button', { name: 'New bar' }));
    const sheet = screen.getByRole('dialog', { name: 'New bar' });
    fireEvent.change(within(sheet).getByLabelText('Name'), { target: { value: 'Le Zinc' } });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Save' }));

    expect((await screen.findByRole('alert')).textContent).toBe(
      'The change could not be saved. Try again.',
    );
    expect(screen.getAllByText('The change could not be saved. Try again.')).toHaveLength(1);

    fireEvent.click(within(sheet).getByRole('button', { name: 'Close' }));
    expect(screen.getByRole('alert').textContent).toBe('The change could not be saved. Try again.');

    fireEvent.click(screen.getByRole('button', { name: 'Close this message' }));
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
  });

  it('says a refused outreach message once, over its open sheet, until the member closes it', async () => {
    stub?.restore();
    stub = stubFetch((request) =>
      Promise.resolve(
        request.method === 'PUT' ? jsonResponse({ error: 'refused' }, 400) : answerBarsApi(request),
      ),
    );
    renderBarsPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Outreach message' }));
    const sheet = screen.getByRole('dialog', { name: 'Outreach message' });
    fireEvent.change(within(sheet).getByLabelText('Outreach message'), {
      target: { value: 'Hello' },
    });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Save the message' }));

    expect((await screen.findByRole('alert')).textContent).toBe(
      'The change could not be saved. Try again.',
    );
    expect(screen.getAllByText('The change could not be saved. Try again.')).toHaveLength(1);

    fireEvent.click(within(sheet).getByRole('button', { name: 'Close' }));
    expect(screen.getByRole('alert').textContent).toBe('The change could not be saved. Try again.');

    fireEvent.click(screen.getByRole('button', { name: 'Close this message' }));
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
  });

  it('says in a sentence that the latest data could not be loaded when the server refuses the read', async () => {
    stub?.restore();
    stub = stubFetch(() => Promise.resolve(jsonResponse({ error: 'refused' }, 404)));
    renderBarsPage();
    expect((await screen.findByRole('alert')).textContent).toBe(
      'The latest data could not be loaded. Check the connection.',
    );
  });

  it('does not call a bar unassigned when the members could not be read', async () => {
    stub?.restore();
    stub = stubFetch((request) =>
      Promise.resolve(
        request.url.includes('/api/members')
          ? jsonResponse({ error: 'refused' }, 400)
          : request.url.includes('/api/bars')
            ? jsonResponse({ bars: [OWNED_BAR] })
            : answerBarsApi(request),
      ),
    );
    renderBarsPage();
    expect(await screen.findByText('Le Zinc')).toBeTruthy();
    await screen.findByRole('alert');
    expect(document.body.textContent).not.toContain('Unassigned');
    fireEvent.click(screen.getByRole('tab', { name: 'Kanban' }));
    expect(document.body.textContent).not.toContain('Unassigned');
  });

  it('counts no bar in the Kanban when the bars could not be read', async () => {
    stub?.restore();
    stub = stubFetch((request) =>
      Promise.resolve(
        request.url.includes('/api/bars')
          ? jsonResponse({ error: 'refused' }, 400)
          : answerBarsApi(request),
      ),
    );
    renderBarsPage();
    fireEvent.click(await screen.findByRole('tab', { name: 'Kanban' }));
    await screen.findByRole('alert');
    expect(document.body.textContent).not.toContain('0');
  });
});
