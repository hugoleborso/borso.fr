// @vitest-environment jsdom
import { type QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import '../../i18n/i18n.setup';
import { ApiError } from '../../lib/api.client';
import {
  createIsolatedQueryClient,
  jsonResponse,
  stubFetch,
} from '../../lib/queries/queries.test-utils';
import { SONG_CHARTS_MAX } from '@domain/input-limits.core';
import { BLANK_SONG_DRAFT, type SongDraftState } from '../../routes/catalog/song-draft.core';
import {
  BLANK_CHART_CARD,
  type SongChartCardDraft,
} from '../../routes/catalog/song-chart-cards.core';
import type { SongEditSection } from '../../routes/catalog/song-edit-page.core';
import type { TakenDeezerTrack } from '../../lib/queries/song-save-refusal.core';
import { recordProductEvent } from '../../observability/product-event.adapter';
import type { ChartUploadResult } from './chart-upload.hook';
import { SongEditForm } from './SongEditForm';

vi.mock('../../observability/product-event.adapter', () => ({
  recordProductEvent: vi.fn(),
}));

const pendingUploads = vi.hoisted(() => {
  const resolvers: ((result: ChartUploadResult | null) => void)[] = [];
  return { resolvers };
});
vi.mock('./chart-upload.hook', () => ({
  useChartUpload: () => ({
    isBusy: false,
    failure: null,
    clearFailure: () => undefined,
    upload: () =>
      new Promise<ChartUploadResult | null>((resolve) => {
        pendingUploads.resolvers.push(resolve);
      }),
  }),
}));

function finishUpload(objectKey: string): void {
  pendingUploads.resolvers.shift()?.({ kind: 'image', objectKey });
}

const PHOTO = new File(['photo'], 'chart.png', { type: 'image/png' });

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean;
}
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const HOLDER_ID = '0b6f1f5e-3c56-4b8e-9d63-0f5b4b1f2a10';

const TAKEN_TRACK: TakenDeezerTrack = {
  songId: HOLDER_ID,
  songTitle: 'Get Lucky',
  error: new ApiError(409, 'update 409', null),
};

const MEMBERS = [
  { id: 'member-lea', name: 'Léa', color: '#aa3355' },
  { id: 'member-hugo', name: 'Hugo', color: '#3355aa' },
];
const INSTRUMENTS = [
  { id: 'bass', name: 'Bass', icon: 'bass' },
  { id: 'voice', name: 'Voice', icon: 'mic-vocal' },
] as const;

const LINKS: SongDraftState['links'] = [
  { url: 'https://www.youtube.com/watch?v=5NV6Rdv1a3I', provider: 'youtube', comment: '' },
];

const DEEZER_TRACK_ID = '67238735';
const PAST_THE_TYPING_PAUSE = { timeout: 4_000 };
const HIT = {
  deezerTrackId: '92720046',
  title: 'Thunderstruck',
  artist: 'AC/DC',
  album: 'The Razors Edge',
  deezerAlbumId: null,
  durationSeconds: 292,
  durationLabel: '4:52',
  titleVersion: null,
  isrcs: [],
};

interface RenderOptions {
  readonly section?: SongEditSection;
  readonly onSubmit?: (value: SongDraftState) => Promise<void>;
  readonly charts?: readonly SongChartCardDraft[];
  readonly title?: string;
}

