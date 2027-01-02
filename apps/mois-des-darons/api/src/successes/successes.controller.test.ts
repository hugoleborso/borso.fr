import { beforeEach, describe, expect, it, vi } from 'vitest';
import { holdWritesToTable } from '@borso/shared/persistence/database/lock-waiters';
import { Browser, giveAdminRight, readRefusal, signUpAs } from '../../../test/account-utils';
import {
  adoptTask,
  askDeclaration,
  askLimit,
  askRefusal,
  declareSuccess,
  proposeTask,
  readSuccess,
  readSuccesses,
  signUpAdmin,
} from '../../../test/competition-utils';
import {
  abortCommitsWritingTable,
  runSecondWhileFirstWaitsOnHold,
  truncateAllTables,
} from '../../../test/database-utils';
import {
  createAppWithLocalPhotos,
  PHOTO_BYTES,
  signPhoto,
  uploadPhoto,
} from '../../../test/photo-utils';

const LAST_MINUTE_OF_DECEMBER = '2026-12-31T23:59:00+01:00';
const TUESDAY_MORNING = '2027-01-12T09:00:00+01:00';
const TUESDAY_BEFORE_MIDNIGHT = '2027-01-12T23:58:00+01:00';
const WEDNESDAY_AFTER_MIDNIGHT = '2027-01-13T00:01:00+01:00';
const PARIS_MIDNIGHT_OF_FEBRUARY = '2027-02-01T00:00:00+01:00';
const UNKNOWN_ID = '0b6f3c1e-6a53-4f0e-9d57-5a3f0a1c2b4d';
const REASON = 'La bouilloire est encore blanche';

const app = createAppWithLocalPhotos();

async function setUpAdoptedTask(limit: 'once' | 'daily' | 'unlimited' = 'daily') {
  const author = await signUpAs('Papa Poule');
  const stranger = await signUpAs('Cousin Tournevis');
  const admin = await signUpAdmin('Mamie Gâteau');
  const task = await adoptTask(admin.browser, 37, { limit });
  for (const { browser } of [author, stranger, admin]) await browser.moveClock(TUESDAY_MORNING);
  return { author, stranger, admin, task };
}

async function askProof(browser: Browser, successId: string): Promise<Response> {
  return await browser.request('GET', `/api/successes/${successId}/proof`);
}

beforeEach(async () => {
  await truncateAllTables();
});

// @FollowsBlueprint test-back-e2e
describe('declaring a success', () => {
  it('counts at once for the points of the task, and shows in the feed of everyone', async () => {
    const { author, stranger, task } = await setUpAdoptedTask();
    const response = await askDeclaration(author.browser, task.id);
    expect(response.status).toBe(201);
    const success = await readSuccess(response);
    expect(success).toMatchObject({
      task: { id: task.id, title: task.title },
      declaredBy: { memberId: author.member.id, pseudo: 'Papa Poule', photoVersion: null },
      points: 37,
      proof: 'none',
      isRefused: false,
    });
    expect(await readSuccesses(stranger.browser)).toEqual([success]);
  });

  it('lists the newest success first', async () => {
    const { author, stranger, task } = await setUpAdoptedTask();
    await declareSuccess(author.browser, task.id);
    await stranger.browser.moveClock(TUESDAY_BEFORE_MIDNIGHT);
    await declareSuccess(stranger.browser, task.id);
    const authors = (await readSuccesses(stranger.browser)).map((read) => read.declaredBy.pseudo);
    expect(authors).toEqual(['Cousin Tournevis', 'Papa Poule']);
  });

  it('records whether a proof came with it, and neither the member nor the task', async () => {
    const { author, task } = await setUpAdoptedTask();
    const write = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    await declareSuccess(author.browser, task.id);
    const lines = write.mock.calls.map(([line]) => String(line));
    write.mockRestore();
    expect(lines).toContain('{"event":"success_declared","hasProof":false}\n');
  });

  it('refuses a visitor, a task still at the vote, an unknown task and an unreadable one', async () => {
    const { author, task } = await setUpAdoptedTask();
    const open = await proposeTask(author.browser);
    expect((await askDeclaration(new Browser(), task.id)).status).toBe(401);
    expect((await new Browser().request('GET', '/api/successes')).status).toBe(401);
    const tooSoon = await askDeclaration(author.browser, open.id);
    expect(tooSoon.status).toBe(409);
    expect(await readRefusal(tooSoon)).toBe('task-not-adopted');
    const unknown = await askDeclaration(author.browser, UNKNOWN_ID);
    expect(await readRefusal(unknown)).toBe('task-not-found');
    expect((await askDeclaration(author.browser, 'garage')).status).toBe(400);
    expect(await readSuccesses(author.browser)).toEqual([]);
  });

  it('refuses a declaration before 1 January and after 31 January, Paris time', async () => {
    const { author, task } = await setUpAdoptedTask();
    await author.browser.moveClock(LAST_MINUTE_OF_DECEMBER);
    const early = await askDeclaration(author.browser, task.id);
    expect(early.status).toBe(409);
    expect(await readRefusal(early)).toBe('competition-not-started');
    await author.browser.moveClock(PARIS_MIDNIGHT_OF_FEBRUARY);
    const late = await askDeclaration(author.browser, task.id);
    expect(late.status).toBe(409);
    expect(await readRefusal(late)).toBe('competition-over');
    expect(await readSuccesses(author.browser)).toEqual([]);
  });
});

