import { eq } from 'drizzle-orm';
import type { Hono } from 'hono';
import { z } from 'zod';
import { createApp } from '@api/app';
import { getDatabase } from '@api/database/client';
import { authUserTable } from '@api/database/schema';

const SITE_ORIGIN = 'http://localhost:5182';
const COOKIE_SEPARATOR = '; ';
const DEFAULT_GOAL_POINTS = 300;

export const FIRST_ADMIN_PSEUDO = 'Chef Atelier';
export const PASSWORD = 'tournevis cruciforme';

const defaultApp = createApp();

const memberSchema = z.strictObject({
  id: z.string(),
  pseudo: z.string(),
  goalPoints: z.number(),
  isAdmin: z.boolean(),
  photoVersion: z.string().nullable(),
});
const memberAnswerSchema = z.strictObject({ member: memberSchema });
const meAnswerSchema = z.strictObject({
  member: memberSchema.nullable(),
  competition: z.strictObject({
    phase: z.enum(['before', 'running', 'over']),
    now: z.iso.datetime(),
    startsAt: z.iso.datetime(),
    endsAt: z.iso.datetime(),
  }),
});
const refusalSchema = z.strictObject({ error: z.string() });

export type MemberSnapshot = z.infer<typeof memberSchema>;

async function readJson(response: Response): Promise<unknown> {
  const body: unknown = await response.json();
  return body;
}

// @FollowsBlueprint test-fixtures-reading-through-a-schema
export class Browser {
  private readonly cookies = new Map<string, string>();
  private readonly app: Hono;

  constructor(app: Hono = defaultApp) {
    this.app = app;
  }

  public async request(method: string, path: string, body?: unknown): Promise<Response> {
    const response = await this.app.request(path, {
      method,
      headers: {
        'content-type': 'application/json',
        origin: SITE_ORIGIN,
        ...(this.cookies.size === 0 ? {} : { cookie: this.cookieHeader() }),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    this.keep(response.headers.getSetCookie());
    return response;
  }

  public async moveClock(now: string): Promise<void> {
    const response = await this.request('PUT', '/api/__test/clock', { now });
    if (!response.ok) throw new Error(`the test clock answered ${response.status}`);
  }

  public setCookie(name: string, value: string): void {
    this.cookies.set(name, value);
  }

  public cookieHeader(): string {
    return [...this.cookies].map(([name, value]) => `${name}=${value}`).join(COOKIE_SEPARATOR);
  }

  private keep(setCookies: readonly string[]): void {
    for (const setCookie of setCookies) {
      const [pair = ''] = setCookie.split(';');
      const separator = pair.indexOf('=');
      const name = pair.slice(0, separator);
      if (/max-age=0/iu.test(setCookie)) this.cookies.delete(name);
      else this.cookies.set(name, pair.slice(separator + 1));
    }
  }
}

export async function readMember(response: Response): Promise<MemberSnapshot> {
  return memberAnswerSchema.parse(await readJson(response)).member;
}

export async function readMe(browser: Browser) {
  return meAnswerSchema.parse(await readJson(await browser.request('GET', '/api/me')));
}

export async function readRefusal(response: Response): Promise<string> {
  return refusalSchema.parse(await readJson(response)).error;
}

export async function askSignUp(
  browser: Browser,
  pseudo: string,
  goalPoints: number = DEFAULT_GOAL_POINTS,
): Promise<Response> {
  return await browser.request('POST', '/api/accounts/sign-up', {
    pseudo,
    password: PASSWORD,
    goalPoints,
  });
}

export async function signUpAs(pseudo: string, browser: Browser = new Browser()) {
  return { browser, member: await readMember(await askSignUp(browser, pseudo)) };
}

export async function giveAdminRight(memberId: string, isAdmin: boolean): Promise<void> {
  await getDatabase().update(authUserTable).set({ isAdmin }).where(eq(authUserTable.id, memberId));
}
