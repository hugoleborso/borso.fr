import type { ApiRoot } from '@domain/stale-scope.core';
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

export interface FakeSong {
  readonly id: string;
  readonly title: string;
  readonly notes: string;
}

export const EMPTY_BAND_ANSWERS: Readonly<Record<string, object>> = {
  '/api/sessions': { sessions: [] },
  '/api/setlists': { setlists: [] },
  '/api/setlists/entries': { entries: [] },
  '/api/setlists/breaks': { breaks: [] },
  '/api/setlists/votes': { votes: [] },
  '/api/songs': { songs: [] },
  '/api/transition-comments': { comments: [] },
  '/api/members': { members: [{ id: MEMBER_ID, firstName: 'Anna' }] },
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
  '/api/outreach/template': { subject: '', body: '' },
  '/api/me': { memberId: MEMBER_ID, firstName: 'Anna' },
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
    const body = pathname === '/api/songs' ? { songs: this.songs } : this.answers[pathname];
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
