// @vitest-environment jsdom
import { FailureNotice } from '../../components/organisms/FailureNotice';
import { type GearPlacement, UNPLACED_GEAR } from '@domain/stage-plot.core';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BREAKPOINT_STAGE_ALONE } from '../../components/molecules/media-query-matching.hook';
import '../../i18n/i18n.setup';
import {
  createIsolatedQueryClient,
  deferred,
  type FetchStub,
  flushTasks,
  jsonResponse,
  stubFetch,
} from '../../lib/queries/queries.test-utils';
import { SessionGearPage } from './SessionGearPage';
import { BandProvider } from '../../lib/band/band-provider.test-utils';
import { seedBandList } from '../../lib/band/band-start.test-utils';
import { EMPTY_BAND_ANSWERS } from '../../lib/band/fake-band-server.test-utils';

const LOCKED_LIST_CLASS = 'in-data-fits-screen:overflow-y-auto';
const CONCERT_ID = 'aaaaaaaa-1111-4111-8111-111111111111';
const EARLIER_CONCERT_ID = 'bbbbbbbb-2222-4222-8222-222222222222';
const BORSO = { id: 'cccccccc-3333-4333-8333-333333333333', firstName: 'Borso', color: '#2d5fa0' };
const COSYN = { id: 'dddddddd-4444-4444-8444-444444444444', firstName: 'Cosyn', color: '#fa8072' };

const CONCERT = {
  id: CONCERT_ID,
  kind: 'concert',
  date: '2026-12-17T19:00:00.000Z',
  venue: 'Punk Paradise',
  capacity: null,
  friendsCountPerMember: {},
  preparedConcertId: null,
};

interface GearItemShape extends GearPlacement {
  readonly id: string;
  readonly sessionId: string;
  readonly label: string;
  readonly status: 'to_find' | 'asked_of_venue' | 'have';
  readonly memberId: string | null;
  readonly position: number;
}

function gearItem(
  position: number,
  label: string,
  status: GearItemShape['status'],
  memberId: string | null = null,
): GearItemShape {
  return {
    id: `0000000${String(position)}-7777-4777-8777-777777777777`,
    sessionId: CONCERT_ID,
    label,
    status,
    memberId,
    position,
    ...UNPLACED_GEAR,
  };
}

const MULTIPRISE = gearItem(0, 'Multiprise', 'to_find');
const SONO = gearItem(1, 'Sono', 'asked_of_venue');
const AMPLI = gearItem(2, 'Ampli basse', 'have', BORSO.id);
const PEDALES = gearItem(3, 'Pédales', 'have', COSYN.id);

const EARLIER_CONCERT = {
  ...CONCERT,
  id: EARLIER_CONCERT_ID,
  venue: 'Akanaboum',
  date: '2026-10-01T19:00:00.000Z',
};

interface RecordedWrite {
  readonly method: string;
  readonly path: string;
  readonly body: unknown;
}

interface GearApi {
  readonly items: readonly GearItemShape[];
  readonly earlierItems?: readonly GearItemShape[];
  readonly kind?: 'concert' | 'practice';
  readonly writeStatus?: number;
  readonly writeAnswers?: readonly Promise<Response>[];
}

const activeStubs: FetchStub[] = [];

function readChanges(body: unknown): object {
  return typeof body === 'object' && body !== null ? body : {};
}

function readShownRows(): (string | null)[] {
  return screen
    .getAllByRole('button', { name: /^Show / })
    .map((row) => row.getAttribute('aria-label'));
}

