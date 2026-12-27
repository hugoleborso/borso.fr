// @vitest-environment jsdom
import { FailureNotice } from './FailureNotice';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { JSX } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '../../i18n/i18n.setup';
import { BandProvider } from '../../lib/band/band-provider.test-utils';
import { listWrites, stubBand, whenBandIsRead } from '../../lib/band/band-start.test-utils';
import {
  createIsolatedQueryClient,
  deferred,
  type FetchStub,
  jsonResponse,
} from '../../lib/queries/queries.test-utils';
import { reportEntryNoteSaveFailed } from '../../observability/error-reporting.adapter';
import { recordProductEvent } from '../../observability/product-event.adapter';
import { SetlistEntrySheet, type SetlistEntrySheetProps } from './SetlistEntrySheet';

vi.mock('../../observability/error-reporting.adapter', () => ({
  reportEntryNoteSaveFailed: vi.fn(),
  reportStreaksReadFailed: vi.fn(),
}));

vi.mock('../../observability/product-event.adapter', () => ({
  recordProductEvent: vi.fn(),
}));

const SAVE_PAUSE_MS = 600;

function chordProChart(text: string, instrumentIds: string[]) {
  return { kind: 'chordpro' as const, text, instrumentIds, label: null };
}

function buildProps(overrides: Partial<SetlistEntrySheetProps> = {}): SetlistEntrySheetProps {
  return {
    setlistId: 'setlist-1',
    entry: {
      id: 'entry-1',
      songId: 'song-1',
      keyOverride: null,
      capo: null,
      energy: null,
      notes: '',
      lineupOverride: null,
    },
    song: {
      title: 'Superstition',
      sourceTracks: [],
      artist: 'Stevie Wonder',
      deezerAlbumId: null,
      durationSeconds: 245,
      baseEnergy: 3,
      defaultLineup: { tom: ['bass'] },
      charts: [],
    },
    position: 2,
    songCount: 20,
    members: [
      { id: 'tom', firstName: 'Tom', color: '#3d8b8b' },
      { id: 'lea', firstName: 'Léa', color: '#e07a5f' },
    ],
    instruments: [
      { id: 'bass', name: 'Bass', icon: 'bass', position: 1 },
      { id: 'guitar', name: 'Guitar', icon: 'guitar', position: 2 },
    ],
    focus: 'info',
    signedInMember: { memberId: 'tom' },
    onSave: async () => ({}),
    onUpdate: () => undefined,
    onSaveSongLineup: () => undefined,
    onRecordTake: () => undefined,
    onClose: () => undefined,
    ...overrides,
  };
}

const LISTS = {
  '/api/setlists/entries': {
    entries: [{ ...buildProps().entry, setlistId: 'setlist-1', position: 0 }],
  },
};

async function renderSheet(props: SetlistEntrySheetProps) {
  const client = createIsolatedQueryClient();
  const drawSheet = (isOpen: boolean): JSX.Element => (
    <BandProvider isSendingChanges client={client}>
      <FailureNotice />
      <MemoryRouter>{isOpen ? <SetlistEntrySheet {...props} /> : null}</MemoryRouter>
    </BandProvider>
  );
  const view = render(drawSheet(true));
  await whenBandIsRead(client);
  return { removeSheet: () => view.rerender(drawSheet(false)) };
}

