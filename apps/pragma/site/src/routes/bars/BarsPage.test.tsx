// @vitest-environment jsdom
import { FailureNotice } from '../../components/organisms/FailureNotice';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '../../i18n/i18n.setup';
import {
  createIsolatedQueryClient,
  type FetchStub,
  jsonResponse,
  stubFetch,
} from '../../lib/queries/queries.test-utils';
import { BLANK_BAR_FORM } from './bar-form.core';
import { BarsPage } from './BarsPage';
import { BandProvider } from '../../lib/band/band-provider.test-utils';
import { whenBandStarted } from '../../lib/band/band-start.test-utils';
import { EMPTY_BAND_ANSWERS } from '../../lib/band/fake-band-server.test-utils';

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

async function renderBarsPage(): Promise<void> {
  render(
    <BandProvider isSendingChanges client={createIsolatedQueryClient()}>
      <FailureNotice />
      <MemoryRouter initialEntries={['/bars']}>
        <BarsPage />
      </MemoryRouter>
    </BandProvider>,
  );
  await whenBandStarted();
}

const CREATED_BAR = { ...BLANK_BAR_FORM, id: 'bar-1', name: 'Le Klub', capacity: null };

const listedBars: { current: readonly unknown[] } = { current: [] };

function answerBarsApi(request: Request): Response {
  if (request.method === 'POST') return jsonResponse({ bar: CREATED_BAR }, 201);
  if (request.url.includes('/api/bars')) return jsonResponse({ bars: listedBars.current });
  if (request.url.includes('/api/members')) return jsonResponse({ members: [MEMBER] });
  if (request.url.includes('/api/outreach')) return jsonResponse({ body: null });
  if (request.url.includes('/api/me')) return jsonResponse(SIGNED_IN);
  return jsonResponse(EMPTY_BAND_ANSWERS[new URL(request.url).pathname] ?? {});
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
    listedBars.current = [];
  });

  it('carries New bar as its one primary action, with no form on the page', async () => {
    await renderBarsPage();
    const newBar = await screen.findByRole('button', { name: 'New bar' });
    const primaries = document.querySelectorAll('[data-variant="primary"]');
    expect(primaries).toHaveLength(ONE_PRIMARY);
    expect(primaries[0]).toBe(newBar);
    expect(screen.queryByLabelText('Name')).toBeNull();
    expect(screen.queryByRole('searchbox')).toBeNull();
  });

  it('opens the bar form in a sheet from New bar, on the place search, then on the name once skipped', async () => {
    await renderBarsPage();
    fireEvent.click(await screen.findByRole('button', { name: 'New bar' }));
    const sheet = screen.getByRole('dialog', { name: 'New bar' });
    expect(within(sheet).getByRole('searchbox')).toBeTruthy();
    expect(within(sheet).getByRole('link', { name: /OpenStreetMap/ })).toBeTruthy();
    expect(within(sheet).queryByLabelText('Name')).toBeNull();
    fireEvent.click(within(sheet).getByRole('button', { name: 'Type the name' }));
    expect(screen.queryByRole('searchbox')).toBeNull();
    expect(screen.getByLabelText('Name')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Save' }).dataset.variant).toBe('primary');
  });

  it('keeps the page still under the kanban, and lets the list run down the page', async () => {
    await renderBarsPage();
    await screen.findByRole('button', { name: 'New bar' });
    expect(document.querySelector('[data-fits-screen]')).toBeNull();
    fireEvent.click(screen.getByText('Kanban'));
    expect(document.querySelector('[data-fits-screen]')).not.toBeNull();
  });

  it('spreads the bar over three tabs that one save covers', async () => {
    await renderBarsPage();
    fireEvent.click(await screen.findByRole('button', { name: 'New bar' }));
    fireEvent.click(screen.getByRole('button', { name: 'Type the name' }));
    expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual([
      'Bar',
      'Contact',
      'Notes',
    ]);
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Le Klub' } });
    fireEvent.click(screen.getByRole('tab', { name: 'Contact' }));
    expect(screen.queryByRole('textbox', { name: 'Name' })).toBeNull();
    expect(screen.getByRole('textbox', { name: 'Email' }).tagName).toBe('TEXTAREA');
    fireEvent.change(screen.getByRole('textbox', { name: 'Phone' }), { target: { value: '0102' } });
    fireEvent.click(screen.getByRole('tab', { name: 'Notes' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Notes' }), { target: { value: 'Loud' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(stub?.calls.some((call) => call.method === 'POST')).toBe(true));
    const posted = stub?.calls.find((call) => call.method === 'POST');
    expect(await posted?.clone().json()).toMatchObject({
      name: 'Le Klub',
      contactPhone: '0102',
      notes: 'Loud',
    });
  });

  it('says the owner of a bar is a former member once that member left the band', async () => {
    listedBars.current = [{ ...CREATED_BAR, ownerMemberId: 'member-gone' }];
    await renderBarsPage();
    fireEvent.click(await screen.findByText('Le Klub'));
    const owner = await screen.findByRole('combobox', { name: 'Owner' });
    await waitFor(() =>
      expect(owner.parentElement?.querySelector('[data-chosen-option]')?.textContent).toBe(
        'former member',
      ),
    );
  });

  it('opens the outreach message from the header, in a sheet', async () => {
    await renderBarsPage();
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
    await renderBarsPage();
    fireEvent.click(await screen.findByRole('button', { name: 'New bar' }));
    fireEvent.click(screen.getByRole('button', { name: 'Type the name' }));
    const sheet = screen.getByRole('dialog', { name: 'New bar' });
    fireEvent.change(within(sheet).getByLabelText('Name'), { target: { value: 'Le Zinc' } });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Save' }));

    expect((await screen.findByRole('alert')).textContent).toContain(
      'The server refused a change.',
    );
    expect(screen.getAllByText('The server refused a change.')).toHaveLength(1);

    fireEvent.click(within(sheet).getByRole('button', { name: 'Close' }));
    expect(screen.getByRole('alert').textContent).toContain('The server refused a change.');

    fireEvent.click(screen.getByRole('button', { name: 'Show' }));
    fireEvent.click(screen.getByRole('button', { name: 'Drop this change' }));
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
  });

  it('says a refused outreach message once, over its open sheet, until the member closes it', async () => {
    stub?.restore();
    stub = stubFetch((request) =>
      Promise.resolve(
        request.method === 'PUT' ? jsonResponse({ error: 'refused' }, 400) : answerBarsApi(request),
      ),
    );
    await renderBarsPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Outreach message' }));
    const sheet = screen.getByRole('dialog', { name: 'Outreach message' });
    fireEvent.change(within(sheet).getByLabelText('Outreach message'), {
      target: { value: 'Hello' },
    });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Save the message' }));

    expect((await screen.findByRole('alert')).textContent).toContain(
      'The server refused a change.',
    );
    expect(screen.getAllByText('The server refused a change.')).toHaveLength(1);

    fireEvent.click(within(sheet).getByRole('button', { name: 'Close' }));
    expect(screen.getByRole('alert').textContent).toContain('The server refused a change.');

    fireEvent.click(screen.getByRole('button', { name: 'Show' }));
    fireEvent.click(screen.getByRole('button', { name: 'Drop this change' }));
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
  });

  it('says in a sentence that the latest data could not be loaded when the server refuses the read', async () => {
    stub?.restore();
    stub = stubFetch(() => Promise.resolve(jsonResponse({ error: 'refused' }, 400)));
    await renderBarsPage();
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
    await renderBarsPage();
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
    await renderBarsPage();
    fireEvent.click(await screen.findByRole('tab', { name: 'Kanban' }));
    await screen.findByRole('alert');
    expect(document.body.textContent).not.toContain('0');
  });
});