function songEditForm(
  client: QueryClient,
  takenTrack: TakenDeezerTrack | null,
  section: SongEditSection,
  onSubmit: (value: SongDraftState) => Promise<void>,
  charts: readonly SongChartCardDraft[] = BLANK_SONG_DRAFT.charts,
  title = 'Slow Burn',
): JSX.Element {
  return (
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <SongEditForm
          isNew
          songId={undefined}
          defaultValues={{
            ...BLANK_SONG_DRAFT,
            title,
            charts,
            links: LINKS,
            deezerTrackId: DEEZER_TRACK_ID,
          }}
          section={section}
          members={MEMBERS}
          instruments={INSTRUMENTS}
          onSectionChange={vi.fn()}
          onSubmit={onSubmit}
          onDelete={vi.fn()}
          newLinkUrl=""
          setNewLinkUrl={vi.fn()}
          takenTrack={takenTrack}
        />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

function renderForm(
  takenTrack: TakenDeezerTrack | null,
  options: RenderOptions = {},
): (section: SongEditSection) => void {
  const client = createIsolatedQueryClient();
  const onSubmit = options.onSubmit ?? vi.fn();
  const view = render(
    songEditForm(
      client,
      takenTrack,
      options.section ?? 'identity',
      onSubmit,
      options.charts,
      options.title,
    ),
  );
  return (section) =>
    view.rerender(
      songEditForm(client, takenTrack, section, onSubmit, options.charts, options.title),
    );
}

// @FollowsBlueprint test-component-render
describe('SongEditForm', () => {
  afterEach(() => {
    cleanup();
    pendingUploads.resolvers.length = 0;
  });

  it('names the song already holding the Deezer track, with a link to it', () => {
    renderForm(TAKEN_TRACK);

    const alert = screen.getByRole('alert');
    expect(alert.textContent).toContain(
      'This Deezer track already belongs to another song in the catalog:',
    );
    expect(within(alert).getByRole('link', { name: 'Get Lucky' }).getAttribute('href')).toBe(
      `/catalog/${HOLDER_ID}`,
    );
  });

  it('shows a refused save in the pinned header, beside the Save button', () => {
    renderForm(TAKEN_TRACK);

    const header = screen.getByRole('banner');
    expect(within(header).getByRole('alert')).toBeDefined();
    expect(within(header).getByRole('button', { name: 'Save' })).toBeDefined();
    expect(within(header).queryByRole('textbox')).toBeNull();
  });

  it('keeps one Save in the header and one tab per group of fields', () => {
    renderForm(null);

    expect(screen.getAllByRole('button', { name: 'Save' })).toHaveLength(1);
    expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual([
      'Identity',
      'Links',
      'Music',
      'Chords',
      'Notes',
      'Lineup',
    ]);
  });

  it('lists each link on one row in its own tab, with a delete button and no player', () => {
    const showSection = renderForm(null);
    expect(screen.queryByRole('listitem')).toBeNull();

    showSection('links');

    const row = screen.getByRole('listitem');
    expect(within(row).getByText('YouTube')).toBeDefined();
    expect(within(row).getByRole('button', { name: 'Delete' })).toBeDefined();
    expect(document.querySelector('iframe')).toBeNull();
  });

  it('shows the Deezer track in the Links tab and in no other', () => {
    const showSection = renderForm(null);
    for (const section of ['identity', 'music', 'chords', 'notes', 'lineup'] as const) {
      showSection(section);
      expect(screen.queryByText(DEEZER_TRACK_ID)).toBeNull();
    }

    showSection('links');

    expect(screen.getByText('Deezer track ID').parentElement?.textContent).toContain(
      DEEZER_TRACK_ID,
    );
  });

  it('keeps an unsaved value across tabs and saves the lineup with the rest of the song', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn<(value: SongDraftState) => Promise<void>>().mockResolvedValue();
    const showSection = renderForm(null, { onSubmit });

    await user.clear(screen.getByLabelText('Artist'));
    await user.type(screen.getByLabelText('Artist'), 'The Embers');
    showSection('lineup');
    await user.click(
      within(screen.getByRole('group', { name: 'Léa — Instruments' })).getByRole('button', {
        name: 'Bass',
      }),
    );
    showSection('identity');
    expect(screen.getByLabelText('Artist')).toHaveProperty('value', 'The Embers');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(onSubmit).toHaveBeenCalledOnce());
    expect(onSubmit.mock.calls[0]?.[0]).toMatchObject({
      title: 'Slow Burn',
      artist: 'The Embers',
      defaultLineup: { 'member-lea': ['bass'] },
    });
  });

  it('keeps a track picked for the song when another tab opens', async () => {
    const stub = stubFetch(() => Promise.resolve(jsonResponse({ hits: [HIT] })));
    const showSection = renderForm(null);
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'thunder' } });
    fireEvent.click(
      await screen.findByRole('button', { name: /Thunderstruck/ }, PAST_THE_TYPING_PAUSE),
    );

    showSection('links');

    expect(screen.getByText(HIT.deezerTrackId)).toBeDefined();
    expect(screen.queryByText(DEEZER_TRACK_ID)).toBeNull();
    stub.restore();
  });

  it('drops the typed search and its text together when another tab opens', async () => {
    const stub = stubFetch(() => Promise.resolve(jsonResponse({ hits: [HIT] })));
    vi.useFakeTimers();
    try {
      const showSection = renderForm(null);
      fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'thunder' } });
      showSection('links');
      await act(() => vi.advanceTimersByTimeAsync(PAST_THE_TYPING_PAUSE.timeout));
      showSection('identity');
      await act(() => vi.advanceTimersByTimeAsync(PAST_THE_TYPING_PAUSE.timeout));
      expect(screen.getByRole('searchbox')).toHaveProperty('value', '');
      expect(stub.calls).toEqual([]);
    } finally {
      vi.useRealTimers();
      stub.restore();
    }
  });

  it('gives the song a source track in place of its own track, and its search back after', async () => {
    const user = userEvent.setup();
    const stub = stubFetch(() => Promise.resolve(jsonResponse({ hits: [HIT] })));
    const onSubmit = vi.fn<(value: SongDraftState) => Promise<void>>().mockResolvedValue();
    const showSection = renderForm(null, { onSubmit });
    await user.click(screen.getByRole('button', { name: 'Add' }));
    fireEvent.change(within(screen.getByRole('dialog')).getByRole('searchbox'), {
      target: { value: 'thunder' },
    });
    fireEvent.click(
      await screen.findByRole('button', { name: /Thunderstruck/ }, PAST_THE_TYPING_PAUSE),
    );
    await user.click(screen.getByRole('button', { name: 'Close' }));

    expect(screen.queryByRole('searchbox')).toBeNull();
    showSection('links');
    expect(screen.queryByText('Deezer metadata')).toBeNull();
    showSection('identity');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledOnce());
    expect(onSubmit.mock.calls[0]?.[0]).toMatchObject({
      title: 'Slow Burn',
      deezerTrackId: null,
      durationSeconds: 292,
      isDurationTyped: false,
      sourceTracks: [{ deezerTrackId: HIT.deezerTrackId, title: 'Thunderstruck' }],
    });

    await user.click(screen.getByRole('button', { name: 'Remove Thunderstruck' }));
    expect(screen.getByRole('searchbox')).toBeDefined();
    stub.restore();
  });

  it('turns pasted chords above lyrics into a preview in the viewer, with no ChordPro typed', async () => {
    const user = userEvent.setup();
    vi.spyOn(navigator.clipboard, 'readText').mockResolvedValue('Am     G\nHello there');
    renderForm(null, { section: 'chords' });

    await user.click(screen.getByRole('button', { name: 'Paste text' }));

    const textBox = await screen.findByLabelText('Chords and lyrics');
    expect(textBox).toHaveProperty('value', 'Am     G\nHello there');
    expect(recordProductEvent).toHaveBeenCalledExactlyOnceWith('chord_chart_added', {
      source: 'paste',
      converted: true,
    });
    await user.click(screen.getByRole('button', { name: 'Preview' }));
    const viewer = await screen.findByRole('dialog', { name: 'Chord chart' });
    expect(viewer.querySelector('[data-text-viewer]')?.textContent).toContain('Hello there');
    expect(screen.queryByRole('radio')).toBeNull();
  });

  it('offers paste in words, photo and PDF as named icons, and no Deezer track field', () => {
    renderForm(null, { section: 'chords' });

    expect(screen.getByRole('button', { name: 'Paste text' }).textContent).toBe('Paste text');
    for (const name of ['Photo', 'PDF', 'Add a chart']) {
      const action = screen.getByRole('button', { name });
      expect(action.textContent).toBe('');
      expect(action.getAttribute('title')).toBe(name);
    }
    expect(screen.queryByLabelText('Deezer track ID')).toBeNull();
  });

  it('adds a chart, picks two instruments, moves it up and saves the charts in that order', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn<(value: SongDraftState) => Promise<void>>().mockResolvedValue();
    const readText = vi.spyOn(navigator.clipboard, 'readText');
    readText.mockResolvedValue('{title: Grid}\n[C]Hello');
    renderForm(null, { section: 'chords', onSubmit });

    await user.click(screen.getByRole('button', { name: 'Paste text' }));
    await user.click(screen.getByRole('button', { name: 'Add a chart' }));
    const second = screen.getByRole('region', { name: 'Chart 2' });
    readText.mockResolvedValue('{title: Solo}\n[G]Riff');
    await user.click(within(second).getByRole('button', { name: 'Paste text' }));
    await user.click(within(second).getByRole('button', { name: 'Bass' }));
    await user.click(within(second).getByRole('button', { name: 'Voice' }));
    await user.type(within(second).getByLabelText('Label (optional)'), 'Solo');
    await user.click(within(second).getByRole('button', { name: 'Move up' }));
    expect(screen.getAllByRole('region')).toHaveLength(1);
    expect(
      within(screen.getByRole('region', { name: 'Chart 1' })).getByRole('button', {
        name: 'Move up',
      }),
    ).toHaveProperty('disabled', true);
    await user.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(onSubmit).toHaveBeenCalledOnce());
    expect(onSubmit.mock.calls[0]?.[0].charts).toEqual([
      {
        ...BLANK_CHART_CARD,
        cardId: expect.any(String),
        kind: 'chordpro',
        chordproText: '{title: Solo}\n[G]Riff',
        instrumentIds: ['bass', 'voice'],
        label: 'Solo',
      },
      { ...BLANK_CHART_CARD, kind: 'chordpro', chordproText: '{title: Grid}\n[C]Hello' },
    ]);
  });

  it('keeps a label typed while the photo of its card uploads', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn<(value: SongDraftState) => Promise<void>>().mockResolvedValue();
    renderForm(null, { section: 'chords', onSubmit });

    const card = screen.getByRole('region', { name: 'Chart 1' });
    await user.upload(within(card).getByLabelText('Photo', { selector: 'input' }), PHOTO);
    await user.type(within(card).getByLabelText('Label (optional)'), 'Solo');
    finishUpload('charts/a.png');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(onSubmit).toHaveBeenCalledOnce());
    expect(onSubmit.mock.calls[0]?.[0].charts).toEqual([
      { ...BLANK_CHART_CARD, kind: 'image', imageS3Key: 'charts/a.png', label: 'Solo' },
    ]);
  });

  it('keeps a card removed while its photo uploads removed', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn<(value: SongDraftState) => Promise<void>>().mockResolvedValue();
    const kept = { ...BLANK_CHART_CARD, kind: 'chordpro', chordproText: '[C]Hello' } as const;
    const removed = { ...BLANK_CHART_CARD, cardId: 'chart-1' };
    renderForm(null, { section: 'chords', onSubmit, charts: [kept, removed] });

    await user.click(screen.getByRole('tab', { name: 'Chords 2' }));
    const second = screen.getByRole('region', { name: 'Chart 2' });
    await user.upload(within(second).getByLabelText('Photo', { selector: 'input' }), PHOTO);
    await user.click(within(second).getByRole('button', { name: 'Remove the chart' }));
    finishUpload('charts/a.png');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(onSubmit).toHaveBeenCalledOnce());
    expect(onSubmit.mock.calls[0]?.[0].charts).toEqual([kept]);
  });

  it('fills an empty tonality from a chart pasted into the second card', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn<(value: SongDraftState) => Promise<void>>().mockResolvedValue();
    vi.spyOn(navigator.clipboard, 'readText').mockResolvedValue('[Am]Hello [G]there');
    renderForm(null, { section: 'chords', onSubmit });

    await user.click(screen.getByRole('button', { name: 'Add a chart' }));
    const second = screen.getByRole('region', { name: 'Chart 2' });
    await user.click(within(second).getByRole('button', { name: 'Paste text' }));
    await user.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(onSubmit).toHaveBeenCalledOnce());
    expect(onSubmit.mock.calls[0]?.[0].tonalityStart).toBe('Am');
  });

  it('disables Add a chart at six charts and says the limit', () => {
    const full = Array.from({ length: SONG_CHARTS_MAX }, (_, index) => ({
      ...BLANK_CHART_CARD,
      cardId: String(index),
    }));
    renderForm(null, { section: 'chords', charts: full });

    expect(screen.getByRole('button', { name: 'Add a chart' })).toHaveProperty('disabled', true);
    expect(screen.getByText('Up to 6 charts per song.')).toBeDefined();
  });

  it('says on Save that the title is missing, whichever tab is open', async () => {
    const onSubmit = vi.fn();
    renderForm(null, { section: 'notes', title: '', onSubmit });

    const save = screen.getByRole<HTMLButtonElement>('button', { name: 'Save' });
    fireEvent.click(save);

    await waitFor(() => expect(save.validationMessage).toBe('Give the song a title.'));
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('shows no alert before a save is refused', () => {
    renderForm(null);

    expect(screen.queryByRole('alert')).toBeNull();
  });
});
