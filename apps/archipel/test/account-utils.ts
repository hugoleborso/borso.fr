import postgres from 'postgres';
import { z } from 'zod';
import { createApp } from '@api/app';
import { CLASSIC_SETTINGS } from './game-utils';
import { createSoftwareAuthenticator, type SoftwareAuthenticator } from './software-authenticator';

export const SITE_ORIGIN = 'http://localhost:5181';
const RELYING_PARTY_ID = 'localhost';
const COOKIE_SEPARATOR = '; ';

const app = createApp();

const playerSchema = z.object({
  id: z.string(),
  nickname: z.string(),
  colour: z.string().nullable(),
  isGuest: z.boolean(),
  email: z.string().nullable(),
  isEmailVerified: z.boolean(),
  signInMethods: z.array(z.enum(['google', 'passkey', 'password'])),
});

const playerAnswerSchema = z.object({ player: playerSchema });
const meAnswerSchema = z.object({ player: playerSchema.nullable() });
const optionsAnswerSchema = z.object({
  options: z.looseObject({ challenge: z.string() }),
});
const signedUpSchema = playerAnswerSchema.extend({
  emailDelivery: z.enum(['sent', 'refused', 'none']),
});
const seatedSchema = z.looseObject({ code: z.string(), seatToken: z.string().nullable() });
const errorSchema = z.object({ error: z.string() });

export type PlayerSnapshot = z.infer<typeof playerSchema>;

// @FollowsBlueprint test-fixtures-reading-through-a-schema
export class Browser {
  private readonly cookies = new Map<string, string>();

  public async request(method: string, path: string, body?: unknown): Promise<Response> {
    const headers: Record<string, string> = {
      'content-type': 'application/json',
      origin: SITE_ORIGIN,
    };
    if (this.cookies.size > 0) headers.cookie = this.cookieHeader();
    const response = await app.request(path, {
      method,
      headers,
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    this.keep(response.headers.getSetCookie());
    return response;
  }

  public hasSession(): boolean {
    return [...this.cookies.keys()].includes('archipel_session');
  }

  private cookieHeader(): string {
    return [...this.cookies].map(([name, value]) => `${name}=${value}`).join(COOKIE_SEPARATOR);
  }

  private keep(setCookies: readonly string[]): void {
    for (const setCookie of setCookies) {
      const [pair = ''] = setCookie.split(';');
      const separator = pair.indexOf('=');
      const name = pair.slice(0, separator);
      const value = pair.slice(separator + 1);
      if (value === '' || /max-age=0/iu.test(setCookie)) this.cookies.delete(name);
      else this.cookies.set(name, value);
    }
  }
}

async function readJson(response: Response): Promise<unknown> {
  const body: unknown = await response.json();
  return body;
}

export async function readPlayer(response: Response): Promise<PlayerSnapshot> {
  return playerAnswerSchema.parse(await readJson(response)).player;
}

export async function readSignedUp(response: Response) {
  return signedUpSchema.parse(await readJson(response));
}

export async function readMe(browser: Browser): Promise<PlayerSnapshot | null> {
  return meAnswerSchema.parse(await readJson(await browser.request('GET', '/api/me'))).player;
}

export async function readRefusal(response: Response): Promise<string> {
  return errorSchema.parse(await readJson(response)).error;
}

export async function readEmailDelivery(response: Response): Promise<string> {
  return z.object({ emailDelivery: z.string() }).parse(await readJson(response)).emailDelivery;
}

export async function hostAs(browser: Browser, nickname: string) {
  const response = await browser.request('POST', '/api/games', {
    nickname,
    settings: CLASSIC_SETTINGS,
  });
  return seatedSchema.parse(await readJson(response));
}

export async function joinAs(browser: Browser, code: string, nickname: string) {
  const response = await browser.request('POST', `/api/games/${code}/seats`, { nickname });
  return seatedSchema.parse(await readJson(response));
}

export async function openOwnSeatAs(browser: Browser, code: string) {
  const response = await browser.request('POST', `/api/games/${code}/seats/me`);
  return seatedSchema.parse(await readJson(response));
}

export async function seatOnePlayerTwice(code: string): Promise<void> {
  await testSql()`
    UPDATE seat SET player_id = (
      SELECT player_id FROM seat AS host WHERE host.game_code = ${code} AND host.seat_index = 0
    ) WHERE game_code = ${code}`;
}

export function createPasskey(): SoftwareAuthenticator {
  return createSoftwareAuthenticator(RELYING_PARTY_ID);
}

export async function registerPasskey(
  browser: Browser,
  authenticator: SoftwareAuthenticator,
): Promise<Response> {
  const started = optionsAnswerSchema.parse(
    await readJson(await browser.request('POST', '/api/accounts/passkeys/options')),
  );
  return await browser.request('POST', '/api/accounts/passkeys', {
    response: authenticator.register(started.options.challenge, SITE_ORIGIN),
  });
}

export async function signInWithPasskey(
  browser: Browser,
  authenticator: SoftwareAuthenticator,
): Promise<Response> {
  const started = optionsAnswerSchema.parse(
    await readJson(await browser.request('POST', '/api/accounts/sign-in/passkey/options')),
  );
  return await browser.request('POST', '/api/accounts/sign-in/passkey', {
    response: authenticator.authenticate(started.options.challenge, SITE_ORIGIN),
  });
}

let cachedSql: ReturnType<typeof postgres> | null = null;

function testSql(): ReturnType<typeof postgres> {
  const url = process.env.DATABASE_URL;
  if (url === undefined) throw new Error('DATABASE_URL is not set in the back-e2e suite');
  cachedSql ??= postgres(url, { onnotice: () => undefined });
  return cachedSql;
}

export async function listSeatPlayers(code: string): Promise<readonly (string | null)[]> {
  const rows = await testSql()<{ player_id: string | null }[]>`
    SELECT player_id FROM seat WHERE game_code = ${code} ORDER BY seat_index`;
  return rows.map((row) => row.player_id);
}

export async function countUsers(playerId: string): Promise<number> {
  const rows = await testSql()<{ users: number }[]>`
    SELECT count(*)::int AS users FROM auth_user WHERE id = ${playerId}`;
  return rows[0]?.users ?? 0;
}

export async function readPlaceholderEmail(playerId: string): Promise<string> {
  const rows = await testSql()<{ email: string }[]>`
    SELECT email FROM auth_user WHERE id = ${playerId}`;
  return rows[0]?.email ?? '';
}

export async function addGroupMember(groupId: string, playerId: string): Promise<void> {
  await testSql()`
    INSERT INTO friend_group_member (group_id, player_id, joined_at)
    VALUES (${groupId}, ${playerId}, now())`;
}

export async function listGroupMembers(groupId: string): Promise<readonly string[]> {
  const rows = await testSql()<{ player_id: string }[]>`
    SELECT player_id FROM friend_group_member WHERE group_id = ${groupId} ORDER BY player_id`;
  return rows.map((row) => row.player_id);
}

export function readLinkToken(text: string, parameter: 'verify' | 'reset'): string {
  const match = new RegExp(`[?&]${parameter}=([^\\s&]+)`, 'u').exec(text);
  if (match?.[1] === undefined) throw new Error(`no ${parameter} link in the e-mail`);
  return decodeURIComponent(match[1]);
}
