import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import {
  createFakeRecordDatabase,
  type FakeRecordDatabase,
} from './fake-record-database.test-utils';
import { deferred } from './queries/queries.test-utils';
import { openOutboxStorage } from './outbox.adapter';
import type { ChangeRequest, KeptChange, OutboxAlert } from './outbox.core';
import { createOutbox, type Outbox, type OutboxAttempt } from './outbox.store';

const DAY = 86_400_000;
const FIRST_RETRY = 1_000;

function request(title: string, overrides: Partial<ChangeRequest> = {}): ChangeRequest {
  return {
    root: 'tasks',
    method: 'PUT',
    path: '/api/tasks/1',
    body: JSON.stringify({ title }),
    headers: {},
    ...overrides,
  };
}

function answer(status = 200, body: unknown = {}): OutboxAttempt {
  return { kind: 'answered', response: Response.json(body, { status }) };
}

const CUT: OutboxAttempt = { kind: 'dropped', error: new TypeError('Failed to fetch') };

interface Phone {
  readonly database: FakeRecordDatabase;
  isOnline: boolean;
  memberId: string | null;
  readonly sent: KeptChange[];
  readonly rowsAtSend: string[][];
  readonly alerts: OutboxAlert[];
  reply: (change: KeptChange) => OutboxAttempt | Promise<OutboxAttempt>;
  readonly openApp: () => Outbox;
  readonly titles: () => unknown[];
}

const titleSchema = z.object({ title: z.string() });

function createPhone(): Phone {
  const phone: Phone = {
    database: createFakeRecordDatabase('key'),
    isOnline: true,
    memberId: 'member-1',
    sent: [],
    rowsAtSend: [],
    alerts: [],
    reply: () => answer(),
    openApp: () => {
      const outbox = createOutbox({
        storage: openOutboxStorage(phone.database),
        send: async (change) => {
          phone.sent.push(change);
          phone.rowsAtSend.push([...phone.database.rows.keys()]);
          return await phone.reply(change);
        },
        runExclusively: (_name, task) => task(),
        readMemberId: () => phone.memberId,
        isOnline: () => phone.isOnline,
        now: () => Date.now(),
        wait: (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds)),
        createKey: () => crypto.randomUUID(),
        buildSessionEndedResponse: () => new Response(null, { status: 401 }),
      });
      outbox.onAlert((alert) => phone.alerts.push(alert));
      return outbox;
    },
    titles: () =>
      phone.sent.map((change) => titleSchema.parse(JSON.parse(change.body ?? '{}')).title),
  };
  return phone;
}

function settleNow(milliseconds = 0): Promise<unknown> {
  return vi.advanceTimersByTimeAsync(milliseconds);
}

function watch(promise: Promise<unknown> | null): { status: 'pending' | 'settled' } {
  const watched: { status: 'pending' | 'settled' } = { status: 'pending' };
  void promise?.finally(() => {
    watched.status = 'settled';
  });
  return watched;
}

async function failFiveTimes() {
  const phone = createPhone();
  phone.reply = (change) => answer((change.body ?? '').includes('A') ? 500 : 200);
  const outbox = phone.openApp();
  const saving = watch(outbox.leave(request('A')));
  void outbox.leave(request('B'));
  await settleNow(3 * 60_000);
  return { phone, outbox, saving };
}

async function reopenAfter(milliseconds: number) {
  const phone = createPhone();
  phone.isOnline = false;
  void phone.openApp().leave(request('A'));
  await settleNow();
  await settleNow(milliseconds);
  phone.isOnline = true;
  const outbox = phone.openApp();
  void outbox.load();
  await settleNow();
  return { phone, outbox };
}

function saveOnce(phone: Phone) {
  const outbox = phone.openApp();
  const saving = async (): Promise<void> => {
    await Promise.resolve();
    await outbox.leave(request('A'));
  };
  return watch(outbox.whenAnsweredOrKept(saving()));
}

