import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { Hono } from 'hono';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import {
  type AuthenticatedApp,
  buildAuthenticatedApp,
  jsonRequest,
  type JsonRequestOptions,
} from '../../../test/auth-utils';
import { testDatabase, truncateAllTables } from '../../../test/database-utils';
import { createApp } from '../app';
import { removeMember } from '../members/members.service';
import { useConnectionPoster } from '@borso/shared/realtime/connection-poster';
import { realtimeConnectionTable } from '../realtime/realtime.schema';
import { runInWideEvent } from '../helpers/observability/wide-event.setup';
import { taskCreateSchema, taskTable } from '../tasks/tasks.schema';
import { createTask } from '../tasks/tasks.service';
import { buildIdempotentWriteGate } from './idempotent-writes.middleware';
import { didClaimWrite, findStoredWrite } from './idempotent-writes.repository';
import { idempotentWriteTable } from './idempotent-writes.schema';
import { forgetOldWrites } from './idempotent-writes.service';

const TASKS_PATH = '/api/tasks';
const NOW = new Date('2026-12-23T10:00:00.000Z');
const SECOND = 1_000;
const DAY = 86_400_000;
const BALLOT_TOKEN = 'a'.repeat(48);
const OTHER_BALLOT_TOKEN = 'b'.repeat(48);
const UNKNOWN_ID = '00000000-0000-4000-8000-000000000000';

type SentWrite = JsonRequestOptions & { readonly key?: string; readonly path?: string };

async function send(app: Hono, write: SentWrite): Promise<Response> {
  const { key, path = TASKS_PATH, extraHeaders, ...options } = write;
  return await jsonRequest(app, path, {
    method: 'POST',
    body: { title: 'Buy strings' },
    ...options,
    extraHeaders: { ...extraHeaders, ...(key === undefined ? {} : { 'idempotency-key': key }) },
  });
}

async function countTasks(): Promise<number> {
  return (await testDatabase().select().from(taskTable)).length;
}

async function listStoredWrites() {
  return await testDatabase().select().from(idempotentWriteTable);
}

function buildGatedApp(answer: (run: number) => Response | Promise<Response>, now = NOW) {
  let runs = 0;
  let clockNow = now;
  const app = new Hono()
    .use(
      '*',
      buildIdempotentWriteGate(() => clockNow),
    )
    .post(TASKS_PATH, async () => {
      runs += 1;
      return await answer(runs);
    });
  return {
    app,
    countRuns: () => runs,
    moveClock: (milliseconds: number) => {
      clockNow = new Date(now.getTime() + milliseconds);
    },
  };
}

function buildHold() {
  const opening = new EventTarget();
  const held = new Promise((resolve) => {
    opening.addEventListener('open', resolve);
  });
  return { held, release: () => opening.dispatchEvent(new Event('open')) };
}

