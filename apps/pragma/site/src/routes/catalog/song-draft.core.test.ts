import { describe, expect, it } from 'vitest';
import {
  applyExternalPickToDraft,
  applySourceTracksToDraft,
  BLANK_SONG_DRAFT,
  chartsFromDraft,
  describeSongChange,
  detectProvider,
  payloadFromDraft,
  type Song,
  SONG_STATUS_LABEL_KEY,
  type SongDraftState,
  songFromApi,
  songSchema,
} from './song-draft.core';
import { SONG_STATUSES } from '@domain/song-status.core';
import { BLANK_CHART_CARD, type SongChartCardDraft } from './song-chart-cards.core';

const GUITAR_ID = 'instrument-guitar';

const SOURCE_TRACK = {
  deezerTrackId: '92720046',
  deezerAlbumId: '9410086',
  title: 'Thunderstruck',
  artist: 'AC/DC',
  durationSeconds: 292,
  isrcs: ['AUAP09000014'],
};

const API_SONG: Song = {
  sourceTracks: [],
  id: '00000000-0000-4000-8000-000000000000',
  deezerAlbumId: null,
  spotifyTrackId: null,
  title: 'Slow Burn',
  artist: 'The Embers',
  status: 'rehearsed',
  origin: 'original',
  tonalityStart: 'Am',
  tonalityEnd: 'C',
  baseEnergy: 6,
  links: [{ url: 'https://open.spotify.com/x', provider: 'spotify', comment: '' }],
  charts: [{ kind: 'chordpro', text: '[C]Hello', instrumentIds: [], label: null }],
  deezerTrackId: 'deezerTrackId-1',
  album: 'Embers',
  durationSeconds: 210,
  isrcs: ['ISRC1'],
  tags: ['rock'],
  structureNotes: 'intro ×4',
  gimmickNotes: 'break avant le dernier refrain',
  notes: '',
  defaultLineup: { 'member-1': ['bass'] },
};

// @FollowsBlueprint test-pure-unit
describe('songSchema', () => {
  it('accepts a song from the API', () => {
    expect(songSchema.safeParse(API_SONG).success).toBe(true);
  });

  it('defaults the optional collections', () => {
    const song = songSchema.parse({
      id: API_SONG.id,
      title: 'X',
      artist: '',
      status: 'idea',
      tonalityStart: null,
      tonalityEnd: null,
      baseEnergy: null,
      charts: [],
    });
    expect(song).toMatchObject({
      links: [],
      isrcs: [],
      tags: [],
      sourceTracks: [],
      deezerTrackId: null,
      album: null,
    });
  });
});

describe('SONG_STATUS_LABEL_KEY', () => {
  it('carries a translation key for every status', () => {
    expect(Object.keys(SONG_STATUS_LABEL_KEY)).toEqual([...SONG_STATUSES]);
  });
});

describe('songFromApi', () => {
  it('maps a ChordPro song into the draft', () => {
    expect(songFromApi(API_SONG)).toEqual({
      title: 'Slow Burn',
      artist: 'The Embers',
      origin: 'original',
      deezerAlbumId: null,
      spotifyTrackId: null,
      status: 'rehearsed',
      tonalityStart: 'Am',
      tonalityEnd: 'C',
      baseEnergy: 6,
      charts: [{ ...BLANK_CHART_CARD, kind: 'chordpro', chordproText: '[C]Hello' }],
      links: API_SONG.links,
      deezerTrackId: 'deezerTrackId-1',
      album: 'Embers',
      durationSeconds: 210,
      sourceTracks: [],
      isDurationTyped: false,
      isrcs: ['ISRC1'],
      tags: ['rock'],
      structureNotes: 'intro ×4',
      gimmickNotes: 'break avant le dernier refrain',
      notes: '',
      defaultLineup: { 'member-1': ['bass'] },
      seenSong: API_SONG,
    });
  });

  it.each([
    { stored: 330, shown: 330, isDurationTyped: true },
    { stored: 292, shown: 292, isDurationTyped: false },
    { stored: null, shown: 292, isDurationTyped: false },
  ])(
    'opens on $shown seconds for a source track of 292 and a stored $stored',
    ({ stored, shown, isDurationTyped }) => {
      const song = { ...API_SONG, durationSeconds: stored, sourceTracks: [SOURCE_TRACK] };
      expect(songFromApi(song)).toMatchObject({
        sourceTracks: [SOURCE_TRACK],
        durationSeconds: shown,
        isDurationTyped,
      });
    },
  );

  it('maps each chart into its own card, keeping its instruments and label', () => {
    const draft = songFromApi({
      ...API_SONG,
      charts: [
        { kind: 'pdf', s3Key: 'charts/a.pdf', instrumentIds: [GUITAR_ID], label: 'Solo' },
        { kind: 'image', s3Key: 'charts/a.png', instrumentIds: [], label: null },
      ],
    });
    expect(draft.charts).toEqual([
      {
        ...BLANK_CHART_CARD,
        kind: 'pdf',
        pdfS3Key: 'charts/a.pdf',
        instrumentIds: [GUITAR_ID],
        label: 'Solo',
      },
      { ...BLANK_CHART_CARD, cardId: 'chart-1', kind: 'image', imageS3Key: 'charts/a.png' },
    ]);
  });

  it('turns every absent value into its blank form value', () => {
    const draft = songFromApi({
      ...API_SONG,
      tonalityStart: null,
      tonalityEnd: null,
      baseEnergy: null,
      charts: [],
      album: null,
    });
    expect(draft).toMatchObject({
      tonalityStart: '',
      tonalityEnd: '',
      baseEnergy: null,
      charts: [BLANK_CHART_CARD],
      album: '',
    });
  });
});

