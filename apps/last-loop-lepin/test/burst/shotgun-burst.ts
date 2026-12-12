import { z } from 'zod';
import { ApiError } from '../../site/src/lib/api-error';
import {
  pickThrottledRetryDelay,
  shouldRetryThrottledClick,
} from '../../site/src/lib/throttled-click.utils';

const SIGN_INS = 500;
const EDITION_SLUG = 'lepin-2027';
const PREVIEW_ORGANISER_EMAIL = 'organiser@last-loop-lepin.test';
const SIGN_IN_BATCH_SIZE = 5;
const SESSION_COOKIE_PATTERN = /lastloop_session=([^;]+)/;
const SERVER_ERROR_STATUS = 500;
const PROFILE = {
  birthDate: '1990-04-12',
  emergencyContactName: 'Burst Contact',
  emergencyContactPhone: '+33 6 00 00 00 00',
  phone: null,
  licenceOrPpsNumber: null,
};

let throttledRetries = 0;

const seededSchema = z.object({ edition: z.string() });
const settingsSchema = z.object({ registration: z.object({ soloSeats: z.number() }) });
const rowsSchema = z.object({ registrations: z.array(z.object({ status: z.string() })) });

function readPreviewUrl(): string {
  const previewUrl = process.env.PREVIEW_URL;
  if (previewUrl === undefined || previewUrl.length === 0) {
    throw new Error(
      'Set PREVIEW_URL to the preview site origin, e.g. https://last-loop-lepin-pr-123.preview.borso.fr',
    );
  }
  return previewUrl.replace(/\/+$/, '');
}

function composeApiOrigin(previewUrl: string): string {
  const url = new URL(previewUrl);
  const [siteLabel, ...domain] = url.hostname.split('.');
  url.hostname = [`${siteLabel}-api`, ...domain].join('.');
  return url.origin;
}

async function callPreview(
  previewUrl: string,
  path: string,
  init: { method?: string; cookie?: string; body?: unknown } = {},
): Promise<Response> {
  return fetch(`${composeApiOrigin(previewUrl)}${path}`, {
    method: init.method ?? 'GET',
    headers: {
      'content-type': 'application/json',
      origin: previewUrl,
      ...(init.cookie === undefined ? {} : { cookie: init.cookie }),
    },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
}

async function signIn(previewUrl: string, subject: string, email: string): Promise<string> {
  const answer = await callPreview(previewUrl, '/api/__test/sign-in', {
    method: 'POST',
    body: { subject, email, displayName: subject },
  });
  const sessionId = SESSION_COOKIE_PATTERN.exec(answer.headers.get('set-cookie') ?? '')?.[1];
  if (sessionId === undefined) throw new Error(`sign-in of ${subject} answered ${answer.status}`);
  return `lastloop_session=${sessionId}`;
}

async function signInRunner(previewUrl: string, index: number): Promise<string> {
  const cookie = await signIn(previewUrl, `burst-${index}`, `burst-${index}@last-loop-lepin.test`);
  await callPreview(previewUrl, '/api/me/profile', { method: 'PUT', cookie, body: PROFILE });
  return cookie;
}

async function signInEveryRunner(previewUrl: string): Promise<readonly string[]> {
  const cookies: string[] = [];
  for (let start = 0; start < SIGN_INS; start += SIGN_IN_BATCH_SIZE) {
    const batch = Array.from({ length: SIGN_IN_BATCH_SIZE }, (_unused, offset) => start + offset);
    cookies.push(
      ...(await Promise.all(batch.map(async (index) => signInRunner(previewUrl, index)))),
    );
  }
  return cookies;
}

async function clickLikeTheSite(previewUrl: string, cookie: string): Promise<number> {
  for (let failureCount = 0; ; failureCount += 1) {
    const answer = await callPreview(previewUrl, '/api/shotgun-requests', {
      method: 'POST',
      cookie,
      body: { editionSlug: EDITION_SLUG, kind: 'solo' },
    });
    const error = new ApiError(answer.status, null);
    if (answer.ok || !shouldRetryThrottledClick(failureCount, error)) return answer.status;
    throttledRetries += 1;
    await new Promise((resolve) => setTimeout(resolve, pickThrottledRetryDelay(Math.random)));
  }
}

async function runBurst(): Promise<void> {
  const previewUrl = readPreviewUrl();
  const seeded = await callPreview(previewUrl, '/api/__test/seed?fixture=registration-open', {
    method: 'POST',
  });
  seededSchema.parse(await seeded.json());
  const settings = settingsSchema.parse(
    await (await callPreview(previewUrl, `/api/editions/${EDITION_SLUG}/registration`)).json(),
  );
  const cookies = await signInEveryRunner(previewUrl);

  const startedAt = Date.now();
  const statuses = await Promise.all(
    cookies.map(async (cookie) => clickLikeTheSite(previewUrl, cookie)),
  );
  const burstMilliseconds = Date.now() - startedAt;

  const organiser = await signIn(previewUrl, 'burst-organiser', PREVIEW_ORGANISER_EMAIL);
  const rows = rowsSchema.parse(
    await (
      await callPreview(previewUrl, `/api/admin/registrations?editionSlug=${EDITION_SLUG}`, {
        cookie: organiser,
      })
    ).json(),
  ).registrations;

  const report = {
    clicks: statuses.length,
    created: statuses.filter((status) => status === 201).length,
    serverErrors: statuses.filter((status) => status >= SERVER_ERROR_STATUS).length,
    statusCounts: Object.fromEntries(
      [...new Set(statuses)].map((status) => [
        status,
        statuses.filter((each) => each === status).length,
      ]),
    ),
    seats: settings.registration.soloSeats,
    holders: rows.filter((row) => row.status === 'holding').length,
    throttledRetries,
    burstMilliseconds,
  };
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  if (report.holders !== report.seats || report.serverErrors > 0) process.exitCode = 1;
}

await runBurst();