describe('the limit of a task', () => {
  it('opens again at the Paris midnight for a daily task, for each member apart', async () => {
    const { author, stranger, task } = await setUpAdoptedTask('daily');
    await declareSuccess(author.browser, task.id);
    await author.browser.moveClock(TUESDAY_BEFORE_MIDNIGHT);
    const second = await askDeclaration(author.browser, task.id);
    expect(second.status).toBe(409);
    expect(await readRefusal(second)).toBe('limit-reached');
    expect((await askDeclaration(stranger.browser, task.id)).status).toBe(201);
    await author.browser.moveClock(WEDNESDAY_AFTER_MIDNIGHT);
    expect((await askDeclaration(author.browser, task.id)).status).toBe(201);
  });

  it('counts each task apart, and never stops an unlimited one', async () => {
    const { author, admin, task } = await setUpAdoptedTask('once');
    const unlimited = await adoptTask(admin.browser, 5, { limit: 'unlimited' });
    await declareSuccess(author.browser, task.id);
    expect((await askDeclaration(author.browser, unlimited.id)).status).toBe(201);
    expect((await askDeclaration(author.browser, unlimited.id)).status).toBe(201);
    expect((await askDeclaration(author.browser, task.id)).status).toBe(409);
  });

  it('counts the successes already there when an admin changes it, and keeps them', async () => {
    const { author, admin, task } = await setUpAdoptedTask('unlimited');
    await declareSuccess(author.browser, task.id);
    await declareSuccess(author.browser, task.id);
    await askLimit(admin.browser, task.id, 'once', 'unlimited');
    expect(await readRefusal(await askDeclaration(author.browser, task.id))).toBe('limit-reached');
    expect(await readSuccesses(author.browser)).toHaveLength(2);
  });
});

describe('two declarations of a once-only task at the same instant', () => {
  it('writes one success and refuses the other', async () => {
    const { author, task } = await setUpAdoptedTask('once');
    const declare = async () => await askDeclaration(author.browser, task.id);
    const [first, second] = await runSecondWhileFirstWaitsOnHold(
      holdWritesToTable('success'),
      declare,
      declare,
    );
    expect(first.status).toBe(201);
    expect(second.status).toBe(409);
    expect(await readRefusal(second)).toBe('limit-reached');
    expect(await readSuccesses(author.browser)).toHaveLength(1);
  });

  it('writes one success too when the member has already declared this task', async () => {
    const { author, admin, task } = await setUpAdoptedTask('once');
    const earlier = await declareSuccess(author.browser, task.id);
    await askRefusal(admin.browser, earlier.id, REASON);
    const declare = async () => await askDeclaration(author.browser, task.id);
    const answers = await runSecondWhileFirstWaitsOnHold(
      holdWritesToTable('success'),
      declare,
      declare,
    );
    expect(answers.map((answer) => answer.status)).toEqual([201, 409]);
    expect(await readSuccesses(author.browser)).toHaveLength(2);
  });

  it('writes the success once when the first commit loses a conflict', async () => {
    const { author, task } = await setUpAdoptedTask('once');
    const removeSimulatedConflict = await abortCommitsWritingTable('member_task', 1);
    try {
      expect((await askDeclaration(author.browser, task.id)).status).toBe(201);
    } finally {
      await removeSimulatedConflict();
    }
    expect(await readSuccesses(author.browser)).toHaveLength(1);
  });
});