function draftWith(...cards: SongChartCardDraft[]): SongDraftState {
  return { ...BLANK_SONG_DRAFT, charts: cards };
}

const CHORDPRO_CARD: SongChartCardDraft = {
  ...BLANK_CHART_CARD,
  kind: 'chordpro',
  chordproText: '[C]',
};

describe('chartsFromDraft', () => {
  it('drops a card with no kind chosen', () => {
    expect(chartsFromDraft(BLANK_SONG_DRAFT)).toEqual([]);
  });

  it('builds a ChordPro chart with its instruments and its label trimmed, as the optimistic caches show it before the API answers', () => {
    expect(
      chartsFromDraft(draftWith({ ...CHORDPRO_CARD, instrumentIds: [GUITAR_ID], label: ' Solo ' })),
    ).toEqual([{ kind: 'chordpro', text: '[C]', instrumentIds: [GUITAR_ID], label: 'Solo' }]);
  });

  it('saves pasted chords above lyrics as ChordPro', () => {
    expect(chartsFromDraft(draftWith({ ...CHORDPRO_CARD, chordproText: 'C\nHello' }))).toEqual([
      { kind: 'chordpro', text: '[C]Hello', instrumentIds: [], label: null },
    ]);
  });

  it('builds a pdf chart and an image chart', () => {
    expect(
      chartsFromDraft(
        draftWith(
          { ...BLANK_CHART_CARD, kind: 'pdf', pdfS3Key: 'a.pdf' },
          { ...BLANK_CHART_CARD, kind: 'image', imageS3Key: 'a.png' },
        ),
      ),
    ).toEqual([
      { kind: 'pdf', s3Key: 'a.pdf', instrumentIds: [], label: null },
      { kind: 'image', s3Key: 'a.png', instrumentIds: [], label: null },
    ]);
  });

  it('drops a card whose text or file was emptied', () => {
    expect(
      chartsFromDraft(
        draftWith(
          { ...CHORDPRO_CARD, chordproText: '' },
          { ...BLANK_CHART_CARD, kind: 'pdf' },
          { ...BLANK_CHART_CARD, kind: 'image' },
        ),
      ),
    ).toEqual([]);
  });
});

