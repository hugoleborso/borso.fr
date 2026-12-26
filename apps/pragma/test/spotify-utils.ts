import type { SpotifyOptions } from '../api/src/spotify/spotify-access.service';

export const FAKE_CREDENTIALS = { clientId: 'client-1', clientSecret: 'client-secret-1' };
export const FAKE_REDIRECT_URI = 'https://pragma-music.fr/api/spotify/callback';

const LIFETIME_IN_SECONDS = 3_600;

export interface FakeSpotifyAnswers {
  readonly exchange: () => Response | Promise<Response>;
  readonly refresh: (refreshToken: string) => Response | Promise<Response>;
  readonly profile: () => Response | Promise<Response>;
  readonly search: () => Response | Promise<Response>;
}

export function answerGrant(accessToken: string, refreshToken?: string): Response {
  return Response.json({
    access_token: accessToken,
    expires_in: LIFETIME_IN_SECONDS,
    ...(refreshToken === undefined ? {} : { refresh_token: refreshToken }),
  });
}

const WILLING_ANSWERS: FakeSpotifyAnswers = {
  exchange: () => answerGrant('access-1', 'refresh-1'),
  refresh: () => answerGrant('access-refreshed'),
  profile: () => Response.json({ account_id: 'account-1', id: 'user-1', display_name: 'Hugo B.' }),
  search: () => Response.json({ tracks: { items: [{ id: 'track-1' }] } }),
};

export function buildFakeSpotify(overrides: Partial<FakeSpotifyAnswers> = {}) {
  const answers = { ...WILLING_ANSWERS, ...overrides };
  const calls: string[] = [];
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
      const { pathname } = new URL(url);
      if (pathname === '/api/token')
        return await answerToken(
          new URLSearchParams(typeof init.body === 'string' ? init.body : ''),
        );
      calls.push(pathname);
      return pathname === '/v1/me' ? await answers.profile() : await answers.search();
    },
  };
  return { calls, options };
}
