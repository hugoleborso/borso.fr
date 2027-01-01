import type { ApiRoot } from '@domain/stale-scope.core';
import type { InferResponseType } from 'hono/client';
import { api } from '../api.client';
import type { BandChangeRequests } from './change-runner.setup';

export const MEMBER_ID = 'anna';
const SONGS_ROOT: ApiRoot = 'songs';
const NETWORK_CUT_MESSAGE = 'Failed to fetch';

export const TEST_CHANGES = {
  editSong: {
    written: SONGS_ROOT,
    send: async ({ mutations: [song], options }) =>
      await api.api.songs[':id'].$put(
        { param: { id: song?.key ?? '' }, json: { ...song?.changes } },
        options,
      ),
  },
  deleteSong: {
    written: SONGS_ROOT,
    send: async ({ mutations: [song], options }) =>
      await api.api.songs[':id'].$delete({ param: { id: song?.key ?? '' } }, options),
  },
} satisfies BandChangeRequests;

export interface SentChange {
  readonly method: string;
  readonly id: string;
  readonly body: unknown;
  readonly key: string | null;
  readonly tries: string | null;
  readonly waited: string | null;
}

type SongRow = InferResponseType<typeof api.api.songs.$get>['songs'][number];
type WrittenField = 'id' | 'notes' | 'title';

export type FakeSong = Readonly<Pick<SongRow, WrittenField> & Partial<SongRow>>;

type Members = InferResponseType<typeof api.api.members.$get>;
type Me = InferResponseType<typeof api.api.me.$get>;

const SONG_ROW: Omit<SongRow, WrittenField> = {
  status: 'idea',
  origin: 'cover',
  links: [],
  charts: [],
  defaultLineup: {},
  isrcs: [],
  tags: [],
  sourceTracks: [],
  structureNotes: '',
  gimmickNotes: '',
  album: null,
  artist: 'Radiohead',
  baseEnergy: null,
  createdAt: '2026-12-01T20:00:00.000Z',
  deezerAlbumId: null,
  deezerTrackId: null,
  durationSeconds: null,
  spotifyCheckedAt: null,
  spotifyTrackId: null,
  tonalityEnd: null,
  tonalityStart: null,
};
const ANNA = { firstName: 'Anna', color: '#c026d3', phone: null, email: null } as const;
const MEMBERS: Members = { members: [{ ...ANNA, id: MEMBER_ID, avatarS3Key: null }] };
const MY_ACCOUNT: Me = { ...ANNA, memberId: MEMBER_ID, username: 'anna', calendarFeeds: [] };

export const EMPTY_BAND_ANSWERS: Readonly<Record<string, object>> = {
  '/api/sessions': { sessions: [] },
  '/api/setlists': { setlists: [] },
  '/api/setlists/entries': { entries: [] },
  '/api/setlists/breaks': { breaks: [] },
  '/api/setlists/votes': { votes: [] },
  '/api/songs': { songs: [] },
  '/api/transition-comments': { comments: [] },
  '/api/members': MEMBERS,
  '/api/members/instruments': { memberInstruments: [] },
  '/api/instruments': { instruments: [] },
  '/api/mastery/defaults': { defaults: [] },
  '/api/mastery/overrides': { overrides: [] },
  '/api/mastery/history': { changes: [] },
  '/api/gear-items': { items: [] },
  '/api/tasks': { tasks: [] },
  '/api/compositions': { compositions: [] },
  '/api/sketches/lanes': { lanes: [] },
  '/api/sketches/clips': { clips: [] },
  '/api/inspirations': { inspirations: [] },
  '/api/improvements': { improvements: [] },
  '/api/bars': { bars: [] },
  '/api/band-links': { bandLinks: [] },
  '/api/takes': { takes: [] },
  '/api/takes/comments': { comments: [] },
  '/api/concert-registrations/announcements': { announcements: [] },
  '/api/concert-registrations/fan-wishes': { songIds: [] },
  '/api/outreach/template': { body: null },
  '/api/me': MY_ACCOUNT,
  '/api/streaks': { streaks: [] },
  '/api/studies/overview': { studies: [] },
  '/api/notifications/preferences': { preferences: [] },
  '/api/assistant-grants': { grants: [] },
  '/api/spotify/connection': { status: 'none', accountId: null, accountName: null },
};

export class FakeBandServer {
  answers: Record<string, unknown> = { ...EMPTY_BAND_ANSWERS };
  songs: FakeSong[] = [
    { id: 'song-1', title: 'Creep', notes: '' },
    { id: 'song-2', title: 'Maniac', notes: '' },
  ];
  isCut = false;
  readonly brokenSongs = new Map<string, number>();
  readonly sent: SentChange[] = [];
  readonly reads: Request[] = [];

  readonly answer = async (request: Request): Promise<Response> => {
    if (this.isCut) throw new TypeError(NETWORK_CUT_MESSAGE);
    const { pathname } = new URL(request.url);
    if (request.method !== 'GET') return await this.write(request, pathname);
    this.reads.push(request);
    const songs = this.songs.map((song): SongRow => ({ ...SONG_ROW, ...song }));
    const body = pathname === '/api/songs' ? { songs } : this.answers[pathname];
    return body === undefined
      ? Response.json({ error: 'not-found' }, { status: 404 })
      : this.read(request, body);
  };

  private read(request: Request, body: unknown): Response {
    const text = JSON.stringify(body);
    const etag = `"${encodeURIComponent(text)}"`;
    if (request.headers.get('if-none-match') === etag) return new Response(null, { status: 304 });
    return new Response(text, { headers: { 'content-type': 'application/json', etag } });
  }

  private async write(request: Request, pathname: string): Promise<Response> {
    const id = pathname.split('/').at(-1) ?? '';
    const text = await request.text();
    const body: unknown = text === '' ? null : JSON.parse(text);
    this.sent.push({
      method: request.method,
      id,
      body,
      key: request.headers.get('idempotency-key'),
      tries: request.headers.get('x-pragma-tries'),
      waited: request.headers.get('x-pragma-waited-ms'),
    });
    const broken = this.brokenSongs.get(id);
    if (broken !== undefined) return Response.json({ error: 'broken' }, { status: broken });
    const song = this.songs.find((candidate) => candidate.id === id);
    if (song === undefined) return Response.json({ error: 'not-found' }, { status: 404 });
    if (request.method === 'DELETE') {
      this.songs = this.songs.filter((candidate) => candidate !== song);
      return Response.json({ id, deleted: true });
    }
    const changed = { ...song, ...(typeof body === 'object' ? body : {}) };
    this.songs = this.songs.map((candidate) => (candidate === song ? changed : candidate));
    return Response.json({ song: changed });
  }
}
