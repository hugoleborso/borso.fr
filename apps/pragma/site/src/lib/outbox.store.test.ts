import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { deferred } from './queries/queries.test-utils';
import type { OutboxAttempt } from './outbox-attempt.utils';
import {
  answer,
  createPhone,
  CUT,
  OTHER_ROW,
  type Phone,
  request,
  ROW,
  settleNow,
  watch,
} from './outbox-phone.test-utils';

const DAY = 86_400_000;
const FIRST_RETRY = 1_000;
const MINUTE = 60_000;

const FULL = new DOMException('full', 'QuotaExceededError');

async function failForTenMinutes() {
  const phone = createPhone();
  phone.reply = (change) => answer((change.body ?? '').includes('A') ? 500 : 200);
  const outbox = phone.openApp();
  const saving = watch(outbox.leave(request('A', { path: ROW })));
  void outbox.leave(request('B', { path: ROW }));
  void outbox.leave(request('C', { path: OTHER_ROW }));
  await settleNow(11 * MINUTE);
  return { phone, outbox, saving };
}

function sentAfterTheFailures(phone: Phone): unknown[] {
  const titles = phone.titles();
  return titles.slice(titles.indexOf('C'));
}

async function openUnreadable() {
  const phone = createPhone();
  phone.isOnline = false;
  void phone.openApp().leave(request('A'));
  await settleNow(1);
  phone.isOnline = true;
  phone.database.fail({ read: new DOMException('broken', 'UnknownError') });
  const outbox = phone.openApp();
  void outbox.load();
  await settleNow();
  return { phone, outbox };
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

async function reopenWithTheNetwork(closing: Phone): Promise<string[]> {
  const phone = closing;
  expect(phone.alerts).toEqual([]);
  phone.closeEveryApp();
  phone.reply = () => answer();
  const [first, second] = [phone.openApp(), phone.openApp()];
  for (const tab of [first, second]) {
    void tab.load();
    tab.noteServerAnswer();
  }
  await settleNow(MINUTE);
  return phone.alerts.map(({ kind, status }) => `${kind} ${status}`);
}

async function openCutWithAChangeAged(age: number): Promise<Phone> {
  const phone = createPhone();
  phone.isOnline = false;
  void phone.openApp().leave(request('A', { path: ROW }));
  await settleNow(1);
  phone.closeEveryApp();
  await settleNow(age);
  phone.isOnline = true;
  phone.reply = () => CUT;
  void phone.openApp().load();
  await settleNow(MINUTE);
  return phone;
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

  it('keeps a quick refusal too, with what was typed, and reports nothing', async () => {
    const phone = createPhone();
    phone.reply = () => answer(409);
    const outbox = phone.openApp();
    expect((await outbox.leave(request('A')))?.status).toBe(409);
    await settleNow();
    expect(outbox.read().refused).toMatchObject([{ typedTexts: ['A'], canSendAgain: false }]);
    expect(phone.alerts).toEqual([]);
  });

  it('keeps what the server answered with the refusal, through a restart', async () => {
    const phone = createPhone();
    phone.reply = () => answer(409, { error: 'deezer-track-taken' });
    void phone.openApp().leave(request('A'));
    await settleNow();
    phone.closeEveryApp();
    const reopened = phone.openApp();
    void reopened.load();
    await settleNow();
    expect(reopened.read().refused).toMatchObject([
      { refusedWith: { error: 'deezer-track-taken' } },
    ]);
  });

  it('counts a change sent again and refused again once, and other words apart', async () => {
    const phone = createPhone();
    phone.reply = () => answer(409);
    const outbox = phone.openApp();
    for (const title of ['A', 'A', 'B']) {
      void outbox.leave(request(title));
      await settleNow();
    }
    expect(outbox.read().refused.map(({ typedTexts }) => typedTexts)).toEqual([['A'], ['B']]);
  });

  it('drops a refusal once the same change goes through', async () => {
    const phone = createPhone();
    phone.reply = () => answer(409);
    const outbox = phone.openApp();
    void outbox.leave(request('A'));
    await settleNow();
    phone.reply = () => answer(200);
    void outbox.leave(request('B'));
    await settleNow();
    expect(outbox.read().refused).toEqual([]);
    expect(phone.database.rows.size).toBe(0);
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
    expect(refused).toMatchObject({ typedTexts: ['A'], root: 'tasks', canSendAgain: false });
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

  describe('when the server keeps answering 500', () => {
    it('sets the change aside after ten minutes, holds its row and lets the others go', async () => {
      const { phone, outbox, saving } = await failForTenMinutes();

      expect(sentAfterTheFailures(phone)).toEqual(['C']);
      expect(saving.status).toBe('settled');
      expect(outbox.read()).toMatchObject({
        waitingCount: 1,
        refused: [{ typedTexts: ['A'], canSendAgain: true }],
      });
      expect(phone.database.rows.size).toBe(2);
    });

    it('still waits after nine minutes, however many answers came', async () => {
      const phone = createPhone();
      phone.reply = () => answer(500);
      const outbox = phone.openApp();
      void outbox.leave(request('A'));
      await settleNow(9 * MINUTE);
      expect(phone.sent.length).toBeGreaterThan(5);
      expect(outbox.read()).toMatchObject({ waitingCount: 1, refused: [] });
    });

    it('sends the change again before the later one of its row when the member asks', async () => {
      const { phone, outbox } = await failForTenMinutes();
      phone.reply = () => answer();

      await outbox.sendAgain(outbox.read().refused[0]?.key ?? '');
      await settleNow();

      expect(sentAfterTheFailures(phone)).toEqual(['C', 'A', 'B']);
      expect(outbox.read()).toMatchObject({ waitingCount: 0, refused: [] });
      expect(phone.database.rows.size).toBe(0);
    });

    it('gives a change sent again its ten minutes anew', async () => {
      const { outbox } = await failForTenMinutes();
      await outbox.sendAgain(outbox.read().refused[0]?.key ?? '');
      await settleNow(9 * MINUTE);
      expect(outbox.read()).toMatchObject({ waitingCount: 2, refused: [] });
    });

    it('sends the later change of the row when the member drops the first', async () => {
      const { phone, outbox } = await failForTenMinutes();
      await outbox.dismissRefusal(outbox.read().refused[0]?.key ?? '');
      await settleNow();

      expect(sentAfterTheFailures(phone)).toEqual(['C', 'B']);
      expect(outbox.read()).toMatchObject({ waitingCount: 0, refused: [] });
    });

    it('still holds the row after a restart', async () => {
      const { phone } = await failForTenMinutes();
      const reopened = phone.openApp();
      void reopened.load();
      await settleNow(5 * MINUTE);

      expect(sentAfterTheFailures(phone)).toEqual(['C']);
      expect(reopened.read()).toMatchObject({ waitingCount: 1, refused: [{ typedTexts: ['A'] }] });
    });

    it('goes on counting after a restart', async () => {
      const phone = createPhone();
      phone.reply = () => answer(500);
      void phone.openApp().leave(request('A'));
      await settleNow(1_000);
      const sentBefore = phone.sent.length;
      const [closed] = phone.database.rows.values();
      expect(closed).toMatchObject({
        serverErrors: { count: sentBefore, since: 1_000_000 },
      });

      const later = createPhone();
      later.database.rows.set('kept', { ...Object(closed), key: 'kept' });
      later.reply = () => answer(500);
      vi.setSystemTime(1_000_000 + 11 * MINUTE);
      const reopened = later.openApp();
      void reopened.load();
      await settleNow(5_000);

      expect([sentBefore, later.sent.length]).toEqual([2, 3]);
      expect(reopened.read().refused).toMatchObject([{ typedTexts: ['A'], canSendAgain: true }]);
    });
  });

  it.each([408, 429, 502, 503, 504])('waits as long as the server answers %i', async (status) => {
    const phone = createPhone();
    phone.reply = () => answer(status);
    const outbox = phone.openApp();
    const saving = outbox.leave(request('A'));
    await settleNow(60 * MINUTE);
    expect(outbox.read()).toMatchObject({ waitingCount: 1, refused: [] });

    phone.reply = () => answer();
    await settleNow(MINUTE);
    expect((await saving)?.status).toBe(200);
  });

  it('waits as long as the network is cut', async () => {
    const phone = createPhone();
    phone.reply = () => CUT;
    const outbox = phone.openApp();
    void outbox.leave(request('A'));
    await settleNow(60 * MINUTE);
    expect(outbox.read()).toMatchObject({ waitingCount: 1, refused: [] });
  });

  describe('when the disk cannot be read at the opening', () => {
    it('reads it again by itself, and sends what it held before a newer change', async () => {
      const { phone, outbox } = await openUnreadable();
      void outbox.leave(request('B'));
      await settleNow();
      expect(phone.sent).toEqual([]);

      phone.database.fail({});
      await settleNow(FIRST_RETRY);
      expect(phone.titles()).toEqual(['A', 'B']);
      expect(phone.alerts).toEqual([]);
    });

    it('reads it again at once when the network returns', async () => {
      const { phone, outbox } = await openUnreadable();
      phone.database.fail({});
      outbox.resume();
      await settleNow();
      expect(phone.titles()).toEqual(['A']);
    });

    it('tells Sentry once when it keeps failing, lets new changes leave, and sends another row later', async () => {
      const { phone, outbox } = await openUnreadable();
      const saving = watch(outbox.leave(request('B', { path: OTHER_ROW })));
      await settleNow(5 * MINUTE);
      expect(phone.alerts).toMatchObject([{ kind: 'not-read', errorName: 'UnknownError' }]);
      expect(phone.titles()).toEqual(['B']);
      expect(saving.status).toBe('settled');

      phone.database.fail({});
      await settleNow(MINUTE);
      expect(phone.titles()).toEqual(['B', 'A']);
      expect(phone.alerts).toHaveLength(1);
    });

    it('does not hold the reads of the screens', async () => {
      const { outbox } = await openUnreadable();
      const read = watch(outbox.whenNothingWaits(['tasks']));
      await settleNow();
      expect(read.status).toBe('settled');
    });
  });

  it('keeps sending what it knows when the disk stops answering later', async () => {
    const phone = createPhone();
    phone.isOnline = false;
    void phone.openApp().leave(request('A'));
    await settleNow();
    const outbox = phone.openApp();
    void outbox.load();
    await settleNow();
    phone.database.fail({ read: new DOMException('broken', 'UnknownError') });
    phone.isOnline = true;
    outbox.resume();
    await settleNow();
    expect(phone.titles()).toEqual(['A']);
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
    phone.database.fail({ write: FULL });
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
      outbox.noteServerAnswer();
      expect(phone.sent).toEqual([]);
      expect(outbox.read().refused).toHaveLength(1);
      expect(phone.alerts).toMatchObject([{ kind: 'overdue' }, { kind: 'refused', status: null }]);
    });

    it('is told instead of sent after fourteen days in a tab left open too', async () => {
      const phone = createPhone();
      phone.isOnline = false;
      const outbox = phone.openApp();
      const saving = outbox.leave(request('A'));
      await settleNow(14 * DAY + 1);
      phone.isOnline = true;
      outbox.resume();
      await settleNow();

      expect(phone.sent).toEqual([]);
      expect((await saving)?.status).toBe(408);
      expect(outbox.read()).toMatchObject({ waitingCount: 0, refused: [{ typedTexts: ['A'] }] });
    });
  });

  describe('an alert raised while every request is cut, though the browser says it is online', () => {
    it('about a change that waits for a day leaves once the server answers', async () => {
      const phone = createPhone();
      phone.reply = () => CUT;
      void phone.openApp().leave(request('A'));
      await settleNow(DAY + 60 * MINUTE);
      expect(phone.alerts).toEqual([]);

      phone.reply = () => answer();
      await settleNow(MINUTE);
      expect(phone.alerts.map((alert) => alert.kind)).toEqual(['overdue']);
    });

    it('about a full disk leaves once the server answers', async () => {
      const phone = createPhone();
      phone.reply = () => CUT;
      phone.database.fail({ write: FULL });
      void phone.openApp().leave(request('A'));
      await settleNow(5 * MINUTE);
      expect(phone.alerts).toEqual([]);

      phone.reply = () => answer();
      await settleNow(MINUTE);
      expect(phone.alerts.map((alert) => alert.kind)).toEqual(['not-kept']);
    });

    it('about an unreadable disk leaves once the server answers', async () => {
      const { phone, outbox } = await openUnreadable();
      phone.reply = () => CUT;
      void outbox.leave(request('B'));
      await settleNow(5 * MINUTE);
      expect(phone.alerts).toEqual([]);

      phone.reply = () => answer(503);
      await settleNow(MINUTE);
      expect(phone.alerts.map((alert) => alert.kind)).toEqual(['not-read']);
    });

    it('leaves at the end of the session, which the server answered too', async () => {
      const phone = createPhone();
      phone.database.fail({ write: FULL });
      phone.reply = () => ({ kind: 'session-ended' });
      void phone.openApp().leave(request('A'));
      await settleNow();
      expect(phone.alerts.map((alert) => alert.kind)).toEqual(['not-kept']);
    });
  });

  describe('a change that waits behind one set aside, in a tab left open', () => {
    it('is reported after a day, though nothing else runs', async () => {
      const { phone, outbox } = await failForTenMinutes();
      const asideKey = outbox.read().refused[0]?.key;
      const heldKey = [...phone.database.rows.keys()].find((key) => key !== asideKey);
      await settleNow(DAY - 12 * MINUTE);
      outbox.noteServerAnswer();
      expect(phone.alerts).toEqual([]);

      await settleNow(2 * MINUTE);
      outbox.noteServerAnswer();
      expect(phone.alerts).toMatchObject([{ kind: 'overdue', key: heldKey }]);
    });

    it('keeps the screens on the copy they hold until the member drops the first', async () => {
      const { phone, outbox } = await failForTenMinutes();
      const read = watch(outbox.whenNothingWaits(['tasks']));
      await settleNow(3 * 60 * MINUTE);
      expect(read.status).toBe('pending');

      phone.closeEveryApp();
      const reopened = phone.openApp();
      void reopened.load();
      const readAgain = watch(reopened.whenNothingWaits(['tasks']));
      await settleNow(MINUTE);
      expect(readAgain.status).toBe('pending');

      await reopened.dismissRefusal(reopened.read().refused[0]?.key ?? '');
      await settleNow();
      expect(readAgain.status).toBe('settled');
    });
  });

  describe('an alert raised with no network', () => {
    it('is delivered when the network returns in the same opening', async () => {
      const phone = createPhone();
      phone.isOnline = false;
      phone.database.fail({ write: FULL });
      const outbox = phone.openApp();
      void outbox.leave(request('A'));
      await settleNow(DAY + 1);
      outbox.resume();
      await settleNow();
      expect(phone.alerts).toEqual([]);

      phone.isOnline = true;
      outbox.resume();
      await settleNow();
      expect(phone.alerts.map((alert) => alert.kind)).toEqual(['not-kept', 'overdue']);
    });

    it('is delivered by a later opening when the application closed in between', async () => {
      const phone = createPhone();
      phone.isOnline = false;
      void phone.openApp().leave(request('A'));
      await settleNow(DAY + 1);
      void phone.openApp().load();
      await settleNow();
      expect(phone.alerts).toEqual([]);

      phone.isOnline = true;
      void phone.openApp().load();
      await settleNow();
      expect(phone.alerts.map((alert) => alert.kind)).toEqual(['overdue']);
    });
  });

  describe('an alert raised while every request is cut, in an application closed before the network returns', () => {
    it('about a change overdue is delivered once by the two tabs opened next', async () => {
      const phone = await openCutWithAChangeAged(DAY + 1);
      expect(await reopenWithTheNetwork(phone)).toEqual(['overdue null']);
    });

    it('about a change older than fourteen days is delivered', async () => {
      const phone = await openCutWithAChangeAged(14 * DAY + 1);
      expect(await reopenWithTheNetwork(phone)).toEqual(['overdue null', 'refused null']);
    });

    it('about a change set aside because a newer one left is delivered', async () => {
      const phone = createPhone();
      phone.reply = () => CUT;
      phone.database.fail({ write: FULL });
      const first = phone.openApp();
      void first.leave(request('A', { path: ROW }));
      await settleNow(1);
      void phone.openApp().leave(request('B', { path: ROW }));
      await settleNow(5 * MINUTE);
      expect(first.read().refused).toMatchObject([{ typedTexts: ['A'] }]);
      expect(await reopenWithTheNetwork(phone)).toEqual([
        'not-kept null',
        'not-kept null',
        'refused null',
      ]);
    });

    it('about a full disk is delivered', async () => {
      const phone = createPhone();
      phone.reply = () => CUT;
      phone.database.fail({ write: FULL });
      void phone.openApp().leave(request('A'));
      await settleNow(MINUTE);
      phone.database.fail({});
      expect(await reopenWithTheNetwork(phone)).toEqual(['not-kept null']);
    });

    it('about an unreadable disk is delivered', async () => {
      const { phone } = await openUnreadable();
      phone.reply = () => CUT;
      await settleNow(MINUTE);
      phone.database.fail({});
      expect(await reopenWithTheNetwork(phone)).toEqual(['not-read null']);
    });
  });

  it('says at once that the server refused a change after a restart, and not again later', async () => {
    const phone = createPhone();
    phone.isOnline = false;
    void phone.openApp().leave(request('A'));
    await settleNow(1);
    phone.closeEveryApp();
    phone.isOnline = true;
    phone.reply = () => answer(409);
    void phone.openApp().load();
    await settleNow(MINUTE);
    expect(phone.alerts).toMatchObject([{ kind: 'refused', status: 409 }]);

    phone.closeEveryApp();
    const reopened = phone.openApp();
    void reopened.load();
    reopened.noteServerAnswer();
    await settleNow(MINUTE);
    expect(phone.alerts).toHaveLength(1);
  });

  it('puts a new change after what already left, though the clock of the phone went back', async () => {
    const phone = createPhone();
    void phone.openApp().leave(request('A', { path: ROW }));
    await settleNow(MINUTE);
    phone.closeEveryApp();
    vi.setSystemTime(Date.now() - DAY);
    const reopened = phone.openApp();
    void reopened.leave(request('B', { path: ROW }));
    await settleNow(MINUTE);
    expect(phone.titles()).toEqual(['A', 'B']);
    expect(reopened.read().refused).toEqual([]);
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
