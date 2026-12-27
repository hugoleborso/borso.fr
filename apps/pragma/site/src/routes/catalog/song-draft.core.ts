/** @Feature songs */

import { z } from 'zod';
import { DEFAULT_SONG_ORIGIN, SONG_ORIGINS, type SongOrigin } from '@domain/song-origin.core';
import { isDurationTyped, resolveEstimatedDuration } from '@domain/source-track.core';
import {
  listSavedSourceTracks,
  NO_SOURCE_TRACKS,
  type SourceTracksDraft,
} from '../../components/organisms/source-tracks-field.core';
import {
  cardsFromCharts,
  chartsFromCards,
  type SongChart,
  type SongChartCardDraft,
  songChartSchema,
  BLANK_CHART_CARD,
} from './song-chart-cards.core';
import type { SongExternalLinkValue } from '../../components/organisms/SongExternalLinks';
import { SONG_STATUSES, type SongStatus } from '@domain/song-status.core';

export const linkProviders = ['spotify', 'deezer', 'youtube', 'other'] as const;

export const SONG_ORIGIN_LABEL_KEY = {
  cover: 'catalog.originCover',
  original: 'catalog.originOriginal',
} as const satisfies Record<SongOrigin, string>;

export const SONG_STATUS_LABEL_KEY = {
  idea: 'catalog.statusIdea',
  to_play: 'catalog.statusToPlay',
  wip: 'catalog.statusWip',
  rehearsed: 'catalog.statusRehearsed',
  concert_ready: 'catalog.statusConcertReady',
} as const satisfies Record<SongStatus, string>;

export const linkSchema = z.object({
  url: z.string(),
  provider: z.enum(linkProviders),
  comment: z.string().default(''),
});

export const sourceTrackSchema = z.object({
  deezerTrackId: z.string(),
  deezerAlbumId: z.string().nullable(),
  title: z.string(),
  artist: z.string(),
  durationSeconds: z.number().nullable(),
  isrcs: z.array(z.string()),
});

export const songSchema = z.object({
  id: z.guid(),
  title: z.string(),
  artist: z.string(),
  status: z.enum(SONG_STATUSES),
  origin: z.enum(SONG_ORIGINS).default(DEFAULT_SONG_ORIGIN),
  tonalityStart: z.string().nullable(),
  tonalityEnd: z.string().nullable(),
  baseEnergy: z.number().nullable(),
  links: z.array(linkSchema).default([]),
  charts: z.array(songChartSchema),
  deezerTrackId: z.string().nullable().default(null),
  deezerAlbumId: z.string().nullable().default(null),
  spotifyTrackId: z.string().nullable().default(null),
  album: z.string().nullable().default(null),
  durationSeconds: z.number().nullable().default(null),
  isrcs: z.array(z.string()).default([]),
  sourceTracks: z.array(sourceTrackSchema).default([]),
  tags: z.array(z.string()).default([]),
  structureNotes: z.string().default(''),
  gimmickNotes: z.string().default(''),
  notes: z.string().default(''),
  defaultLineup: z.record(z.string(), z.array(z.string())).default({}),
});
export const singleSongSchema = z.object({ song: songSchema });

export type Song = z.infer<typeof songSchema>;

export interface SongDraftState extends SourceTracksDraft {
  title: string;
  artist: string;
  status: SongStatus;
  origin: SongOrigin;
  tonalityStart: string;
  tonalityEnd: string;
  baseEnergy: number | null;
  charts: readonly SongChartCardDraft[];
  links: SongExternalLinkValue[];
  deezerTrackId: string | null;
  deezerAlbumId: string | null;
  spotifyTrackId: string | null;
  album: string;
  isrcs: string[];
  tags: string[];
  structureNotes: string;
  gimmickNotes: string;
  notes: string;
  defaultLineup: Record<string, string[]>;
  seenSong: Song | null;
}

export const BLANK_SONG_DRAFT: SongDraftState = {
  title: '',
  artist: '',
  status: 'idea',
  origin: DEFAULT_SONG_ORIGIN,
  tonalityStart: '',
  tonalityEnd: '',
  baseEnergy: null,
  charts: [BLANK_CHART_CARD],
  links: [],
  deezerTrackId: null,
  deezerAlbumId: null,
  spotifyTrackId: null,
  album: '',
  ...NO_SOURCE_TRACKS,
  isrcs: [],
  tags: [],
  structureNotes: '',
  gimmickNotes: '',
  notes: '',
  defaultLineup: {},
  seenSong: null,
};

export function songFromApi(song: Song): SongDraftState {
  const { sourceTracks } = song;
  return {
    sourceTracks,
    isDurationTyped: isDurationTyped(song.durationSeconds, sourceTracks),
    title: song.title,
    artist: song.artist,
    status: song.status,
    origin: song.origin,
    tonalityStart: song.tonalityStart ?? '',
    tonalityEnd: song.tonalityEnd ?? '',
    baseEnergy: song.baseEnergy,
    charts: cardsFromCharts(song.charts),
    links: song.links,
    deezerTrackId: song.deezerTrackId,
    deezerAlbumId: song.deezerAlbumId,
    spotifyTrackId: song.spotifyTrackId,
    album: song.album ?? '',
    durationSeconds: resolveEstimatedDuration(song.durationSeconds, sourceTracks),
    isrcs: song.isrcs,
    tags: song.tags,
    structureNotes: song.structureNotes,
    gimmickNotes: song.gimmickNotes,
    notes: song.notes,
    defaultLineup: song.defaultLineup,
    seenSong: song,
  };
}