function stubGearApi(api: GearApi): RecordedWrite[] {
  const writes: RecordedWrite[] = [];
  const stub = stubFetch(async (request) => {
    const path = new URL(request.url).pathname;
    if (request.method !== 'GET') {
      const body: unknown = request.method === 'DELETE' ? null : await request.clone().json();
      writes.push({ method: request.method, path, body });
      const answer = api.writeAnswers?.[writes.length - 1];
      if (answer !== undefined) return await answer;
      if (api.writeStatus !== undefined) return jsonResponse({ error: 'boom' }, api.writeStatus);
      if (path.endsWith('/copy')) return jsonResponse({ items: [] }, 201);
      const written = api.items.find((item) => path.endsWith(item.id)) ?? MULTIPRISE;
      return jsonResponse({ item: { ...written, ...readChanges(body) } }, 201);
    }
    if (path === '/api/sessions') {
      const concert = { ...CONCERT, kind: api.kind ?? CONCERT.kind };
      return jsonResponse({ sessions: [concert, EARLIER_CONCERT] });
    }
    if (path === '/api/gear-items') {
      const isCopied = writes.some((write) => write.path.endsWith('/copy'));
      if (isCopied) return await new Promise<never>(() => undefined);
      return jsonResponse({ items: [...api.items, ...(api.earlierItems ?? [])] });
    }
    if (path === '/api/members') return jsonResponse({ members: [BORSO, COSYN] });
    if (path === '/api/me') return jsonResponse({ memberId: BORSO.id, firstName: BORSO.firstName });
    return jsonResponse(EMPTY_BAND_ANSWERS[path] ?? {});
  });
  activeStubs.push(stub);
  return writes;
}

function renderGearPage(queryClient = createIsolatedQueryClient()): void {
  render(
    <BandProvider isSendingChanges memberId={BORSO.id} client={queryClient}>
      <FailureNotice />
      <MemoryRouter initialEntries={[`/sessions/${CONCERT_ID}/gear`]}>
        <Routes>
          <Route path="/sessions/:sessionId/gear" element={<SessionGearPage />} />
        </Routes>
      </MemoryRouter>
    </BandProvider>,
  );
}

async function renderSettledGearPage(): Promise<void> {
  const queryClient = createIsolatedQueryClient();
  renderGearPage(queryClient);
  while (queryClient.isFetching() > 0) await flushTasks();
  await flushTasks();
}

function sectionTitled(title: string): HTMLElement {
  const section = screen.getByRole('heading', { name: new RegExp(`^${title}`) }).closest('section');
  if (section === null) throw new Error(`no section ${title}`);
  return section;
}

function readInstalledCheckbox(label: string): HTMLInputElement {
  return screen.getByRole<HTMLInputElement>('checkbox', { name: `${label}: installed` });
}

function tick(label: string): void {
  fireEvent.click(readInstalledCheckbox(label));
}

function isTicked(label: string): boolean {
  return readInstalledCheckbox(label).checked;
}

async function openEditSheet(label: string): Promise<HTMLElement> {
  fireEvent.click(await screen.findByRole('button', { name: `Show ${label}` }));
  fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
  return await screen.findByRole('dialog', { name: 'Edit the item' });
}

function readChannelField(sheet: HTMLElement): HTMLSelectElement {
  return within(sheet).getByRole<HTMLSelectElement>('combobox', { name: 'Channel' });
}

function listChannelOptions(sheet: HTMLElement): (string | null)[] {
  return within(readChannelField(sheet))
    .getAllByRole('option')
    .map((option) => option.textContent);
}

function stubPhoneScreen(): void {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query === BREAKPOINT_STAGE_ALONE,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
}