describe('payloadFromDraft', () => {
  const filled: SongDraftState = {
    ...BLANK_SONG_DRAFT,
    title: '  Slow Burn  ',
    artist: '  The Embers ',
    status: 'wip',
    tonalityStart: ' Am ',
    tonalityEnd: ' C ',
    baseEnergy: 7,
    album: '  Embers ',
  };

  it('refuses a draft with a blank title', () => {
    expect(payloadFromDraft({ ...filled, title: '   ' })).toBeNull();
  });

  it('trims every text field and keeps the energy', () => {
    expect(payloadFromDraft(filled)).toEqual({
      title: 'Slow Burn',
      artist: 'The Embers',
      status: 'wip',
      origin: 'cover',
      tonalityStart: 'Am',
      tonalityEnd: 'C',
      baseEnergy: 7,
      charts: [],
      links: [],
      deezerTrackId: null,
      deezerAlbumId: null,
      spotifyTrackId: null,
      album: 'Embers',
      durationSeconds: null,
      isrcs: [],
      sourceTracks: [],
      structureNotes: '',
      gimmickNotes: '',
      notes: '',
      tags: [],
      defaultLineup: {},
    });
  });

  it('carries the source tracks in order with the duration of the form', () => {
    const second = { ...SOURCE_TRACK, deezerTrackId: '3135556' };
    expect(
      payloadFromDraft({
        ...filled,
        sourceTracks: [second, SOURCE_TRACK],
        durationSeconds: 330,
        isDurationTyped: true,
      }),
    ).toMatchObject({ sourceTracks: [second, SOURCE_TRACK], durationSeconds: 330 });
  });

  it('reads whitespace-only optional fields as blank', () => {
    expect(
      payloadFromDraft({
        ...filled,
        tonalityStart: '   ',
        tonalityEnd: '   ',
      }),
    ).toMatchObject({ tonalityStart: null, tonalityEnd: null });
  });

  it('maps every blank optional field to null', () => {
    expect(payloadFromDraft({ ...BLANK_SONG_DRAFT, title: 'X' })).toMatchObject({
      tonalityStart: null,
      tonalityEnd: null,
      baseEnergy: null,
      album: null,
    });
  });
});

describe('detectProvider', () => {
  it('recognises Spotify', () => {
    expect(detectProvider('https://OPEN.SPOTIFY.com/track/1')).toBe('spotify');
  });

  it('recognises Deezer', () => {
    expect(detectProvider('https://www.deezer.com/track/1')).toBe('deezer');
  });

  it('recognises both YouTube hosts', () => {
    expect(detectProvider('https://www.youtube.com/watch?v=1')).toBe('youtube');
    expect(detectProvider('https://youtu.be/1')).toBe('youtube');
  });

  it('falls back to other', () => {
    expect(detectProvider('https://example.com/track')).toBe('other');
  });
});

describe('applyExternalPickToDraft', () => {
  it('overwrites the metadata fields and leaves the rest of the draft alone', () => {
    const draft: SongDraftState = {
      ...BLANK_SONG_DRAFT,
      status: 'rehearsed',
      tonalityStart: 'Am',
      tags: ['kept'],
      spotifyTrackId: 'stale-from-the-previous-track',
      durationSeconds: 330,
      isDurationTyped: true,
    };
    expect(
      applyExternalPickToDraft(draft, {
        deezerTrackId: 'track-2',
        deezerAlbumId: 'album-2',
        title: 'Lightning',
        artist: 'Volt',
        album: null,
        durationSeconds: 180,
        isrcs: ['ISRC2'],
      }),
    ).toEqual({
      ...draft,
      title: 'Lightning',
      artist: 'Volt',
      deezerTrackId: 'track-2',
      deezerAlbumId: 'album-2',
      spotifyTrackId: null,
      album: '',
      durationSeconds: 180,
      isDurationTyped: false,
      isrcs: ['ISRC2'],
      tags: ['kept'],
    });
  });
});

// @FollowsBlueprint test-pure-unit
describe('applySourceTracksToDraft', () => {
  const linked: SongDraftState = {
    ...BLANK_SONG_DRAFT,
    title: 'Pragma Struck',
    deezerTrackId: 'track-1',
    deezerAlbumId: 'album-1',
    spotifyTrackId: 'spotify-1',
    album: 'Embers',
    durationSeconds: 180,
    isrcs: ['ISRC1'],
  };
  const sources = { sourceTracks: [SOURCE_TRACK], durationSeconds: 292, isDurationTyped: false };

  it('removes everything the song had of its own Deezer track', () => {
    expect(applySourceTracksToDraft(linked, sources)).toEqual({
      ...BLANK_SONG_DRAFT,
      title: 'Pragma Struck',
      ...sources,
    });
  });

  it('removes nothing with an empty list', () => {
    const none = { sourceTracks: [], durationSeconds: null, isDurationTyped: false };
    expect(applySourceTracksToDraft(linked, none)).toEqual({ ...linked, ...none });
  });
});