export function chartsFromDraft(draft: SongDraftState): SongChart[] {
  return chartsFromCards(draft.charts);
}

// @FollowsBlueprint core-form-schema
export function payloadFromDraft(draft: SongDraftState) {
  const titleTrimmed = draft.title.trim();
  if (titleTrimmed.length === 0) return null;
  const albumTrimmed = draft.album.trim();
  const isSummed = draft.sourceTracks.length > 0 && !draft.isDurationTyped;
  return {
    title: titleTrimmed,
    artist: draft.artist.trim(),
    status: draft.status,
    origin: draft.origin,
    tonalityStart: draft.tonalityStart.trim().length === 0 ? null : draft.tonalityStart.trim(),
    tonalityEnd: draft.tonalityEnd.trim().length === 0 ? null : draft.tonalityEnd.trim(),
    baseEnergy: draft.baseEnergy,
    charts: chartsFromDraft(draft),
    links: draft.links,
    deezerTrackId: draft.deezerTrackId,
    deezerAlbumId: draft.deezerAlbumId,
    spotifyTrackId: draft.spotifyTrackId,
    album: albumTrimmed.length === 0 ? null : albumTrimmed,
    durationSeconds: isSummed ? null : draft.durationSeconds,
    isrcs: draft.isrcs,
    sourceTracks: listSavedSourceTracks(draft.sourceTracks),
    tags: draft.tags,
    structureNotes: draft.structureNotes,
    gimmickNotes: draft.gimmickNotes,
    notes: draft.notes,
    defaultLineup: draft.defaultLineup,
  };
}

export function detectProvider(url: string): SongExternalLinkValue['provider'] {
  const lower = url.toLowerCase();
  if (lower.includes('spotify.com')) return 'spotify';
  if (lower.includes('deezer.com')) return 'deezer';
  if (lower.includes('youtube.com') || lower.includes('youtu.be')) return 'youtube';
  return 'other';
}

export interface ExternalSongPick {
  readonly deezerTrackId: string;
  readonly deezerAlbumId: string | null;
  readonly title: string;
  readonly artist: string;
  readonly album: string | null;
  readonly durationSeconds: number | null;
  readonly isrcs: readonly string[];
}

export function applyExternalPickToDraft(
  draft: SongDraftState,
  hit: ExternalSongPick,
): SongDraftState {
  return {
    ...applyExternalIdentityToDraft(draft, hit),
    title: hit.title,
    artist: hit.artist,
  };
}

export function applyExternalIdentityToDraft(
  draft: SongDraftState,
  hit: ExternalSongPick,
): SongDraftState {
  return {
    ...draft,
    ...NO_SOURCE_TRACKS,
    deezerTrackId: hit.deezerTrackId,
    deezerAlbumId: hit.deezerAlbumId,
    spotifyTrackId: null,
    album: hit.album ?? '',
    durationSeconds: hit.durationSeconds,
    isrcs: [...hit.isrcs],
  };
}

// @FollowsBlueprint core-view-projection
export function applySourceTracksToDraft(
  draft: SongDraftState,
  { sourceTracks, durationSeconds, isDurationTyped: isTyped }: SourceTracksDraft,
): SongDraftState {
  const written = { ...draft, sourceTracks, durationSeconds, isDurationTyped: isTyped };
  if (sourceTracks.length === 0) return written;
  return {
    ...written,
    deezerTrackId: null,
    deezerAlbumId: null,
    spotifyTrackId: null,
    album: '',
    isrcs: [],
  };
}

type SongPayload = NonNullable<ReturnType<typeof payloadFromDraft>>;

export type SongChange = Partial<SongPayload> & {
  seen: Record<string, unknown>;
  sourceTracksSeen: string[] | undefined;
};

// @FollowsBlueprint core-projection
export function describeSongChange(body: SongPayload, seenSong: Song): SongChange | null {
  const seenBody: Record<string, unknown> = payloadFromDraft(songFromApi(seenSong)) ?? {};
  const changed = Object.entries(body).filter(
    ([field, value]) => JSON.stringify(value) !== JSON.stringify(seenBody[field]),
  );
  if (changed.length === 0) return null;
  const seenRow: Record<string, unknown> = seenSong;
  const seen = Object.fromEntries(
    changed.flatMap(([field]) => (field === 'sourceTracks' ? [] : [[field, seenRow[field]]])),
  );
  const isListChanged = changed.some(([field]) => field === 'sourceTracks');
  return {
    ...Object.fromEntries(changed),
    seen,
    sourceTracksSeen: isListChanged
      ? seenSong.sourceTracks.map((track) => track.deezerTrackId)
      : undefined,
  };
}