describe('the proof of a success', () => {
  it('shows a shared proof to every member and to no visitor, without letting a browser keep it', async () => {
    const { author, stranger, task } = await setUpAdoptedTask();
    const proofKey = await uploadPhoto(app, author.browser, 'proof');
    const success = await declareSuccess(author.browser, task.id, { proofKey });
    expect(success).toMatchObject({ proof: 'visible', isProofAdminsOnly: false });
    const answer = await askProof(stranger.browser, success.id);
    expect(answer.status).toBe(302);
    expect(answer.headers.get('cache-control')).toBe('private, no-store');
    const photo = await app.request(answer.headers.get('location') ?? '');
    expect(new Uint8Array(await photo.arrayBuffer())).toEqual(PHOTO_BYTES);
    expect((await askProof(new Browser(), success.id)).status).toBe(401);
  });

  it('shows a private proof to its author and to an admin, and to no stranger nor former admin', async () => {
    const { author, stranger, admin, task } = await setUpAdoptedTask();
    const proofKey = await uploadPhoto(app, author.browser, 'proof');
    const { id } = await declareSuccess(author.browser, task.id, {
      proofKey,
      isProofAdminsOnly: true,
    });
    expect((await askProof(author.browser, id)).status).toBe(302);
    expect((await askProof(admin.browser, id)).status).toBe(302);
    expect((await readSuccesses(admin.browser))[0]?.proof).toBe('visible');

    await giveAdminRight(admin.member.id, false);
    for (const { browser } of [stranger, admin]) {
      const refused = await askProof(browser, id);
      expect(refused.status).toBe(403);
      expect(refused.headers.get('location')).toBeNull();
      expect(await readRefusal(refused)).toBe('proof-private');
      expect((await readSuccesses(browser))[0]?.proof).toBe('admins-only');
      const feed = await (await browser.request('GET', '/api/successes')).text();
      expect(feed).not.toContain('proofs/');
    }
  });

  it('refuses the proof of another member, a portrait, and a photo never uploaded', async () => {
    const { author, stranger, task } = await setUpAdoptedTask();
    const foreignProof = await uploadPhoto(app, author.browser, 'proof');
    const ownPortrait = await uploadPhoto(app, stranger.browser, 'portrait');
    for (const proofKey of [foreignProof, ownPortrait]) {
      const response = await askDeclaration(stranger.browser, task.id, { proofKey });
      expect(response.status).toBe(403);
      expect(await readRefusal(response)).toBe('photo-not-owned');
    }
    const { objectKey } = await signPhoto(stranger.browser, 'proof');
    const missing = await askDeclaration(stranger.browser, task.id, { proofKey: objectKey });
    expect(await readRefusal(missing)).toBe('photo-not-found');
    expect(await readSuccesses(stranger.browser)).toEqual([]);
  });

  it('has nothing to show for a success without a photo, even a private one, or an unknown one', async () => {
    const { author, task } = await setUpAdoptedTask();
    const success = await declareSuccess(author.browser, task.id, { isProofAdminsOnly: true });
    expect(success).toMatchObject({ proof: 'none', isProofAdminsOnly: false });
    expect(await readRefusal(await askProof(author.browser, success.id))).toBe('photo-not-found');
    expect(await readRefusal(await askProof(author.browser, UNKNOWN_ID))).toBe('success-not-found');
    expect((await askProof(author.browser, 'garage')).status).toBe(400);
  });
});