// @FollowsBlueprint test-middleware-integration
describe('the gate that answers a repeated write once', () => {
  let session: AuthenticatedApp;

  beforeEach(async () => {
    await truncateAllTables(testDatabase());
    session = await buildAuthenticatedApp();
  });

  afterEach(() => {
    useConnectionPoster(null);
    vi.restoreAllMocks();
  });

  it('applies a write sent twice once, and answers the same both times', async () => {
    const { app, cookieHeader } = session;
    const key = randomUUID();
    const first = await send(app, { key, cookieHeader });
    const second = await send(app, { key, cookieHeader });

    expect([first.status, second.status]).toStrictEqual([201, 201]);
    expect(second.headers.get('content-type')).toBe(first.headers.get('content-type'));
    expect(await second.text()).toBe(await first.text());
    expect(await countTasks()).toBe(1);
  });

  it('does not write the first value again over what another member wrote since', async () => {
    const { app, cookieHeader } = session;
    const other = await buildAuthenticatedApp('Other');
    const id = randomUUID();
    await send(app, { cookieHeader, body: { id, title: 'Buy strings' } });
    const path = `${TASKS_PATH}/${id}`;
    const rename: SentWrite = {
      key: randomUUID(),
      cookieHeader,
      path,
      method: 'PUT',
      body: { title: 'Mine' },
    };

    await send(app, rename);
    await send(app, {
      ...rename,
      cookieHeader: other.cookieHeader,
      key: randomUUID(),
      body: { title: 'Theirs' },
    });
    expect((await send(app, rename)).status).toBe(200);

    const [task] = await testDatabase().select().from(taskTable).where(eq(taskTable.id, id));
    expect(task?.title).toBe('Theirs');
  });

  it('applies once when two sends arrive together, and tells the second to come back', async () => {
    const hold = buildHold();
    const { app, countRuns } = buildGatedApp(async () => {
      await hold.held;
      return Response.json({ done: true }, { status: 201 });
    });
    const write = { key: randomUUID(), cookieHeader: session.cookieHeader };
    const sends = [send(app, write), send(app, write)];

    const early = await Promise.race(sends);
    expect(early.status).toBe(503);
    expect(await early.json()).toStrictEqual({ error: 'write-in-progress' });
    hold.release();
    const statuses = (await Promise.all(sends)).map((response) => response.status);

    expect(statuses.toSorted((left, right) => left - right)).toStrictEqual([201, 503]);
    expect((await send(app, write)).status).toBe(201);
    expect(countRuns()).toBe(1);
  });

  it('refuses the key to another member, and does not reach the stored answer signed out', async () => {
    const { app, cookieHeader } = session;
    const other = await buildAuthenticatedApp('Other');
    const key = randomUUID();
    await send(app, { key, cookieHeader });

    const asOther = await send(app, { key, cookieHeader: other.cookieHeader });
    const signedOut = await send(app, { key });
    const asVisitor = await send(app, { key, extraHeaders: { 'x-ballot-token': BALLOT_TOKEN } });

    expect(asOther.status).toBe(422);
    expect(await asOther.json()).toStrictEqual({ error: 'idempotency-key-reused' });
    expect(signedOut.status).toBe(401);
    expect(await signedOut.json()).toStrictEqual({ error: 'session-required' });
    expect(asVisitor.status).toBe(422);
    expect(await countTasks()).toBe(1);
  });

  it('refuses the key to the same member with another body, another path or another method', async () => {
    const { app, cookieHeader } = session;
    const key = randomUUID();
    await send(app, { key, cookieHeader });

    const reused = await Promise.all([
      send(app, { key, cookieHeader, body: { title: 'Another' } }),
      send(app, { key, cookieHeader, path: '/api/bars' }),
      send(app, { key, cookieHeader, path: `${TASKS_PATH}?again=1` }),
      send(app, { key, cookieHeader, method: 'PUT' }),
    ]);

    expect(reused.map((response) => response.status)).toStrictEqual([422, 422, 422, 422]);
  });

  it('serves a visitor their own stored answer, and no other visitor', async () => {
    const { app } = session;
    const vote = {
      key: randomUUID(),
      path: `/api/audience/rounds/${UNKNOWN_ID}/votes`,
      body: { songId: UNKNOWN_ID },
    };
    const mine = { ...vote, extraHeaders: { 'x-ballot-token': BALLOT_TOKEN } };
    const first = await send(app, mine);
    const again = await send(app, mine);
    const other = await send(app, {
      ...vote,
      extraHeaders: { 'x-ballot-token': OTHER_BALLOT_TOKEN },
    });

    expect(first.status).toBe(409);
    expect(await again.text()).toBe(await first.text());
    expect(other.status).toBe(422);
    const [stored] = await listStoredWrites();
    expect(stored?.memberId).toBeNull();
    expect(JSON.stringify(stored)).not.toContain(BALLOT_TOKEN);
  });

  it('runs again a write whose Lambda died, once 30 seconds have passed', async () => {
    const hold = buildHold();
    const { app, countRuns, moveClock } = buildGatedApp(async (run) => {
      if (run === 1) await hold.held;
      return Response.json({ run }, { status: 201 });
    });
    const write = { key: randomUUID(), cookieHeader: session.cookieHeader };
    const dead = send(app, write);
    await vi.waitFor(() => expect(countRuns()).toBe(1));

    moveClock(29 * SECOND);
    expect((await send(app, write)).status).toBe(503);
    moveClock(30 * SECOND);
    expect(await (await send(app, write)).json()).toStrictEqual({ run: 2 });
    hold.release();
    await dead;

    expect(await (await send(app, write)).json()).toStrictEqual({ run: 2 });
    expect(countRuns()).toBe(2);
  });

  it('keeps the claim of the second send when the first one fails late', async () => {
    const holds = [buildHold(), buildHold()];
    const { app, countRuns, moveClock } = buildGatedApp(async (run) => {
      await holds[run - 1]?.held;
      return run === 1 ? new Response('late', { status: 500 }) : Response.json({ run });
    });
    const write = { key: randomUUID(), cookieHeader: session.cookieHeader };
    const late = send(app, write);
    await vi.waitFor(() => expect(countRuns()).toBe(1));
    moveClock(30 * SECOND);
    const second = send(app, write);
    await vi.waitFor(() => expect(countRuns()).toBe(2));

    holds[0]?.release();
    expect((await late).status).toBe(500);
    expect((await send(app, write)).status).toBe(503);
    holds[1]?.release();
    expect(await (await second).json()).toStrictEqual({ run: 2 });
    expect(countRuns()).toBe(2);
  });

  it.each([401, 408, 429, 500, 503])('does not keep a %i as the answer', async (status) => {
    const { app, countRuns } = buildGatedApp((run) =>
      run === 1 ? new Response('later', { status }) : Response.json({ run }),
    );
    const write = { key: randomUUID(), cookieHeader: session.cookieHeader };

    expect((await send(app, write)).status).toBe(status);
    expect((await send(app, write)).status).toBe(200);
    expect(countRuns()).toBe(2);
  });

  it('does not keep the 500 of a handler that throws', async () => {
    const { app, countRuns } = buildGatedApp((run) => {
      if (run === 1) throw new Error('boom');
      return Response.json({ run });
    });
    const write = { key: randomUUID(), cookieHeader: session.cookieHeader };
    vi.spyOn(console, 'error').mockImplementation(() => undefined);

    expect((await send(app, write)).status).toBe(500);
    expect((await send(app, write)).status).toBe(200);
    expect(countRuns()).toBe(2);
  });

  it('keeps a refusal and an answer with no body as they are', async () => {
    const answers = [new Response(null, { status: 204 }), Response.json({}, { status: 409 })];
    const { app, countRuns } = buildGatedApp((run) => answers[run - 1] ?? Response.json({ run }));
    const { cookieHeader } = session;
    const emptied = { key: randomUUID(), cookieHeader };
    const refused = { key: randomUUID(), cookieHeader };
    await send(app, emptied);
    await send(app, refused);

    const replayed = await send(app, emptied);
    expect([replayed.status, await replayed.text()]).toStrictEqual([204, '']);
    expect(replayed.headers.get('content-type')).toBeNull();
    expect((await send(app, refused)).status).toBe(409);
    expect(countRuns()).toBe(2);
  });

  it('answers the write even when its answer cannot be stored', async () => {
    const { app } = buildGatedApp(() => Response.json({ done: true }));
    vi.spyOn(testDatabase(), 'update').mockImplementationOnce(() => {
      throw new Error('database down');
    });
    const answer = await send(app, { key: randomUUID(), cookieHeader: session.cookieHeader });

    expect(answer.status).toBe(200);
    expect(await listStoredWrites()).toMatchObject([{ status: null }]);
  });

  it('says in the wide event how long the change waited and how often it was sent', async () => {
    const write = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    const { app, cookieHeader } = session;
    await send(app, {
      key: randomUUID(),
      cookieHeader,
      extraHeaders: { 'x-pragma-waited-ms': '86400000', 'x-pragma-tries': '3' },
    });

    const events = write.mock.calls.map(([line]): unknown => JSON.parse(String(line)));
    expect(events).toContainEqual(
      expect.objectContaining({
        'http.route': TASKS_PATH,
        'kept_write.waited_ms': 86_400_000,
        'kept_write.tries': 3,
      }),
    );
  });

  it('refuses a key that is not a UUID', async () => {
    const { app, cookieHeader } = session;
    const refused = await send(app, { key: 'not-a-uuid', cookieHeader });

    expect(refused.status).toBe(400);
    expect(await refused.json()).toStrictEqual({ error: 'idempotency-key-invalid' });
    expect(await countTasks()).toBe(0);
  });

  it('works as before without the header, and stores nothing', async () => {
    const { app, cookieHeader } = session;
    await send(app, { cookieHeader });
    await send(app, { cookieHeader });

    expect(await countTasks()).toBe(2);
    expect(await listStoredWrites()).toStrictEqual([]);
  });

  it('stores nothing of a request that is not kept, even with the header', async () => {
    const { app, cookieHeader } = session;
    const key = randomUUID();
    await send(app, {
      key,
      cookieHeader,
      method: 'PUT',
      path: '/api/me/password',
      body: { currentPassword: 'wrong-horse-battery', newPassword: 'another-horse-battery' },
    });

    expect(await listStoredWrites()).toStrictEqual([]);
  });

  it('announces a write once, however many times it is sent', async () => {
    const posts: unknown[] = [];
    useConnectionPoster({
      postToConnection: ({ Data }) => {
        posts.push(JSON.parse(Data));
        return Promise.resolve({});
      },
    });
    await testDatabase()
      .insert(realtimeConnectionTable)
      .values({ connectionId: 'reader', memberId: session.memberId, clientId: 'tab-reader' });
    const app = createApp({ realtime: { budgetMilliseconds: 5_000 } });
    const write = { key: randomUUID(), cookieHeader: session.cookieHeader };
    await send(app, write);
    await send(app, write);

    expect(posts).toStrictEqual([{ kind: 'stale', written: ['tasks'] }]);
  });

  it('adds two statements to a new write, and reads the session no second time', async () => {
    const { app, cookieHeader } = session;
    const statements = vi.spyOn(testDatabase().$client, 'unsafe');
    const countStatements = async (write: SentWrite): Promise<number> => {
      statements.mockClear();
      await send(app, write);
      return statements.mock.calls.length;
    };
    const path = '/api/bars';
    const body = { name: 'La Java', status: 'lead' };
    const key = randomUUID();
    const without = await countStatements({ cookieHeader, path, body });
    const withKey = await countStatements({ key, cookieHeader, path, body });
    const replayed = await countStatements({ key, cookieHeader, path, body });

    expect(without).toBeGreaterThan(0);
    expect(withKey - without).toBe(2);
    expect(replayed - without).toBe(1);
  });

  it('cannot claim its key after createTask', async () => {
    const claim = {
      key: randomUUID(),
      memberId: session.memberId,
      visitorFingerprint: null,
      requestFingerprint: 'a request',
      createdAt: NOW,
    };
    const send = runInWideEvent({ 'event.kind': 'http' }, async () => {
      if ((await findStoredWrite(claim.key)) !== null) return;
      await createTask(taskCreateSchema.parse({ title: 'Buy strings' }));
      await didClaimWrite(claim);
    });

    await expect(send).rejects.toMatchObject({ cause: { code: 'KEY_TAKEN_LAST' } });
    expect(await listStoredWrites()).toStrictEqual([]);
  });

  it('forgets what is older than 30 days, and nothing younger', async () => {
    const { app, moveClock } = buildGatedApp(() => Response.json({}));
    const { cookieHeader } = session;
    const [oldKey, youngKey] = [randomUUID(), randomUUID()];
    await send(app, { key: oldKey, cookieHeader });
    moveClock(SECOND);
    await send(app, { key: youngKey, cookieHeader });

    await forgetOldWrites(new Date(NOW.getTime() + 30 * DAY + SECOND));

    expect((await listStoredWrites()).map((stored) => stored.key)).toStrictEqual([youngKey]);
  });

  it('deletes what a member sent when the member is deleted', async () => {
    const { app, cookieHeader, memberId } = session;
    const other = await buildAuthenticatedApp('Other');
    await send(app, { key: randomUUID(), cookieHeader });
    await send(app, { key: randomUUID(), cookieHeader: other.cookieHeader });

    await removeMember(memberId);

    const owners = (await listStoredWrites()).map((stored) => stored.memberId);
    expect(z.array(z.guid()).parse(owners)).toStrictEqual([other.memberId]);
  });
});