// @FollowsBlueprint test-pure-unit
describe('the outbox', () => {
  beforeEach(() => vi.useFakeTimers({ now: 1_000_000 }));
  afterEach(() => vi.useRealTimers());

  it('writes a change to the disk before its request leaves, and forgets it once answered', async () => {
    const phone = createPhone();
    const outbox = phone.openApp();

    const response = await outbox.leave(request('A'));
    await settleNow();

    expect(response?.status).toBe(200);
    expect(phone.rowsAtSend).toEqual([[phone.sent[0]?.key]]);
    expect(phone.database.rows.size).toBe(0);
  });

  it('keeps the change on the disk until the server answers', async () => {
    const phone = createPhone();
    phone.reply = () => new Promise(() => undefined);
    void phone.openApp().leave(request('A'));
    await settleNow();
    expect(phone.sent).toHaveLength(1);
    expect(phone.database.rows.size).toBe(1);
  });

  it('keeps nothing when nobody is signed in', () => {
    const phone = createPhone();
    phone.memberId = null;
    expect(phone.openApp().leave(request('A'))).toBeNull();
  });

  it('sends a dropped change again under the same key', async () => {
    const phone = createPhone();
    const replies = [CUT, answer()];
    phone.reply = () => replies.shift() ?? answer();
    const saving = phone.openApp().leave(request('A'));

    await settleNow(FIRST_RETRY);

    expect((await saving)?.status).toBe(200);
    expect(phone.sent).toHaveLength(2);
    expect(phone.sent[0]?.key).toBe(phone.sent[1]?.key);
  });

  it('takes a request without an answer after thirty seconds as dropped', async () => {
    const phone = createPhone();
    const replies = [new Promise<OutboxAttempt>(() => undefined), answer()];
    phone.reply = () => replies.shift() ?? answer();
    const saving = watch(phone.openApp().leave(request('A')));

    await settleNow(29_999);
    expect(phone.sent).toHaveLength(1);
    await settleNow(1 + FIRST_RETRY);

    expect(phone.sent).toHaveLength(2);
    expect(saving.status).toBe('settled');
  });

  it('sends nothing with no network, then everything in order when it returns', async () => {
    const phone = createPhone();
    phone.isOnline = false;
    const outbox = phone.openApp();
    void outbox.leave(request('A'));
    void outbox.leave(request('B'));
    void outbox.leave(request('C'));
    await settleNow(60_000);
    expect(phone.sent).toHaveLength(0);
    expect(outbox.read().waitingCount).toBe(3);

    phone.isOnline = true;
    outbox.resume();
    await settleNow();

    expect(phone.titles()).toEqual(['A', 'B', 'C']);
    expect(outbox.read().waitingCount).toBe(0);
  });

  it('sends one change of a root at a time, and never holds another root', async () => {
    const phone = createPhone();
    phone.reply = (change) => (change.root === 'tasks' ? new Promise(() => undefined) : answer());
    const outbox = phone.openApp();
    void outbox.leave(request('A'));
    void outbox.leave(request('B'));
    const song = watch(outbox.leave(request('Song', { root: 'songs', path: '/api/songs/1' })));

    await settleNow();

    expect(phone.titles()).toEqual(['A', 'Song']);
    expect(song.status).toBe('settled');
  });

  it('holds a change until the row it names is created under another root', async () => {
    const phone = createPhone();
    const songAnswer = deferred<OutboxAttempt>();
    phone.reply = (change) => (change.root === 'songs' ? songAnswer.promise : answer());
    const outbox = phone.openApp();
    const song = { root: 'songs', method: 'POST', path: '/api/songs' };
    void outbox.leave({ ...request('New'), ...song, body: '{"id":"song-9","title":"New"}' });
    const append = { root: 'setlists', method: 'POST', path: '/api/setlists/a/entries/batch' };
    void outbox.leave({
      ...request(''),
      ...append,
      body: '{"title":"Append","songIds":["song-9"]}',
    });
    await settleNow();
    expect(phone.titles()).toEqual(['New']);

    songAnswer.resolve(answer());
    await settleNow();

    expect(phone.titles()).toEqual(['New', 'Append']);
  });

  it('sends the changes of a closed app first at the next opening, in their order', async () => {
    const phone = createPhone();
    phone.isOnline = false;
    const closed = phone.openApp();
    for (const title of ['A', 'B', 'C']) void closed.leave(request(title));
    await settleNow();
    expect(phone.database.rows.size).toBe(3);

    phone.isOnline = true;
    const reopened = phone.openApp();
    const refreshed: string[] = [];
    reopened.onRootOutdated((root) => refreshed.push(root));
    void reopened.load();
    await settleNow();
    void reopened.leave(request('D'));
    await settleNow();

    expect(phone.titles()).toEqual(['A', 'B', 'C', 'D']);
    expect(refreshed).toEqual(['tasks']);
    expect(phone.database.rows.size).toBe(0);
  });

  it('keeps a new change behind the ones of the disk when the clock went back', async () => {
    const phone = createPhone();
    phone.isOnline = false;
    const outbox = phone.openApp();
    void outbox.leave(request('A'));
    vi.setSystemTime(10);
    void outbox.leave(request('B'));
    phone.isOnline = true;
    outbox.resume();
    await settleNow();
    expect(phone.titles()).toEqual(['A', 'B']);
  });

  it('asks for fresh reads once a later change was behind the answer, and never for a lone one', async () => {
    const outbox = createPhone().openApp();
    const outdated: string[] = [];
    outbox.onRootOutdated((root) => outdated.push(root));
    await outbox.leave(request('A'));
    await settleNow();
    expect(outdated).toEqual([]);

    void outbox.leave(request('B'));
    void outbox.leave(request('C'));
    await settleNow();
    expect(outdated).toEqual(['tasks']);
  });

  it('hands a quick refusal to the screen alone', async () => {
    const phone = createPhone();
    phone.reply = () => answer(409);
    const outbox = phone.openApp();
    expect((await outbox.leave(request('A')))?.status).toBe(409);
    await settleNow();
    expect(outbox.read().refused).toEqual([]);
    expect(phone.alerts).toEqual([]);
  });

  it('keeps a refusal the screen no longer waits for, until it is dismissed', async () => {
    const phone = createPhone();
    phone.isOnline = false;
    phone.reply = () => answer(409);
    const outbox = phone.openApp();
    const outdated: string[] = [];
    outbox.onRootOutdated((root) => outdated.push(root));
    void outbox.leave(request('A'));
    await settleNow();
    phone.isOnline = true;
    outbox.resume();
    await settleNow();

    expect(outdated).toEqual(['tasks']);
    const [refused] = outbox.read().refused;
    expect(refused).toMatchObject({ title: 'A', root: 'tasks', canSendAgain: false });
    expect(phone.alerts).toEqual([]);

    await outbox.dismissRefusal(refused?.key ?? '');
    expect(outbox.read().refused).toEqual([]);
    expect(phone.database.rows.size).toBe(0);
  });

  it('says and reports a refusal received after a restart, and still says it at the next opening', async () => {
    const phone = createPhone();
    phone.isOnline = false;
    void phone.openApp().leave(request('A'));
    await settleNow();
    phone.isOnline = true;
    phone.reply = () => answer(404);

    const reopened = phone.openApp();
    void reopened.load();
    await settleNow();

    expect(reopened.read().refused).toHaveLength(1);
    expect(phone.alerts).toMatchObject([{ kind: 'refused', status: 404 }]);
    const again = phone.openApp();
    void again.load();
    await settleNow();
    expect(again.read().refused).toHaveLength(1);
    expect(phone.sent).toHaveLength(1);
  });

  describe('when a deletion answers that the row is missing', () => {
    const deletion = { ...request('A'), method: 'DELETE', body: null };

    it('is done when an earlier send lost its answer, before and after a restart', async () => {
      const phone = createPhone();
      const replies = [CUT, answer(404), CUT, answer(404)];
      phone.reply = () => replies.shift() ?? answer();
      const saving = phone.openApp().leave(deletion);
      await settleNow(60_000);
      expect((await saving)?.status).toBe(200);
      expect(phone.database.rows.size).toBe(0);

      phone.isOnline = false;
      void phone.openApp().leave(deletion);
      await settleNow();
      phone.isOnline = true;
      const reopened = phone.openApp();
      void reopened.load();
      await settleNow(60_000);
      expect(reopened.read()).toMatchObject({ waitingCount: 0, refused: [] });
      expect(phone.alerts).toEqual([]);
    });

    it('is a refusal on the first send', async () => {
      const phone = createPhone();
      phone.reply = () => answer(404);
      expect((await phone.openApp().leave(deletion))?.status).toBe(404);
    });
  });

  describe('when the server keeps failing', () => {
    it('gives up after five answers and lets the next change go', async () => {
      const { phone, outbox, saving } = await failFiveTimes();

      expect(phone.titles()).toEqual(['A', 'A', 'A', 'A', 'A', 'B']);
      expect(saving.status).toBe('settled');
      expect(outbox.read().refused).toMatchObject([{ title: 'A', canSendAgain: true }]);
      expect(phone.database.rows.size).toBe(1);
    });

    it('sends the change again when the member asks', async () => {
      const { phone, outbox } = await failFiveTimes();
      phone.reply = () => answer();

      await outbox.sendAgain(outbox.read().refused[0]?.key ?? '');
      await settleNow();

      expect(phone.titles().at(-1)).toBe('A');
      expect(outbox.read().refused).toEqual([]);
      expect(phone.database.rows.size).toBe(0);
    });

    it('never counts a network cut toward the five', async () => {
      const phone = createPhone();
      const replies = [...Array.from({ length: 4 }, () => answer(503)), CUT, CUT, CUT, CUT];
      phone.reply = () => replies.shift() ?? answer();
      const outbox = phone.openApp();
      const saving = outbox.leave(request('A'));
      await settleNow(10 * 60_000);

      expect(phone.sent).toHaveLength(9);
      expect((await saving)?.status).toBe(200);
      expect(outbox.read().refused).toEqual([]);
    });
  });

  it('ignores a request to send again a change the server refused', async () => {
    const phone = createPhone();
    phone.isOnline = false;
    void phone.openApp().leave(request('A'));
    await settleNow();
    phone.isOnline = true;
    phone.reply = () => answer(422);
    const outbox = phone.openApp();
    void outbox.load();
    await settleNow();
    await outbox.sendAgain(outbox.read().refused[0]?.key ?? '');
    await settleNow();
    expect(phone.sent).toHaveLength(1);
  });

  describe('when the member signs out', () => {
    it('keeps the change for the same member, and hides it from another one', async () => {
      const phone = createPhone();
      phone.isOnline = false;
      const outbox = phone.openApp();
      const saving = outbox.leave(request('A'));
      await settleNow();

      phone.memberId = null;
      outbox.releaseCallers();
      expect((await saving)?.status).toBe(401);

      phone.isOnline = true;
      phone.memberId = 'member-2';
      outbox.resume();
      await settleNow(60_000);
      expect(phone.sent).toEqual([]);
      expect(outbox.read()).toMatchObject({ waitingCount: 0, refused: [] });

      phone.memberId = 'member-1';
      outbox.resume();
      await settleNow();
      expect(phone.titles()).toEqual(['A']);
    });

    it('stops at an ended session without losing the change', async () => {
      const phone = createPhone();
      phone.reply = () => ({ kind: 'session-ended' });
      void phone.openApp().leave(request('A'));
      await settleNow(60_000);
      expect(phone.sent).toHaveLength(1);
      expect(phone.database.rows.size).toBe(1);
    });
  });

  it('sends a change the disk refused, and tells Sentry it was at risk', async () => {
    const phone = createPhone();
    phone.database.fail({ write: new DOMException('full', 'QuotaExceededError') });
    const response = await phone.openApp().leave(request('A'));
    expect(response?.status).toBe(200);
    expect(phone.alerts).toMatchObject([{ kind: 'not-kept' }]);
  });

  describe('a change that waited long', () => {
    it('is reported after a day and still sent', async () => {
      const { phone } = await reopenAfter(DAY + 1);
      expect(phone.alerts.map((alert) => alert.kind)).toEqual(['overdue']);
      expect(phone.sent).toHaveLength(1);
    });

    it('stays silent before a day', async () => {
      const { phone } = await reopenAfter(DAY - 60_000);
      expect(phone.alerts).toEqual([]);
    });

    it('is told to the member instead of sent after fourteen days', async () => {
      const { phone, outbox } = await reopenAfter(14 * DAY + 1);
      expect(phone.sent).toEqual([]);
      expect(outbox.read().refused).toHaveLength(1);
      expect(phone.alerts).toMatchObject([{ kind: 'overdue' }, { kind: 'refused', status: null }]);
    });
  });

  it('holds a read until no change waits under the roots it reads', async () => {
    const phone = createPhone();
    phone.isOnline = false;
    const outbox = phone.openApp();
    void outbox.leave(request('A'));
    const taskRead = watch(outbox.whenNothingWaits(['tasks']));
    const songRead = watch(outbox.whenNothingWaits(['songs']));
    await settleNow();
    expect([taskRead.status, songRead.status]).toEqual(['pending', 'settled']);

    phone.isOnline = true;
    outbox.resume();
    await settleNow();
    expect(taskRead.status).toBe('settled');
  });

  describe('whenAnsweredOrKept', () => {
    it('lets the screen go on as soon as the change is on the disk with no network', async () => {
      const phone = createPhone();
      phone.isOnline = false;
      const screen = saveOnce(phone);
      await settleNow();
      expect(screen.status).toBe('settled');
      expect(phone.database.rows.size).toBe(1);
    });

    it('waits about two seconds for a slow answer', async () => {
      const phone = createPhone();
      phone.reply = () => new Promise(() => undefined);
      const screen = saveOnce(phone);
      await settleNow(2_000);
      expect(screen.status).toBe('pending');
      await settleNow(200);
      expect(screen.status).toBe('settled');
    });

    it('passes on a refusal that comes in time', async () => {
      const outbox = createPhone().openApp();
      const refusal = new Error('refused');
      await expect(outbox.whenAnsweredOrKept(Promise.reject(refusal))).rejects.toBe(refusal);
    });
  });

  it('recounts what waits when the network leaves', async () => {
    const phone = createPhone();
    phone.reply = () => new Promise(() => undefined);
    const outbox = phone.openApp();
    void outbox.leave(request('A'));
    await settleNow();
    expect(outbox.read().waitingCount).toBe(0);
    phone.isOnline = false;
    outbox.refresh();
    expect(outbox.read().waitingCount).toBe(1);
    expect(outbox.readOnServer().waitingCount).toBe(0);
  });
});