describe('refusing a success', () => {
  it('gives the reason to the author and to the admins, and to nobody else', async () => {
    const { author, stranger, admin, task } = await setUpAdoptedTask();
    const { id } = await declareSuccess(author.browser, task.id);
    const write = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    const response = await askRefusal(admin.browser, id, ` ${REASON} `);
    const lines = write.mock.calls.map(([line]) => String(line));
    write.mockRestore();
    expect(response.status).toBe(200);
    expect(await readSuccess(response)).toMatchObject({ isRefused: true, refusalReason: REASON });
    expect(lines).toContain('{"event":"success_refused"}\n');
    expect(lines.join('')).not.toContain(REASON);

    expect((await readSuccesses(author.browser))[0]).toMatchObject({ refusalReason: REASON });
    const [seenByStranger] = await readSuccesses(stranger.browser);
    expect(seenByStranger?.isRefused).toBe(true);
    expect(seenByStranger).not.toHaveProperty('refusalReason');
  });

  it('refuses the named success and no other', async () => {
    const { author, stranger, admin, task } = await setUpAdoptedTask();
    const refused = await declareSuccess(author.browser, task.id);
    const kept = await declareSuccess(stranger.browser, task.id);
    await askRefusal(admin.browser, refused.id, REASON);
    const refusalStateById = new Map(
      (await readSuccesses(author.browser)).map((read) => [read.id, read.isRefused]),
    );
    expect(refusalStateById.get(refused.id)).toBe(true);
    expect(refusalStateById.get(kept.id)).toBe(false);
  });

  it('lets the author declare again on the same day, and counts the new one', async () => {
    const { author, admin, task } = await setUpAdoptedTask('once');
    const { id } = await declareSuccess(author.browser, task.id);
    await askRefusal(admin.browser, id, REASON);
    expect((await askDeclaration(author.browser, task.id)).status).toBe(201);
    expect(await readRefusal(await askDeclaration(author.browser, task.id))).toBe('limit-reached');
    const areRefused = (await readSuccesses(author.browser)).map((read) => read.isRefused);
    expect(areRefused).toEqual([false, true]);
  });

  it('keeps the first reason when a second admin refuses too', async () => {
    const { author, admin, task } = await setUpAdoptedTask();
    const second = await signUpAdmin('Tonton Bricole');
    await second.browser.moveClock(TUESDAY_MORNING);
    const { id } = await declareSuccess(author.browser, task.id);
    await askRefusal(admin.browser, id, REASON);
    const late = await askRefusal(second.browser, id, 'Photo floue');
    expect(late.status).toBe(409);
    expect(await readRefusal(late)).toBe('success-already-refused');
    expect((await readSuccesses(author.browser))[0]?.refusalReason).toBe(REASON);
  });

  it('is refused to a visitor, a member and a former admin, and changes nothing', async () => {
    const { author, admin, task } = await setUpAdoptedTask();
    const { id } = await declareSuccess(author.browser, task.id);
    await giveAdminRight(admin.member.id, false);
    expect((await askRefusal(new Browser(), id, REASON)).status).toBe(401);
    expect((await askRefusal(author.browser, id, REASON)).status).toBe(403);
    expect((await askRefusal(admin.browser, id, REASON)).status).toBe(403);
    expect((await readSuccesses(author.browser))[0]?.isRefused).toBe(false);
  });

  it('needs a reason, a known success, and a month not yet over', async () => {
    const { author, admin, task } = await setUpAdoptedTask();
    const { id } = await declareSuccess(author.browser, task.id);
    expect((await askRefusal(admin.browser, id, '  ')).status).toBe(400);
    expect((await askRefusal(admin.browser, 'garage', REASON)).status).toBe(400);
    const unknown = await askRefusal(admin.browser, UNKNOWN_ID, REASON);
    expect(unknown.status).toBe(404);
    expect(await readRefusal(unknown)).toBe('success-not-found');
    await admin.browser.moveClock(PARIS_MIDNIGHT_OF_FEBRUARY);
    expect(await readRefusal(await askRefusal(admin.browser, id, REASON))).toBe('competition-over');
    expect((await readSuccesses(author.browser))[0]?.isRefused).toBe(false);
  });
});