// @FollowsBlueprint test-component-render
describe('the gear page of a concert', () => {
  afterEach(() => {
    cleanup();
    for (const stub of activeStubs.splice(0)) stub.restore();
  });

  it('lists the gear in sections to find, asked of the venue, then had, with counted chips', async () => {
    stubGearApi({ items: [PEDALES, AMPLI, SONO, MULTIPRISE] });
    renderGearPage();
    await screen.findByText('Multiprise');
    expect(
      screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent),
    ).toEqual(['To find1', 'Asked of the venue1', 'I have it2']);
    expect(
      within(sectionTitled('I have it'))
        .getAllByRole('button')
        .map((row) => row.textContent),
    ).toEqual(['B', 'Ampli basse', 'C', 'Pédales']);
    expect(screen.getByRole('button', { name: 'All' }).textContent).toBe('All4');
    expect(screen.getByRole('button', { name: 'To find' }).textContent).toBe('1');
  });

  it('keeps one section under its chip, and only what I have under Moi', async () => {
    stubGearApi({ items: [PEDALES, AMPLI, SONO, MULTIPRISE] });
    renderGearPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Asked of the venue' }));
    expect(
      screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent),
    ).toEqual(['Asked of the venue1']);
    fireEvent.click(screen.getByRole('button', { name: 'All' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Only what I have' }));
    expect(screen.getByText('Ampli basse')).toBeTruthy();
    expect(screen.queryByText('Pédales')).toBeNull();
    expect(screen.queryByText('Sono')).toBeNull();
    expect(screen.getByRole('button', { name: 'All' }).textContent).toBe('All1');
  });

  it('moves an item to the venue at a tap on its mark, before the server answers', async () => {
    const writes = stubGearApi({ items: [MULTIPRISE] });
    renderGearPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Change who has Multiprise' }));
    expect(await screen.findByRole('heading', { name: /^Asked of the venue/ })).toBeTruthy();
    await waitFor(() => expect(writes).toHaveLength(1));
    expect(writes[0]).toStrictEqual({
      method: 'PUT',
      path: `/api/gear-items/${CONCERT_ID}/${MULTIPRISE.id}`,
      body: {
        status: 'asked_of_venue',
        memberId: null,
        seen: { status: 'to_find', memberId: null },
      },
    });
  });

  it('puts the item back and says so when the change fails', async () => {
    stubGearApi({ items: [MULTIPRISE], writeStatus: 409 });
    renderGearPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Change who has Multiprise' }));
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.getByRole('heading', { name: /^To find/ })).toBeTruthy();
  });

  it('offers to reuse the latest earlier concert on an empty list, and copies it', async () => {
    const writes = stubGearApi({
      items: [],
      earlierItems: Array.from({ length: 11 }, (_, position) => ({
        ...gearItem(
          position,
          position === 0 ? 'Multiprise' : `Item ${String(position)}`,
          'to_find',
        ),
        id: `earlier-${String(position)}`,
        sessionId: EARLIER_CONCERT_ID,
      })),
    });
    renderGearPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Reuse Akanaboum · 11' }));
    expect(await screen.findByText('Multiprise')).toBeTruthy();
    await waitFor(() => expect(writes).toHaveLength(1));
    expect(writes).toEqual([
      {
        method: 'POST',
        path: `/api/gear-items/${CONCERT_ID}/copy`,
        body: {
          fromSessionId: EARLIER_CONCERT_ID,
          copies: Array.from({ length: 11 }, (_, position) => ({
            itemId: `earlier-${String(position)}`,
            id: expect.any(String),
          })),
        },
      },
    ]);
  });

  it('offers no reuse when no earlier concert holds gear', async () => {
    stubGearApi({ items: [] });
    renderGearPage();
    expect(await screen.findByText('No gear listed for this concert yet.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Reuse/ })).toBeNull();
  });

  it('adds an item held by nobody yet from the sheet', async () => {
    const writes = stubGearApi({ items: [] });
    renderGearPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Add an item' }));
    const sheet = await screen.findByRole('dialog', { name: 'Add an item' });
    fireEvent.change(within(sheet).getByLabelText('Item'), { target: { value: ' Multiprise ' } });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Add' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(writes[0]).toMatchObject({
      method: 'POST',
      path: `/api/gear-items/${CONCERT_ID}`,
      body: { label: 'Multiprise', status: 'to_find', memberId: null },
    });
  });

  it('adds an item on a channel, which then shows on the Channels tab', async () => {
    const writes = stubGearApi({ items: [] });
    renderGearPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Add an item' }));
    const sheet = await screen.findByRole('dialog', { name: 'Add an item' });
    fireEvent.change(within(sheet).getByLabelText('Item'), { target: { value: 'SM58' } });
    fireEvent.change(readChannelField(sheet), { target: { value: 'lead-voice-mic' } });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Add' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(writes[0]).toMatchObject({
      method: 'POST',
      body: { label: 'SM58', stageObject: 'lead-voice-mic' },
    });
    fireEvent.click(await screen.findByRole('tab', { name: 'Channels' }));
    expect(screen.getByRole('button', { name: /SM58/ })).toBeTruthy();
  });

  it('keeps the sheet and its text open when the item cannot be saved', async () => {
    stubGearApi({ items: [], writeStatus: 400 });
    renderGearPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Add an item' }));
    const sheet = await screen.findByRole('dialog', { name: 'Add an item' });
    fireEvent.change(within(sheet).getByLabelText('Item'), { target: { value: 'Multiprise' } });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Add' }));
    expect(await screen.findByText('The server refused a change.')).toBeTruthy();
    expect(within(sheet).getByLabelText('Item')).toHaveProperty('value', 'Multiprise');
  });

  it('keeps the sheet, its text and its message when the first item on a channel is refused', async () => {
    const answer = deferred<Response>();
    stubGearApi({ items: [], writeAnswers: [answer.promise] });
    renderGearPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Add an item' }));
    const sheet = await screen.findByRole('dialog', { name: 'Add an item' });
    fireEvent.change(within(sheet).getByLabelText('Item'), { target: { value: 'SM58' } });
    fireEvent.change(readChannelField(sheet), { target: { value: 'lead-voice-mic' } });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Add' }));
    await waitFor(() => expect(document.querySelector('[data-gear-stage]')).not.toBeNull());
    expect(screen.getByRole('dialog', { name: 'Add an item' })).toBe(sheet);
    answer.resolve(jsonResponse({ error: 'boom' }, 409));
    expect(await screen.findByText('The server refused a change.')).toBeTruthy();
    expect(document.querySelector('[data-gear-stage]')).toBeNull();
    expect(screen.getByRole('dialog', { name: 'Add an item' })).toBe(sheet);
    expect(within(sheet).getByLabelText('Item')).toHaveProperty('value', 'SM58');
    expect(readChannelField(sheet).value).toBe('lead-voice-mic');
  });

  it('edits and deletes an item from a tap on its label', async () => {
    const writes = stubGearApi({ items: [AMPLI] });
    renderGearPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Edit Ampli basse' }));
    const sheet = await screen.findByRole('dialog', { name: 'Edit the item' });
    expect(within(sheet).getByRole('radio', { name: 'Borso has it' })).toHaveProperty(
      'checked',
      true,
    );
    fireEvent.click(within(sheet).getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(screen.queryByText('Ampli basse')).toBeNull());
    expect(writes).toStrictEqual([
      { method: 'DELETE', path: `/api/gear-items/${CONCERT_ID}/${AMPLI.id}`, body: null },
    ]);
  });

  it('shows the missing session notice for a practice, which holds no gear', async () => {
    stubGearApi({ items: [], kind: 'practice' });
    await renderSettledGearPage();
    expect(screen.getByText('This session cannot be found.')).toBeTruthy();
  });

  describe('with gear placed on the stage', () => {
    const MIC = {
      ...gearItem(0, 'Micro voix', 'have', BORSO.id),
      stageObject: 'lead-voice-mic',
      model: 'Micro dynamique',
      placement: 'Au centre',
      note: 'Tester le larsen',
    } as const;
    const CABLE = { ...gearItem(1, 'XLR 3', 'to_find'), stageObject: 'cable-3' } as const;
    const CONSOLE = {
      ...gearItem(2, 'Console', 'asked_of_venue'),
      stageObject: 'console',
      isInstalled: true,
      note: 'La piste 5 est HS',
    } as const;
    const LIGHTS = {
      ...gearItem(3, 'Lumières', 'asked_of_venue'),
      stageObject: 'stage-lights',
    } as const;
    const STAGED = [MIC, CABLE, CONSOLE, LIGHTS];

    beforeEach(() => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined);
      vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
    });
    afterEach(() => {
      vi.unstubAllGlobals();
      vi.restoreAllMocks();
    });

    it('counts what is installed per holder, without what is fixed to the venue', async () => {
      stubGearApi({ items: STAGED });
      renderGearPage();
      await screen.findByRole('button', { name: 'Borso: 0 installed out of 1' });
      expect(screen.getByRole('button', { name: 'Cosyn: 0 installed out of 0' })).toBeTruthy();
      expect(
        screen.getByRole('button', { name: 'Punk Paradise: 1 installed out of 1' }),
      ).toBeTruthy();
      expect(screen.getByRole('button', { name: 'Nobody: 0 installed out of 1' })).toBeTruthy();
      expect(readShownRows()).toEqual(['Show Micro voix', 'Show XLR 3', 'Show Console']);
    });

    it('leaves the notch of a phone on its side out of the width of the list', async () => {
      stubGearApi({ items: STAGED });
      renderGearPage();
      const row = await screen.findByRole('button', { name: 'Show Micro voix' });
      expect(row.closest('[class*="stage-landscape:grid-cols-"]')?.className).toContain(
        'calc(20rem+env(safe-area-inset-right))',
      );
    });

    it('gives the stage its own tab on a phone, so the list never sits under it', async () => {
      stubPhoneScreen();
      stubGearApi({ items: STAGED });
      renderGearPage();
      const stageTab = await screen.findByRole('tab', { name: 'Stage' });
      expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual([
        'Stage',
        'Gear',
        'Channels',
      ]);
      expect(stageTab.getAttribute('aria-selected')).toBe('true');
      expect(screen.queryAllByRole('button', { name: /^Show / })).toEqual([]);
      expect(document.querySelector('[data-fits-screen]')).toBeNull();

      fireEvent.click(screen.getByRole('tab', { name: 'Gear' }));
      expect(readShownRows()).toEqual(['Show Micro voix', 'Show XLR 3', 'Show Console']);
      const lockedScreen = document.querySelector('[data-fits-screen]');
      expect(lockedScreen).not.toBeNull();
      expect(lockedScreen?.querySelector('ul')?.className).toContain(LOCKED_LIST_CLASS);

      fireEvent.click(screen.getByRole('tab', { name: 'Channels' }));
      expect(document.querySelector('[data-fits-screen] ul')?.className).toContain(
        LOCKED_LIST_CLASS,
      );
    });

    it('filters by holder and hides what is installed', async () => {
      stubGearApi({ items: STAGED });
      renderGearPage();
      const venue = await screen.findByRole('button', { name: /^Punk Paradise: / });
      fireEvent.click(venue);
      expect(readShownRows()).toEqual(['Show Console']);
      fireEvent.click(screen.getByRole('button', { name: 'Hide installed' }));
      expect(screen.getByText('Nothing to show.')).toBeTruthy();
      fireEvent.click(venue);
      expect(readShownRows()).toEqual(['Show Micro voix', 'Show XLR 3']);
    });

    it('shows every item again once the member it filters by has left', async () => {
      stubGearApi({ items: STAGED });
      const queryClient = createIsolatedQueryClient();
      renderGearPage(queryClient);
      fireEvent.click(await screen.findByRole('button', { name: /^Cosyn: / }));
      expect(screen.getByText('Nothing to show.')).toBeTruthy();
      act(() => seedBandList(queryClient, 'members', [BORSO]));
      await waitFor(() =>
        expect(readShownRows()).toEqual(['Show Micro voix', 'Show XLR 3', 'Show Console']),
      );
    });

    it('writes who has an item and whether it is installed, each on its own', async () => {
      const writes = stubGearApi({ items: STAGED });
      renderGearPage();
      fireEvent.change(await screen.findByRole('combobox', { name: 'Who has XLR 3' }), {
        target: { value: COSYN.id },
      });
      await waitFor(() => expect(writes).toHaveLength(1));
      fireEvent.click(screen.getByRole('checkbox', { name: 'Micro voix: installed' }));
      await waitFor(() => expect(writes).toHaveLength(2));
      expect(writes.map((write) => [write.method, write.path, write.body])).toEqual([
        [
          'PUT',
          `/api/gear-items/${CONCERT_ID}/${CABLE.id}`,
          { status: 'have', memberId: COSYN.id, seen: { status: 'to_find', memberId: null } },
        ],
        [
          'PUT',
          `/api/gear-items/${CONCERT_ID}/${MIC.id}`,
          { isInstalled: true, seen: { isInstalled: false } },
        ],
      ]);
    });

    it('opens the card of an item, walks to what it is connected to, and comes back', async () => {
      stubGearApi({ items: STAGED });
      renderGearPage();
      fireEvent.click(await screen.findByRole('button', { name: 'Show Micro voix' }));
      const card = screen.getByRole('article', { name: 'Micro voix' });
      expect(within(card).getByText('Channel 3')).toBeTruthy();
      expect(within(card).getByText('Au centre')).toBeTruthy();
      expect(within(card).getByText('Tester le larsen')).toBeTruthy();
      fireEvent.click(within(card).getByRole('button', { name: /XLR 3/ }));
      const cable = screen.getByRole('article', { name: 'XLR 3' });
      expect(within(cable).getByText(/^About \d+ m, with no slack$/)).toBeTruthy();
      fireEvent.click(within(cable).getByRole('button', { name: 'The whole list' }));
      expect(readShownRows()).toHaveLength(3);
    });

    it('keeps the card beside the stage on a wide page, its links the one list that scrolls', async () => {
      stubGearApi({ items: STAGED });
      renderGearPage();
      fireEvent.click(await screen.findByRole('button', { name: 'Show Console' }));
      expect(screen.queryByRole('dialog')).toBeNull();
      const card = screen.getByRole('article', { name: 'Console' });
      const scrolling = card.parentElement?.querySelectorAll('[class*="overflow-y-auto"]');
      expect([...(scrolling ?? [])].map((list) => list.tagName)).toEqual(['UL']);
      expect(card.parentElement?.className).toContain('max-h-');
    });

    it('writes from the card, and opens the edit sheet', async () => {
      const writes = stubGearApi({ items: STAGED });
      renderGearPage();
      fireEvent.click(await screen.findByRole('button', { name: 'Show Micro voix' }));
      fireEvent.change(screen.getByRole('combobox', { name: 'Who has Micro voix' }), {
        target: { value: 'asked_of_venue' },
      });
      await waitFor(() => expect(writes).toHaveLength(1));
      fireEvent.click(screen.getByRole('checkbox', { name: 'Micro voix: installed' }));
      await waitFor(() => expect(writes).toHaveLength(2));
      expect(writes.map((write) => write.body)).toEqual([
        {
          status: 'asked_of_venue',
          memberId: null,
          seen: { status: 'have', memberId: MIC.memberId },
        },
        { isInstalled: true, seen: { isInstalled: false } },
      ]);
      fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
      expect(await screen.findByRole('dialog', { name: 'Edit the item' })).toBeTruthy();
    });

    it('offers no channel another item holds, and keeps the edited item its own', async () => {
      stubGearApi({ items: STAGED });
      renderGearPage();
      const consoleSheet = await openEditSheet('Console');
      expect(listChannelOptions(consoleSheet)).not.toContain('3 · Lead vocal mic');
      fireEvent.click(within(consoleSheet).getByRole('button', { name: 'Close' }));
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
      fireEvent.click(screen.getByRole('button', { name: 'The whole list' }));
      const micSheet = await openEditSheet('Micro voix');
      expect(listChannelOptions(micSheet)).toContain('3 · Lead vocal mic');
      expect(readChannelField(micSheet).value).toBe('lead-voice-mic');
    });

    it('saves an item off the patch without moving it when the channel is left alone', async () => {
      const writes = stubGearApi({ items: STAGED });
      renderGearPage();
      const sheet = await openEditSheet('Console');
      expect(readChannelField(sheet).value).toBe('none');
      fireEvent.change(within(sheet).getByLabelText('Item'), { target: { value: 'Mixer' } });
      fireEvent.click(within(sheet).getByRole('button', { name: 'Save' }));
      await waitFor(() => expect(writes).toHaveLength(1));
      expect(writes[0]?.body).toStrictEqual({ label: 'Mixer', seen: { label: 'Console' } });
    });

    it('leaves a sheet opened since alone when the save of a closed one ends', async () => {
      const answer = deferred<Response>();
      const writes = stubGearApi({
        items: STAGED,
        writeAnswers: [answer.promise],
      });
      renderGearPage();
      const saved = await openEditSheet('Console');
      fireEvent.change(within(saved).getByLabelText('Item'), { target: { value: 'Mixer' } });
      fireEvent.click(within(saved).getByRole('button', { name: 'Save' }));
      await waitFor(() => expect(writes).toHaveLength(1));
      fireEvent.click(within(saved).getByRole('button', { name: 'Close' }));
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
      fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
      const typing = await screen.findByRole('dialog', { name: 'Edit the item' });
      answer.resolve(jsonResponse({ item: STAGED[0] }, 201));
      await flushTasks();
      await flushTasks();
      expect(typing.isConnected).toBe(true);
    });

    it('clears the place of an item taken off its channel', async () => {
      const writes = stubGearApi({ items: STAGED });
      renderGearPage();
      const sheet = await openEditSheet('Micro voix');
      fireEvent.change(readChannelField(sheet), { target: { value: 'none' } });
      fireEvent.click(within(sheet).getByRole('button', { name: 'Save' }));
      await waitFor(() => expect(writes).toHaveLength(1));
      expect(writes[0]?.body).toMatchObject({ stageObject: null });
    });

    it('says in the sheet that the only item on a channel could not be deleted', async () => {
      const answer = deferred<Response>();
      stubGearApi({ items: [MIC], writeAnswers: [answer.promise] });
      renderGearPage();
      const sheet = await openEditSheet('Micro voix');
      fireEvent.click(within(sheet).getByRole('button', { name: 'Delete' }));
      await waitFor(() => expect(document.querySelector('[data-gear-stage]')).toBeNull());
      answer.resolve(jsonResponse({ error: 'boom' }, 409));
      expect(await screen.findByText('The server refused a change.')).toBeTruthy();
      expect(screen.getByRole('dialog', { name: 'Edit the item' })).toBe(sheet);
    });

    it('lists the channels without the stage, each opening its item on the stage', async () => {
      stubGearApi({ items: STAGED });
      renderGearPage();
      fireEvent.click(await screen.findByRole('tab', { name: 'Channels' }));
      expect(screen.getByText('La piste 5 est HS')).toBeTruthy();
      expect(screen.queryByRole('region', { name: 'Stage in 3D' })).toBeNull();
      fireEvent.click(screen.getByRole('button', { name: /Micro voix/ }));
      expect(screen.getByRole('article', { name: 'Micro voix' })).toBeTruthy();
      expect(screen.getByRole('region', { name: 'Stage in 3D' })).toBeTruthy();
      fireEvent.click(screen.getByRole('button', { name: 'The whole list' }));
      expect(screen.getByRole('tab', { name: 'Gear', selected: true })).toBeTruthy();
    });

    it('copies the channels as plain text, and says so', async () => {
      const writeText = vi.fn().mockResolvedValue(undefined);
      Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
      stubGearApi({ items: STAGED });
      renderGearPage();
      fireEvent.click(await screen.findByRole('tab', { name: 'Channels' }));
      fireEvent.click(screen.getByRole('button', { name: 'Copy the channels' }));
      expect(await screen.findByText('Channels copied.')).toBeTruthy();
      expect(writeText).toHaveBeenCalledWith(
        expect.stringMatching(
          /^Channels · Concert · .+ · Punk Paradise\nLa piste 5 est HS\n\n3 · Micro voix \(Micro dynamique\)$/,
        ),
      );
    });

    it('says the browser refused the copy', async () => {
      const writeText = vi.fn().mockRejectedValue(new Error('denied'));
      Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
      stubGearApi({ items: STAGED });
      renderGearPage();
      fireEvent.click(await screen.findByRole('tab', { name: 'Channels' }));
      fireEvent.click(screen.getByRole('button', { name: 'Copy the channels' }));
      expect(await screen.findByText('The browser refused to copy.')).toBeTruthy();
    });

    it('keeps a second change on screen while the first one answers', async () => {
      const answers = [deferred<Response>(), deferred<Response>()];
      const writes = stubGearApi({
        items: STAGED,
        writeAnswers: answers.map((answer) => answer.promise),
      });
      renderGearPage();
      fireEvent.change(await screen.findByRole('combobox', { name: 'Who has XLR 3' }), {
        target: { value: COSYN.id },
      });
      tick('XLR 3');
      await waitFor(() => expect(isTicked('XLR 3')).toBe(true));
      answers[0]?.resolve(jsonResponse({ item: { ...CABLE, status: 'have', memberId: COSYN.id } }));
      await waitFor(() => expect(writes).toHaveLength(2));
      expect(isTicked('XLR 3')).toBe(true);
    });

    it('takes back the write that failed alone, and says so', async () => {
      const answers = [deferred<Response>(), deferred<Response>()];
      const writes = stubGearApi({
        items: STAGED,
        writeAnswers: answers.map((answer) => answer.promise),
      });
      renderGearPage();
      await screen.findByRole('checkbox', { name: 'Micro voix: installed' });
      tick('Micro voix');
      tick('XLR 3');
      await waitFor(() => expect(isTicked('XLR 3')).toBe(true));
      answers[0]?.resolve(jsonResponse({ error: 'boom' }, 409));
      expect(await screen.findByRole('alert')).toBeTruthy();
      await waitFor(() => expect(writes).toHaveLength(2));
      expect([isTicked('Micro voix'), isTicked('XLR 3')]).toEqual([false, true]);
    });

    it('says no channel is set, and offers no copy, when nothing on stage takes a channel', async () => {
      stubGearApi({ items: [LIGHTS] });
      renderGearPage();
      fireEvent.click(await screen.findByRole('tab', { name: 'Channels' }));
      expect(screen.getByText('No channel is set for this concert yet.')).toBeTruthy();
      expect(screen.queryByRole('button', { name: 'Copy the channels' })).toBeNull();
    });

    it('keeps the list when the device cannot draw the stage', async () => {
      stubGearApi({ items: STAGED });
      renderGearPage();
      expect(
        await screen.findByText('This device cannot draw the stage in 3D. The list works.'),
      ).toBeTruthy();
      fireEvent.click(screen.getByRole('button', { name: 'Names' }));
      expect(screen.getByRole('button', { name: 'Names' }).getAttribute('aria-pressed')).toBe(
        'false',
      );
      expect(readShownRows()).toHaveLength(3);
      expect(screen.queryByRole('button', { name: 'Full screen' })).toBeNull();
    });
  });
});
