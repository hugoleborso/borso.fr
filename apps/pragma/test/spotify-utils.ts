import type { SpotifyOptions } from '../api/src/spotify/spotify-access.service';

export const FAKE_CREDENTIALS = { clientId: 'client-1', clientSecret: 'client-secret-1' };
export const FAKE_REDIRECT_URI = 'https://pragma-music.fr/api/spotify/callback';

const LIFETIME_IN_SECONDS = 3_600;
const PLAYLIST_PATH = /^\/v1\/playlists\/([^/]+)(\/items)?$/;
const ISRC_QUERY_PREFIX = 'isrc:';

type Answer = Response | Promise<Response>;

export interface PlaylistCall {
  readonly method: string;
  readonly pathname: string;
}

export interface FakeSpotifyAnswers {
  readonly exchange: () => Answer;
  readonly refresh: (refreshToken: string) => Answer;
  readonly profile: () => Answer;
  readonly search: (isrc: string) => Answer;
  readonly refusePlaylistCall: (call: PlaylistCall) => Response | null | Promise<Response | null>;
}

export interface FakePlaylist {
  name: string;
  uris: string[];
  readonly isPublic: boolean;
}

interface PlaylistBody {
  readonly name?: string;
  readonly public?: boolean;
  readonly uris?: string[];
}

export function answerGrant(accessToken: string, refreshToken?: string): Response {
  return Response.json({
    access_token: accessToken,
    expires_in: LIFETIME_IN_SECONDS,
    ...(refreshToken === undefined ? {} : { refresh_token: refreshToken }),
  });
}

export function answerTracks(...trackIds: string[]): Response {
  return Response.json({ tracks: { items: trackIds.map((id) => ({ id })) } });
}

const WILLING_ANSWERS: FakeSpotifyAnswers = {
  exchange: () => answerGrant('access-1', 'refresh-1'),
  refresh: () => answerGrant('access-refreshed'),
  profile: () => Response.json({ account_id: 'account-1', id: 'user-1', display_name: 'Hugo B.' }),
  search: () => answerTracks('track-1'),
  refusePlaylistCall: () => null,
};

function readTextBody(init: RequestInit): string {
  return typeof init.body === 'string' ? init.body : '';
}

function buildFakePlaylists() {
  const playlists = new Map<string, FakePlaylist>();
  let createdCount = 0;
  const create = (body: PlaylistBody): Response => {
    createdCount += 1;
    const id = `playlist-${String(createdCount)}`;
    playlists.set(id, { name: body.name ?? '', uris: [], isPublic: body.public ?? true });
    return Response.json({ id }, { status: 201 });
  };
  const edit = (call: PlaylistCall, body: PlaylistBody): Response => {
    const [, id = '', items] = PLAYLIST_PATH.exec(call.pathname) ?? [];
    const playlist = playlists.get(id);
    if (playlist === undefined) return Response.json({}, { status: 404 });
    if (items === undefined) {
      playlist.name = body.name ?? playlist.name;
      return new Response(null, { status: 200 });
    }
    playlist.uris = [...(call.method === 'PUT' ? [] : playlist.uris), ...(body.uris ?? [])];
    return Response.json({ snapshot_id: 'snapshot-1' }, { status: 201 });
  };
  const answer = (call: PlaylistCall, body: PlaylistBody): Response =>
    call.pathname === '/v1/me/playlists' ? create(body) : edit(call, body);
  return { playlists, answer };
}

export function buildFakeSpotify(overrides: Partial<FakeSpotifyAnswers> = {}) {
  const answers = { ...WILLING_ANSWERS, ...overrides };
  const calls: string[] = [];
  const { playlists, answer: answerPlaylistCall } = buildFakePlaylists();
  const answerToken = async (form: URLSearchParams): Promise<Response> => {
    const grantType = form.get('grant_type') ?? '';
    calls.push(grantType);
    if (grantType === 'authorization_code') return await answers.exchange();
    if (grantType === 'refresh_token')
      return await answers.refresh(form.get('refresh_token') ?? '');
    return answerGrant('application-access');
  };
  const options: SpotifyOptions = {
    state: { token: null, credentials: FAKE_CREDENTIALS },
    accountState: { held: null },
    fetcher: async (url, init) => {
      const { pathname, searchParams } = new URL(url);
      const { method = 'GET' } = init;
      if (pathname === '/api/token')
        return await answerToken(new URLSearchParams(readTextBody(init)));
      if (method !== 'GET') {
        const call = { method, pathname };
        calls.push(`${method} ${pathname}`);
        const body: PlaylistBody = JSON.parse(readTextBody(init));
        return (await answers.refusePlaylistCall(call)) ?? answerPlaylistCall(call, body);
      }
      calls.push(pathname);
      if (pathname === '/v1/me') return await answers.profile();
      return await answers.search((searchParams.get('q') ?? '').slice(ISRC_QUERY_PREFIX.length));
    },
  };
  return { calls, options, playlists };
}