function saveAfter(seen: Song, change: (draft: SongDraftState) => SongDraftState) {
  const body = payloadFromDraft(change(songFromApi(seen)));
  if (body === null) throw new Error('the draft has no title');
  return describeSongChange(body, seen);
}

function typeSeconds(durationSeconds: number | null) {
  return (draft: SongDraftState): SongDraftState => ({
    ...draft,
    durationSeconds: durationSeconds ?? 400,
    isDurationTyped: durationSeconds !== null,
  });
}

function seenOf({ sourceTracks: _sourceTracks, ...seen }: Song) {
  return seen;
}

describe('what a save of the song form names', () => {
  const second = { ...SOURCE_TRACK, deezerTrackId: '2100', durationSeconds: 108 };
  const mashup = {
    ...API_SONG,
    deezerTrackId: null,
    album: null,
    isrcs: [],
    sourceTracks: [SOURCE_TRACK, second],
  };
  const summed = { ...mashup, durationSeconds: 400 };
  const typed = { ...mashup, durationSeconds: 330 };

  const removeSecond = (draft: SongDraftState): SongDraftState =>
    applySourceTracksToDraft(draft, {
      sourceTracks: [SOURCE_TRACK],
      durationSeconds: draft.isDurationTyped ? draft.durationSeconds : 292,
      isDurationTyped: draft.isDurationTyped,
    });
  it('never names a sum the form computed, in a new song or in a change', () => {
    const created = payloadFromDraft({ ...songFromApi(summed), seenSong: null });
    expect(created).toMatchObject({ durationSeconds: null, sourceTracks: mashup.sourceTracks });
    expect(payloadFromDraft(songFromApi(typed))).toMatchObject({ durationSeconds: 330 });
    expect(payloadFromDraft(songFromApi(API_SONG))).toMatchObject({ durationSeconds: 210 });
  });

  it('names every field of a save over a song kept with no title', () => {
    const untitled = { ...API_SONG, title: ' ' };
    const body = payloadFromDraft(songFromApi(API_SONG));
    if (body === null) throw new Error('the draft has no title');
    const change = describeSongChange(body, untitled);
    expect(Object.keys(change ?? {}).toSorted()).toEqual(
      [...Object.keys(body), 'seen', 'sourceTracksSeen'].toSorted(),
    );
    expect(change?.seen).toMatchObject({ title: ' ', artist: API_SONG.artist });
  });

  it('names no duration when a member who typed none removes a source track', () => {
    expect(saveAfter(summed, removeSecond)).toEqual({
      sourceTracks: [SOURCE_TRACK],
      sourceTracksSeen: [SOURCE_TRACK.deezerTrackId, second.deezerTrackId],
      seen: seenOf(summed),
    });
    expect(saveAfter(typed, removeSecond)).toEqual({
      sourceTracks: [SOURCE_TRACK],
      sourceTracksSeen: [SOURCE_TRACK.deezerTrackId, second.deezerTrackId],
      seen: seenOf(typed),
    });
  });

  it('names the duration a member typed with the one they saw, even when they type the sum itself', () => {
    expect(saveAfter(summed, typeSeconds(330))).toEqual({
      durationSeconds: 330,
      sourceTracksSeen: ['92720046', '2100'],
      seen: seenOf(summed),
    });
    expect(saveAfter(summed, typeSeconds(400))).toEqual({
      durationSeconds: 400,
      sourceTracksSeen: ['92720046', '2100'],
      seen: seenOf(summed),
    });
    expect(saveAfter(typed, typeSeconds(null))).toEqual({
      durationSeconds: null,
      sourceTracksSeen: ['92720046', '2100'],
      seen: seenOf(typed),
    });
  });

  it('names only the fields the member changed in the form, with what the form showed of each', () => {
    const renamed = saveAfter(API_SONG, (draft) => ({ ...draft, artist: ' Volt ', album: '' }));
    expect(renamed).toEqual({
      artist: 'Volt',
      album: null,
      sourceTracksSeen: [],
      seen: seenOf(API_SONG),
    });
    expect(saveAfter(API_SONG, (draft) => draft)).toBeNull();
    expect(
      saveAfter(summed, (draft) => ({ ...removeSecond(draft), artist: 'Volt' })),
    ).toMatchObject({
      artist: 'Volt',
      sourceTracksSeen: [SOURCE_TRACK.deezerTrackId, second.deezerTrackId],
      seen: { artist: 'The Embers' },
    });
  });
});
