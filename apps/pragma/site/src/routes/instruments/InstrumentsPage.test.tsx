// @vitest-environment jsdom
import { FailureNotice } from '../../components/organisms/FailureNotice';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import '../../i18n/i18n.setup';
import {
  createIsolatedQueryClient,
  type FetchStub,
  jsonResponse,
  stubFetch,
} from '../../lib/queries/queries.test-utils';
import { InstrumentsPage } from './InstrumentsPage';
import { BandProvider } from '../../lib/band/band-provider.test-utils';

const BASS = {
  id: 'instrument-bass',
  name: 'Bass',
  family: 'harmonic',
  icon: 'bass',
  isHarmonic: true,
  players: [
    { memberId: 'member-ada' },
    { memberId: 'member-bo' },
    { memberId: 'member-cy' },
    { memberId: 'member-di' },
  ],
};

function answerInstrumentsApi(request: Request): Response {
  const { pathname } = new URL(request.url);
  if (pathname === '/api/instruments' && request.method === 'POST') {
    return jsonResponse({ instrument: { ...BASS, id: 'instrument-new', name: 'Cello' } }, 201);
  }
  if (pathname === '/api/instruments') return jsonResponse({ instruments: [BASS] });
  return new Response(null, { status: 404 });
}

function renderInstrumentsPage(): void {
  render(
    <BandProvider isSendingChanges client={createIsolatedQueryClient()}>
      <FailureNotice />
      <MemoryRouter initialEntries={['/instruments']}>
        <InstrumentsPage />
      </MemoryRouter>
    </BandProvider>,
  );
}

// @FollowsBlueprint test-component-render
describe('the instruments page', () => {
  let stub: FetchStub | null = null;

  beforeEach(() => {
    stub = stubFetch((request) => Promise.resolve(answerInstrumentsApi(request)));
  });

  afterEach(() => {
    cleanup();
    stub?.restore();
  });

  it('holds no form on the page, only the list and one Add an instrument action', async () => {
    renderInstrumentsPage();
    expect(await screen.findByText('Bass')).toBeTruthy();
    expect(screen.queryByLabelText('Name')).toBeNull();
    const addInstrument = screen.getByRole('button', { name: 'Add an instrument' });
    expect(addInstrument.dataset.variant).toBe('primary');
    expect(addInstrument.querySelector('svg')).not.toBeNull();
  });

  it('adds an instrument from the sheet that Add an instrument opens', async () => {
    renderInstrumentsPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Add an instrument' }));
    const sheet = screen.getByRole('dialog', { name: 'New instrument' });
    fireEvent.change(within(sheet).getByLabelText('Name'), { target: { value: '  Cello ' } });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    const creation = stub?.calls.find((request) => request.method === 'POST');
    expect(await creation?.clone().json()).toMatchObject({ name: 'Cello', family: 'harmonic' });
  });

  it('shows each instrument as one row with no player and no explanation', async () => {
    renderInstrumentsPage();
    const row = (await screen.findByText('Bass')).closest('li');
    if (row === null) throw new Error('no instrument row');
    expect(within(row).getAllByRole('button')).toHaveLength(3);
    expect(screen.queryByText('Ada')).toBe(null);
    expect(screen.getByRole('heading', { level: 1 }).closest('header')?.textContent).not.toContain(
      'member',
    );
  });

  it('links back to Band from its fixed header', async () => {
    renderInstrumentsPage();
    const header = (await screen.findByRole('heading', { level: 1, name: 'Instruments' })).closest(
      'header',
    );
    expect(header?.classList.contains('pinned')).toBe(true);
    expect(
      within(header ?? document.body)
        .getByRole('link', { name: 'Band' })
        .getAttribute('href'),
    ).toBe('/band');
  });

  it('opens the same sheet filled in when an instrument is tapped', async () => {
    renderInstrumentsPage();
    fireEvent.click(await screen.findByRole('button', { name: /^Bass/ }));
    const sheet = screen.getByRole('dialog', { name: 'Edit instrument' });
    expect(within(sheet).getByLabelText('Name')).toHaveProperty('value', 'Bass');
  });

  it('says a refused save once, over its open sheet, until the member closes it', async () => {
    stub?.restore();
    stub = stubFetch((request) =>
      Promise.resolve(
        request.method === 'POST'
          ? jsonResponse({ error: 'refused' }, 400)
          : answerInstrumentsApi(request),
      ),
    );
    renderInstrumentsPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Add an instrument' }));
    const sheet = screen.getByRole('dialog', { name: 'New instrument' });
    fireEvent.change(within(sheet).getByLabelText('Name'), { target: { value: 'Cello' } });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Save' }));

    expect((await screen.findByRole('alert')).textContent).toBe(
      'The server refused a change. Instruments · Cello',
    );
    expect(screen.getAllByRole('alert')).toHaveLength(1);

    fireEvent.click(within(sheet).getByRole('button', { name: 'Close' }));
    expect(screen.getByRole('alert').textContent).toBe(
      'The server refused a change. Instruments · Cello',
    );

    fireEvent.click(screen.getByRole('button', { name: 'Show' }));
    fireEvent.click(screen.getByRole('button', { name: 'Drop this change' }));
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
  });

  it('says in a sentence that the latest data could not be loaded when the server refuses the read', async () => {
    stub?.restore();
    stub = stubFetch(() => Promise.resolve(jsonResponse({ error: 'refused' }, 400)));
    renderInstrumentsPage();
    expect((await screen.findByRole('alert')).textContent).toBe(
      'The latest data could not be loaded. Check the connection.',
    );
  });
});