// @FollowsBlueprint test-component-render
describe('the entry sheet', () => {
  let server: FetchStub = stubBand({});

  function answerNotes(...answers: readonly Response[]): void {
    const queued = [...answers];
    server.restore();
    server = stubBand(LISTS, async () => queued.shift() ?? jsonResponse({ entry: {} }));
  }

  beforeEach(() => answerNotes());

  async function readSentNotes(): Promise<readonly unknown[]> {
    const writes = server.calls.filter((request) => request.method !== 'GET');
    return await Promise.all(
      writes.map(async (request): Promise<unknown> => await request.clone().json()),
    );
  }

  afterEach(() => {
    cleanup();
    server.restore();
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  it('names the song, its length and its place in the setlist, and opens the song', async () => {
    await renderSheet(buildProps());
    expect(screen.getByText('Stevie Wonder · 4:05')).toBeTruthy();
    expect(screen.getByText('Song 2 of 20 · tonight only')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Open the song' }).getAttribute('href')).toBe(
      '/catalog/song-1',
    );
  });

  it('writes a title past 40 characters whole and smaller, so the chart fits under it', async () => {
    const title = "Don't Stop Believin' (version acoustique longue)";
    const props = buildProps();
    await renderSheet({ ...props, song: { ...props.song, title } });
    const heading = screen.getByRole('heading', { name: new RegExp('version acoustique longue') });
    expect(within(heading).getByTitle(title).textContent).toBe(title);
    expect(heading.classList.contains('text-body')).toBe(true);
    cleanup();
    await renderSheet(props);
    const shortHeading = screen.getByRole('heading', { name: /Superstition/ });
    expect(shortHeading.classList.contains('text-title')).toBe(true);
  });

  it('opens on the Info tab without focusing a text field, so no keyboard opens', async () => {
    await renderSheet(buildProps());
    expect(screen.getByRole('tab', { name: 'Info' }).getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(screen.getByRole('tabpanel'));
  });

  it('shows the same tabs as the song page, with the chart and the takes', async () => {
    await renderSheet(buildProps());
    expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual([
      'Info',
      'Lineup',
      'Chords',
      'Takes',
    ]);
    fireEvent.click(screen.getByRole('tab', { name: 'Chords' }));
    expect(screen.getByText('No chord chart for this song yet.')).toBeTruthy();
    expect(screen.queryByRole('textbox', { name: 'Notes' })).toBeNull();
  });

  it('opens the Chords tab on the chart for the instrument the entry lineup gives the member', async () => {
    const props = buildProps();
    await renderSheet({
      ...props,
      entry: { ...props.entry, lineupOverride: { tom: ['guitar'] } },
      song: {
        ...props.song,
        charts: [
          chordProChart('{title: Bass line}', ['bass']),
          chordProChart('{title: Guitar riff}', ['guitar']),
        ],
      },
    });
    fireEvent.click(screen.getByRole('tab', { name: 'Chords' }));
    expect(screen.getByRole('tab', { name: 'Guitar' }).getAttribute('aria-selected')).toBe('true');
    expect(screen.getByText('Guitar riff')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Read it all: Chord chart' }));
    const viewer = screen.getByRole('dialog', { name: 'Chord chart' });
    expect(within(viewer).getByText('Guitar riff').closest('[data-text-viewer]')).not.toBeNull();
  });

  it('opens on the Lineup tab, focused on the lineup, when opened from the Lineup grid', async () => {
    await renderSheet(buildProps({ focus: 'lineup' }));
    expect(screen.getByRole('tab', { name: 'Lineup' }).getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Bass');
  });

  it('pins the heading of the lineup, so the members alone scroll', async () => {
    await renderSheet(buildProps({ focus: 'lineup' }));
    const heading = screen.getByRole('heading', { name: 'Lineup tonight' });
    expect(heading.parentElement?.classList.contains('sticky')).toBe(true);
    expect(heading.parentElement?.classList.contains('top-0')).toBe(true);
  });

  it('saves the note after a pause and says so', async () => {
    await renderSheet(buildProps());
    vi.useFakeTimers();
    fireEvent.change(screen.getByRole('textbox', { name: 'Notes' }), {
      target: { value: 'Finir sur le refrain' },
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(SAVE_PAUSE_MS);
    });
    expect(await readSentNotes()).toEqual([{ notes: 'Finir sur le refrain', seen: { notes: '' } }]);
    expect(screen.getByText('Saved')).toBeTruthy();
    expect(recordProductEvent).toHaveBeenCalledExactlyOnceWith('entry_note_saved');
  });

  it('keeps the text, says Not saved and retries when a save fails', async () => {
    answerNotes(jsonResponse({ error: 'invalid' }, 422));
    await renderSheet(buildProps());
    const notes = screen.getByRole('textbox', { name: 'Notes' });
    fireEvent.change(notes, { target: { value: 'Tempo' } });
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    await waitFor(() => {
      expect(screen.getByText('Not saved')).toBeTruthy();
    });
    expect(reportEntryNoteSaveFailed).toHaveBeenCalledWith('setlist-1');
    expect(screen.getByDisplayValue('Tempo')).toBe(notes);
    expect(screen.queryByText('The change could not be saved. Try again.')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await screen.findByText('Saved');
    expect(await readSentNotes()).toEqual([
      { notes: 'Tempo', seen: { notes: '' } },
      { notes: 'Tempo', seen: { notes: '' } },
    ]);
  });

  it('leaves the refusal of a note to the notice once the sheet is gone', async () => {
    const answer = deferred<Response>();
    server.restore();
    server = stubBand(LISTS, () => answer.promise);
    const { removeSheet } = await renderSheet(buildProps());
    fireEvent.change(screen.getByRole('textbox', { name: 'Notes' }), {
      target: { value: 'Tempo' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    await waitFor(() => {
      expect(listWrites(server)).toHaveLength(1);
    });
    removeSheet();
    answer.resolve(jsonResponse({ error: 'invalid' }, 422));
    expect((await screen.findByRole('alert')).textContent).toContain(
      'The server refused a change.',
    );
  });

  it('saves the full note when closed before the pause ends', async () => {
    const onClose = vi.fn();
    await renderSheet(buildProps({ onClose }));
    const notes = screen.getByRole('textbox', { name: 'Notes' });
    fireEvent.change(notes, { target: { value: 'F' } });
    fireEvent.change(notes, { target: { value: 'Finir sur le refrain' } });
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    await waitFor(async () => {
      expect(await readSentNotes()).toEqual([
        { notes: 'Finir sur le refrain', seen: { notes: '' } },
      ]);
    });
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('saves the key and capo, and clears them when emptied', async () => {
    const onSave = vi.fn(async () => ({}));
    await renderSheet(
      buildProps({ onSave, entry: { ...buildProps().entry, keyOverride: 'G', capo: 1 } }),
    );
    fireEvent.change(screen.getByRole('textbox', { name: 'Key' }), { target: { value: '' } });
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Capo' }), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onSave).toHaveBeenCalledWith('entry-1', {
      keyOverride: null,
      seen: { keyOverride: 'G' },
    });
    expect(onSave).toHaveBeenCalledWith('entry-1', { capo: null, seen: { capo: 1 } });
  });

  it('sends a refused key once, though the sheet closes after it', async () => {
    const onSave = vi.fn(async () => await Promise.reject(new Error('refused')));
    await renderSheet(buildProps({ onSave }));
    vi.useFakeTimers();
    fireEvent.change(screen.getByRole('textbox', { name: 'Key' }), { target: { value: 'Dm' } });
    await act(async () => await vi.advanceTimersByTimeAsync(SAVE_PAUSE_MS));
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onSave).toHaveBeenCalledExactlyOnceWith('entry-1', {
      keyOverride: 'Dm',
      seen: { keyOverride: null },
    });
  });

  it('changes tonight’s lineup inline and resets it to the song’s lineup', async () => {
    const onUpdate = vi.fn();
    await renderSheet(
      buildProps({
        focus: 'lineup',
        onUpdate,
      }),
    );
    const leaChips = screen.getByRole('group', { name: 'Léa — Instruments' });
    fireEvent.click(Array.from(leaChips.querySelectorAll('button'))[1] ?? leaChips);
    expect(onUpdate).toHaveBeenCalledWith('entry-1', {
      lineupOverride: { tom: ['bass'], lea: ['guitar'] },
      seen: 'as-shown',
    });
    expect(screen.queryByRole('button', { name: "Use the song's lineup" })).toBeNull();
  });

  it('marks a member changed tonight and offers the song’s lineup back', async () => {
    const onUpdate = vi.fn();
    await renderSheet(
      buildProps({
        focus: 'lineup',
        onUpdate,
        entry: { ...buildProps().entry, lineupOverride: { tom: ['guitar'] } },
      }),
    );
    expect(screen.getByText('Changed tonight')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: "Use the song's lineup" }));
    expect(onUpdate).toHaveBeenCalledWith('entry-1', { lineupOverride: null, seen: 'as-shown' });
  });

  it('gives a song with no lineup its first lineup as the song’s own', async () => {
    const onSaveSongLineup = vi.fn();
    await renderSheet(
      buildProps({
        focus: 'lineup',
        onSaveSongLineup,
        song: { ...buildProps().song, defaultLineup: {} },
      }),
    );
    const tomChips = screen.getByRole('group', { name: 'Tom — Instruments' });
    fireEvent.click(Array.from(tomChips.querySelectorAll('button'))[0] ?? tomChips);
    expect(onSaveSongLineup).toHaveBeenCalledWith({ tom: ['bass'], lea: [] });
  });

  it('keeps building the song’s lineup on every tap once its first instrument is saved', async () => {
    const onSaveSongLineup = vi.fn();
    const onUpdate = vi.fn();
    const props = buildProps({
      focus: 'lineup',
      onSaveSongLineup,
      onUpdate,
      song: { ...buildProps().song, defaultLineup: {} },
    });
    const client = createIsolatedQueryClient();
    const showSheet = (song: SetlistEntrySheetProps['song']): JSX.Element => (
      <BandProvider client={client}>
        <MemoryRouter>
          <SetlistEntrySheet {...props} song={song} />
        </MemoryRouter>
      </BandProvider>
    );
    const view = render(showSheet(props.song));
    await whenBandIsRead(client);
    view.rerender(showSheet({ ...props.song, defaultLineup: { tom: ['bass'], lea: [] } }));
    const leaChips = screen.getByRole('group', { name: 'Léa — Instruments' });
    fireEvent.click(Array.from(leaChips.querySelectorAll('button'))[1] ?? leaChips);
    expect(onSaveSongLineup).toHaveBeenCalledWith({ tom: ['bass'], lea: ['guitar'] });
    const tomChips = screen.getByRole('group', { name: 'Tom — Instruments' });
    fireEvent.click(Array.from(tomChips.querySelectorAll('button'))[0] ?? tomChips);
    expect(onSaveSongLineup).toHaveBeenLastCalledWith({});
    expect(onUpdate).not.toHaveBeenCalled();
  });

  it('moves a leftover entry lineup into the song’s lineup when the song has none', async () => {
    const onSaveSongLineup = vi.fn();
    const onUpdate = vi.fn();
    await renderSheet(
      buildProps({
        focus: 'lineup',
        onSaveSongLineup,
        onUpdate,
        song: { ...buildProps().song, defaultLineup: {} },
        entry: { ...buildProps().entry, lineupOverride: { tom: ['guitar'] } },
      }),
    );
    const leaChips = screen.getByRole('group', { name: 'Léa — Instruments' });
    fireEvent.click(Array.from(leaChips.querySelectorAll('button'))[0] ?? leaChips);
    expect(onSaveSongLineup).toHaveBeenCalledWith({ tom: ['guitar'], lea: ['bass'] });
    expect(onUpdate).toHaveBeenCalledWith('entry-1', { lineupOverride: null, seen: 'as-shown' });
  });

  it('clears the override when the last instrument is taken off', async () => {
    const onUpdate = vi.fn();
    await renderSheet(
      buildProps({
        focus: 'lineup',
        onUpdate,
      }),
    );
    const tomChips = screen.getByRole('group', { name: 'Tom — Instruments' });
    fireEvent.click(Array.from(tomChips.querySelectorAll('button'))[0] ?? tomChips);
    expect(onUpdate).toHaveBeenCalledWith('entry-1', { lineupOverride: null, seen: 'as-shown' });
  });

  it('records a take after saving, without opening a second sheet itself', async () => {
    const onRecordTake = vi.fn();
    await renderSheet(buildProps({ onRecordTake }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Notes' }), {
      target: { value: 'Tempo' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Record a take' }));
    await waitFor(async () => {
      expect(await readSentNotes()).toEqual([{ notes: 'Tempo', seen: { notes: '' } }]);
    });
    expect(onRecordTake).toHaveBeenCalledOnce();
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
  });

  it('offers tonight’s energy level on the Info tab', async () => {
    await renderSheet(buildProps());
    expect(screen.getByRole('slider', { name: 'Energy' })).toBeTruthy();
  });
});
