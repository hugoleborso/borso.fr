import { QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '../../i18n/i18n.setup';
import {
  createIsolatedQueryClient,
  deferred,
  type FetchStub,
  flushTasks,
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

  it('says a refused save beside a later one, and keeps the bar opened since', async () => {
    listedBars.current = ['Alpha', 'Beta'].map((name) => ({ ...CREATED_BAR, id: name, name }));
    const answers = new Map<string, (response: Response) => void>();
    stub?.restore();
    stub = stubFetch((request) =>
      request.method === 'PUT'
        ? new Promise((resolve) => answers.set(request.url.split('/').at(-1) ?? '', resolve))
        : Promise.resolve(answerBarsApi(request)),
    );
    renderBarsPage();
    for (const name of ['Alpha', 'Beta']) {
      fireEvent.click(await screen.findByRole('button', { name: new RegExp(`^${name}`, 'u') }));
      fireEvent.change(screen.getByLabelText('Name'), { target: { value: `${name} 2` } });
      fireEvent.click(screen.getByRole('button', { name: 'Save' }));
      await waitFor(() => expect(screen.getByRole('button', { name: 'Save' })).toBeTruthy());
      if (name === 'Alpha') fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    }
    await waitFor(() => expect(answers.has('Alpha')).toBe(true));
    answers.get('Alpha')?.(jsonResponse({}, 500));
    await waitFor(() => expect(answers.has('Beta')).toBe(true));
    expect(screen.getByRole('dialog')).toBeTruthy();
    answers.get('Beta')?.(jsonResponse({ bar: { ...CREATED_BAR, id: 'Beta', name: 'Beta 2' } }));

    expect(await screen.findByRole('alert')).toBeTruthy();
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('keeps the name typed in the next bar when the one saved before it is accepted', async () => {
    const accepted = deferred<Response>();
    stub?.restore();
    stub = stubFetch((request) =>
      request.method === 'POST' ? accepted.promise : Promise.resolve(answerBarsApi(request)),
    );
    renderBarsPage();
    const typeNewBar = async (name: string): Promise<void> => {
      fireEvent.click(await screen.findByRole('button', { name: 'New bar' }));
      fireEvent.click(screen.getByRole('button', { name: 'Type the name' }));
      fireEvent.change(screen.getByLabelText('Name'), { target: { value: name } });
    };
    await typeNewBar('Le Klub');
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(stub?.calls.some((call) => call.method === 'POST')).toBe(true));
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    await typeNewBar('Next');
    accepted.resolve(jsonResponse({ bar: CREATED_BAR }, 201));

    await screen.findByText('Le Klub');
    await flushTasks();
    expect(screen.getByLabelText('Name')).toHaveProperty('value', 'Next');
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
