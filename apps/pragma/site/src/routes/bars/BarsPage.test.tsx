import { QueryClientProvider } from '@tanstack/react-query';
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
const ONE_PRIMARY = 1;

function renderBarsPage(): void {
  render(
    <QueryClientProvider client={createIsolatedQueryClient()}>
      <MemoryRouter initialEntries={['/bars']}>
        <BarsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const CREATED_BAR = { ...BLANK_BAR_FORM, id: 'bar-1', name: 'Le Klub', capacity: null };

const listedBars: { current: readonly unknown[] } = { current: [] };

function answerBarsApi(request: Request): Response {
  if (request.method === 'POST') return jsonResponse({ bar: CREATED_BAR }, 201);
  if (request.url.includes('/api/bars')) return jsonResponse({ bars: listedBars.current });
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
    listedBars.current = [];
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

  it('opens the bar form in a sheet from New bar, on the place search, then on the name once skipped', async () => {
    renderBarsPage();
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
    renderBarsPage();
    await screen.findByRole('button', { name: 'New bar' });
    expect(document.querySelector('[data-fits-screen]')).toBeNull();
    fireEvent.click(screen.getByText('Kanban'));
    expect(document.querySelector('[data-fits-screen]')).not.toBeNull();
  });

  it('spreads the bar over three tabs that one save covers', async () => {
    renderBarsPage();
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
    renderBarsPage();
    fireEvent.click(await screen.findByText('Le Klub'));
    const owner = await screen.findByRole('combobox', { name: 'Owner' });
    await waitFor(() =>
      expect(owner.parentElement?.querySelector('[data-chosen-option]')?.textContent).toBe(
        'former member',
      ),
    );
  });

  it('opens the outreach message from the header, in a sheet', async () => {
    renderBarsPage();
    const header = screen.getByRole('heading', { level: 1, name: 'Bars' }).closest('header');
    if (header === null) throw new Error('no page header');
    expect(within(header).getByRole('link', { name: 'Band' }).getAttribute('href')).toBe('/band');
    fireEvent.click(within(header).getByRole('button', { name: 'Outreach message' }));
    expect(screen.getByRole('dialog', { name: 'Outreach message' })).toBeTruthy();
  });
});
