import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  answer,
  createPhone,
  CUT,
  OTHER_ROW,
  type Phone,
  request,
  ROW,
  settleNow,
} from './outbox-phone.test-utils';
import { isSetAsideAnswer } from './outbox.core';
import type { Outbox } from './outbox.store';

const MINUTE = 60_000;
const LONGEST_PAUSE = 30_000;
const TROUBLE_LONG_ENOUGH_TO_LEAVE_WITHOUT_THE_DISK = MINUTE;

const UNREADABLE = (phone: Phone): void =>
  phone.database.fail({ read: new DOMException('broken', 'UnknownError') });
const FULL = { write: new DOMException('full', 'QuotaExceededError') };
const SILENT = (phone: Phone): void => phone.database.goSilent();

function repairDisk(phone: Phone): void {
  phone.database.fail({});
  phone.database.answerAgain();
}

function isTitled(change: { readonly body: string | null }, title: string): boolean {
  return change.body === request(title).body;
}

async function closeWithAWaiting(): Promise<Phone> {
  const phone = createPhone();
  phone.isOnline = false;
  void phone.openApp().leave(request('A', { path: ROW }));
  await settleNow(1);
  phone.closeEveryApp();
  phone.isOnline = true;
  return phone;
}

async function openAndLeave(phone: Phone, title: string, path = ROW): Promise<Outbox> {
  const outbox = phone.openApp();
  void outbox.load();
  void outbox.leave(request(title, { path }));
  await settleNow(TROUBLE_LONG_ENOUGH_TO_LEAVE_WITHOUT_THE_DISK);
  return outbox;
}

async function openAndSettle(phone: Phone): Promise<Outbox> {
  const outbox = phone.openApp();
  void outbox.load();
  await settleNow(MINUTE);
  return outbox;
}

const A_SET_ASIDE = { refused: [{ typedTexts: ['A'], canSendAgain: true }] };
const NOTHING_LEFT = { waitingCount: 0, refused: [] };

async function setAsideInFirstTab() {
  const phone = createPhone();
  phone.reply = (change) => answer(isTitled(change, 'A') ? 500 : 200);
  const first = phone.openApp();
  void first.leave(request('A', { path: ROW }));
  await settleNow(11 * MINUTE);
  const sentBefore = phone.sent.length;
  return { phone, first, sentSince: () => phone.titles().slice(sentBefore) };
}

function createFullPhone(): Phone {
  const phone = createPhone();
  phone.database.fail(FULL);
  return phone;
}

async function closeThenFillTheDisk(): Promise<Phone> {
  const phone = await closeWithAWaiting();
  phone.database.fail(FULL);
  return phone;
}

const countAttempts = async (tabs: number): Promise<number> => {
  const phone = createPhone();
  phone.doTabsHearEachOther = true;
  phone.reply = () => answer(503);
  const [first] = Array.from({ length: tabs }, () => phone.openApp());
  void first?.leave(request('A', { path: ROW }));
  await settleNow(9 * MINUTE);
  phone.closeEveryApp();
  return phone.sent.length;
};

// @FollowsBlueprint test-pure-unit
describe('two troubles at once', () => {
  beforeEach(() => vi.useFakeTimers({ now: 1_000_000 }));
  afterEach(() => vi.useRealTimers());

  describe.each([
    ['cannot be read', UNREADABLE],
    ['does not answer', SILENT],
  ] as const)('a disk that %s', (_case, breakDisk) => {
    it('never lets an older change overwrite a newer one of its row that already left', async () => {
      const phone = await closeWithAWaiting();
      breakDisk(phone);
      const outbox = await openAndLeave(phone, 'B');
      expect(phone.titles()).toEqual(['B']);

      repairDisk(phone);
      await settleNow(10 * MINUTE);
      expect(phone.titles()).toEqual(['B']);
      expect(outbox.read()).toMatchObject({ waitingCount: 0, ...A_SET_ASIDE });

      await outbox.sendAgain(outbox.read().refused[0]?.key ?? '');
      await settleNow();
      expect(phone.titles()).toEqual(['B', 'A']);
      expect(outbox.read()).toMatchObject(NOTHING_LEFT);
    });

    it('sends normally an older change of another row', async () => {
      const phone = await closeWithAWaiting();
      breakDisk(phone);
      const outbox = await openAndLeave(phone, 'B', OTHER_ROW);
      repairDisk(phone);
      await settleNow(MINUTE);
      expect(phone.titles()).toEqual(['B', 'A']);
      expect(outbox.read()).toMatchObject(NOTHING_LEFT);
    });

    it('and a cut network: the newer change that left without an answer still counts as gone', async () => {
      const phone = await closeWithAWaiting();
      breakDisk(phone);
      phone.reply = () => CUT;
      const outbox = await openAndLeave(phone, 'B');
      repairDisk(phone);
      await settleNow(MINUTE);
      phone.reply = () => answer();
      await settleNow(MINUTE);
      expect(phone.titles()).not.toContain('A');
      expect(outbox.read()).toMatchObject({ waitingCount: 1, ...A_SET_ASIDE });

      await outbox.dismissRefusal(outbox.read().refused[0]?.key ?? '');
      await settleNow();
      expect(outbox.read()).toMatchObject(NOTHING_LEFT);
      expect(phone.titles()).not.toContain('A');
    });

    it('and a server that keeps answering 500: both changes are set aside, in their order', async () => {
      const phone = await closeWithAWaiting();
      breakDisk(phone);
      phone.reply = () => answer(500);
      const outbox = await openAndLeave(phone, 'B');
      await settleNow(15 * MINUTE);
      repairDisk(phone);
      await settleNow(MINUTE);
      expect(phone.titles()).not.toContain('A');
      expect(outbox.read().refused).toMatchObject([{ typedTexts: ['A'] }, { typedTexts: ['B'] }]);
    });

    it('and a reopened application: it still knows that the newer change left', async () => {
      const phone = await closeWithAWaiting();
      breakDisk(phone);
      await openAndLeave(phone, 'B');
      phone.closeEveryApp();
      repairDisk(phone);
      const reopened = await openAndSettle(phone);
      expect(phone.titles()).toEqual(['B']);
      expect(reopened.read()).toMatchObject(A_SET_ASIDE);

      await reopened.sendAgain(reopened.read().refused[0]?.key ?? '');
      phone.closeEveryApp();
      const last = await openAndSettle(phone);
      expect(phone.titles().at(-1)).toBe('A');
      expect(last.read()).toMatchObject(NOTHING_LEFT);
    });

    it('and a second tab: the tab that holds the older change does not send it either', async () => {
      const phone = createPhone();
      phone.reply = (change) => (isTitled(change, 'A') ? CUT : answer());
      const first = phone.openApp();
      const saving = first.leave(request('A', { path: ROW }));
      await settleNow(1);
      breakDisk(phone);
      await openAndLeave(phone, 'B');
      expect(phone.titles()).toContain('B');

      const sentBefore = phone.sent.length;
      phone.reply = () => answer();
      await settleNow(5 * MINUTE);
      expect(phone.titles().slice(sentBefore)).not.toContain('A');
      expect(first.read()).toMatchObject(A_SET_ASIDE);
      expect((await saving)?.ok).toBe(false);
    });

    it('and another member: the change of the first is neither sent nor shown until they return', async () => {
      const phone = await closeWithAWaiting();
      phone.memberId = 'member-2';
      breakDisk(phone);
      const outbox = await openAndLeave(phone, 'B');
      repairDisk(phone);
      await settleNow(5 * MINUTE);
      expect(phone.titles()).toEqual(['B']);
      expect(outbox.read()).toMatchObject(NOTHING_LEFT);

      phone.signOut(outbox);
      phone.signIn(outbox, 'member-1');
      await settleNow(MINUTE);
      expect(phone.titles()).toEqual(['B', 'A']);
      expect(phone.sent.map((change) => change.memberId)).toEqual(['member-2', 'member-1']);
    });
  });

  describe('a disk that refuses writes', () => {
    it('and cannot be read either: the older change of a second tab is set aside', async () => {
      const phone = createPhone();
      phone.database.fail({ ...FULL, read: new DOMException('broken', 'UnknownError') });
      phone.reply = () => CUT;
      const [first, second] = [phone.openApp(), phone.openApp()];
      void first.leave(request('A', { path: ROW }));
      await settleNow(5 * MINUTE);
      phone.reply = () => answer();
      const sentBefore = phone.sent.length;
      void second.leave(request('B', { path: ROW }));
      await settleNow(5 * MINUTE);
      expect(phone.titles().slice(sentBefore)).toEqual(['B']);
      expect(first.read()).toMatchObject(A_SET_ASIDE);
    });

    it('then does not answer: each change is still sent once, in order', async () => {
      const phone = createFullPhone();
      const outbox = phone.openApp();
      void outbox.leave(request('A', { path: ROW }));
      SILENT(phone);
      void outbox.leave(request('B', { path: ROW }));
      await settleNow(5 * MINUTE);
      expect(phone.titles()).toEqual(['A', 'B']);
      expect(outbox.read()).toMatchObject(NOTHING_LEFT);
    });

    it('and a cut network: the changes of the tab leave in order once it returns', async () => {
      const phone = createFullPhone();
      phone.reply = () => CUT;
      const outbox = phone.openApp();
      void outbox.leave(request('A', { path: ROW }));
      void outbox.leave(request('B', { path: ROW }));
      await settleNow(5 * MINUTE);
      expect(outbox.read()).toMatchObject({ waitingCount: 2, refused: [] });

      const sentBefore = phone.sent.length;
      phone.reply = () => answer();
      await settleNow(5 * MINUTE);
      expect(phone.titles().slice(sentBefore)).toEqual(['A', 'B']);
      expect(phone.database.rows.size).toBe(0);
    });

    it('and a server that keeps answering 500: the change is set aside, then sent again', async () => {
      const phone = createFullPhone();
      phone.reply = () => answer(500);
      const outbox = phone.openApp();
      void outbox.leave(request('A', { path: ROW }));
      await settleNow(11 * MINUTE);
      expect(outbox.read()).toMatchObject({ waitingCount: 0, ...A_SET_ASIDE });

      phone.reply = () => answer();
      await outbox.sendAgain(outbox.read().refused[0]?.key ?? '');
      await settleNow(MINUTE);
      expect(outbox.read()).toMatchObject(NOTHING_LEFT);
    });

    it('and a reopened application: what was answered or dropped does not come back', async () => {
      const phone = await closeThenFillTheDisk();
      await openAndSettle(phone);
      expect(phone.titles()).toEqual(['A']);
      expect(phone.database.rows.size).toBe(1);

      phone.closeEveryApp();
      const reopened = await openAndSettle(phone);
      expect(phone.titles()).toEqual(['A']);
      expect(reopened.read()).toMatchObject(NOTHING_LEFT);
    });

    it('and a reopened application: a notice the member closed stays closed', async () => {
      const phone = await closeThenFillTheDisk();
      phone.reply = () => answer(409);
      const outbox = await openAndSettle(phone);
      await outbox.dismissRefusal(outbox.read().refused[0]?.key ?? '');
      phone.closeEveryApp();
      const reopened = await openAndSettle(phone);
      expect(phone.titles()).toEqual(['A']);
      expect(reopened.read()).toMatchObject(NOTHING_LEFT);
    });

    it('and two tabs: what one tab dropped is neither shown nor sent again by the other', async () => {
      const phone = await closeThenFillTheDisk();
      phone.reply = () => answer(500);
      const first = await openAndSettle(phone);
      await settleNow(11 * MINUTE);
      expect(first.read()).toMatchObject(A_SET_ASIDE);
      phone.database.fail({});
      const key = first.read().refused[0]?.key ?? '';
      const second = await openAndSettle(phone);
      await settleNow(11 * MINUTE);
      await second.dismissRefusal(key);
      expect(phone.database.rows.size).toBe(0);

      const sentBefore = phone.sent.length;
      await first.sendAgain(key);
      await settleNow(MINUTE);
      expect(phone.sent).toHaveLength(sentBefore);
      expect(first.read()).toMatchObject(NOTHING_LEFT);
    });

    it('and two tabs: the older change is set aside when the newer one left first', async () => {
      const phone = createFullPhone();
      const [first, second] = [phone.openApp(), phone.openApp()];
      phone.reply = () => CUT;
      const saving = first.leave(request('A', { path: ROW }));
      await settleNow(5 * MINUTE);
      phone.reply = () => answer();
      const sentBefore = phone.sent.length;
      void second.leave(request('B', { path: ROW }));
      await settleNow(5 * MINUTE);
      expect(phone.titles().slice(sentBefore)).toEqual(['B']);
      expect(first.read()).toMatchObject({ waitingCount: 0, ...A_SET_ASIDE });
      expect((await saving)?.ok).toBe(false);

      await first.sendAgain(first.read().refused[0]?.key ?? '');
      await settleNow(MINUTE);
      expect(phone.titles().slice(sentBefore)).toEqual(['B', 'A']);
      expect(first.read()).toMatchObject(NOTHING_LEFT);
    });

    it('and another member: only the member who made a change sends it', async () => {
      const phone = createFullPhone();
      phone.reply = () => CUT;
      const outbox = phone.openApp();
      void outbox.leave(request('A', { path: ROW }));
      await settleNow(MINUTE);
      const sentBefore = phone.sent.length;
      phone.memberId = 'member-2';
      phone.reply = () => answer();
      void outbox.leave(request('B', { path: ROW }));
      await settleNow(5 * MINUTE);
      expect(phone.titles().slice(sentBefore)).toEqual(['B']);
      expect(outbox.read()).toMatchObject(NOTHING_LEFT);

      phone.signIn(outbox, 'member-1');
      await settleNow(MINUTE);
      expect(phone.titles().slice(sentBefore)).toEqual(['B', 'A']);
    });
  });

  it('two tabs with a working disk: what one tab saw answered is not set aside by the other', async () => {
    const phone = createPhone();
    const [first, second] = [phone.openApp(), phone.openApp()];
    phone.reply = () => CUT;
    const saving = first.leave(request('A', { path: ROW }));
    await settleNow(5 * MINUTE);
    phone.reply = () => answer();
    void second.leave(request('B', { path: ROW }));
    await settleNow(5 * MINUTE);
    expect((await saving)?.status).toBe(200);
    expect(first.read()).toMatchObject(NOTHING_LEFT);
    expect(second.read()).toMatchObject(NOTHING_LEFT);
  });

  it.each([
    ['refused', async () => undefined],
    [
      'refused, then dropped,',
      async (outbox: Outbox) => await outbox.dismissRefusal(outbox.read().refused[0]?.key ?? ''),
    ],
  ] as const)(
    'two tabs with a working disk: what one tab saw %s frees the screen that waits in the other',
    async (_case, finish) => {
      const phone = createPhone();
      phone.reply = () => CUT;
      const saving = phone.openApp().leave(request('A', { path: ROW }));
      await settleNow(5 * MINUTE);
      phone.reply = () => answer(409);
      const second = phone.openApp();
      void second.load();
      await settleNow(1);
      expect(second.read().refused).toMatchObject([{ typedTexts: ['A'] }]);
      await finish(second);

      const sentBefore = phone.sent.length;
      await settleNow(5 * MINUTE);
      expect((await saving)?.status).toBe(408);
      expect(phone.sent).toHaveLength(sentBefore);
    },
  );

  it('a disk slow then unreadable: the failures add up, and it is read once it works', async () => {
    const phone = await closeWithAWaiting();
    SILENT(phone);
    const outbox = phone.openApp();
    void outbox.load();
    void outbox.leave(request('B', { path: OTHER_ROW }));
    await settleNow(2_500);
    phone.database.answerAgain();
    UNREADABLE(phone);
    await settleNow(5_000);
    expect(phone.titles()).toEqual(['B']);
    expect(phone.alerts.map((alert) => alert.kind)).toContain('not-read');

    repairDisk(phone);
    await settleNow(MINUTE);
    expect(phone.titles()).toEqual(['B', 'A']);
  });

  it('a tab whose disk fails after its opening: an older change of another tab is set aside', async () => {
    const phone = createPhone();
    const [first, second] = [phone.openApp(), phone.openApp()];
    void first.load();
    void second.load();
    await settleNow();
    phone.reply = () => CUT;
    void first.leave(request('A', { path: ROW }));
    await settleNow(1);
    UNREADABLE(phone);
    phone.reply = () => answer();
    void second.leave(request('B', { path: ROW }));
    await settleNow(0);
    expect(phone.titles()).toEqual(['A', 'B']);

    await settleNow(MINUTE);
    expect(phone.titles()).toEqual(['A', 'B']);
    expect(first.read()).toMatchObject(A_SET_ASIDE);
  });

  it('a cut network between answers of 500: the cuts neither count nor start the count anew', async () => {
    const phone = createPhone();
    const replies = [500, 500, 500, 500].map((status) => answer(status));
    phone.reply = () => replies.shift() ?? CUT;
    const outbox = phone.openApp();
    void outbox.leave(request('A', { path: ROW }));
    await settleNow(20 * MINUTE);
    expect(outbox.read()).toMatchObject({ waitingCount: 1, refused: [] });

    phone.reply = () => answer(500);
    await settleNow(MINUTE);
    expect(outbox.read()).toMatchObject({ waitingCount: 0, ...A_SET_ASIDE });
  });

  it('a cut network and a reopened application: the change leaves again under the same key', async () => {
    const phone = createPhone();
    phone.reply = () => CUT;
    void phone.openApp().leave(request('A'));
    await settleNow(MINUTE);
    phone.closeEveryApp();
    phone.reply = () => answer();
    const reopened = await openAndSettle(phone);
    expect(new Set(phone.sent.map((change) => change.key)).size).toBe(1);
    expect(reopened.read()).toMatchObject(NOTHING_LEFT);
  });

  it('a cut network and two tabs: the changes of both leave in the order they were made', async () => {
    const phone = createPhone();
    phone.reply = () => CUT;
    const [first, second] = [phone.openApp(), phone.openApp()];
    const firstSaving = first.leave(request('A', { path: ROW }));
    await settleNow(1);
    const secondSaving = second.leave(request('B', { path: ROW }));
    await settleNow(MINUTE);

    const applied = new Map<string, unknown>();
    phone.reply = (change) => {
      applied.set(change.key, change.body);
      return answer();
    };
    await settleNow(5 * MINUTE);
    expect([...applied.values()]).toEqual([request('A').body, request('B').body]);
    expect((await firstSaving)?.status).toBe(200);
    expect((await secondSaving)?.status).toBe(200);
    expect(first.read()).toMatchObject(NOTHING_LEFT);
    expect(second.read()).toMatchObject(NOTHING_LEFT);
  });

  it('a cut network and another member: only the member who made a change sends it', async () => {
    const phone = createPhone();
    phone.reply = () => CUT;
    const outbox = phone.openApp();
    void outbox.leave(request('A', { path: ROW }));
    await settleNow(MINUTE);
    const sentBefore = phone.sent.length;
    phone.signOut(outbox);
    phone.signIn(outbox, 'member-2');
    void outbox.leave(request('B', { path: ROW }));
    phone.reply = () => answer();
    await settleNow(5 * MINUTE);
    expect(phone.titles().slice(sentBefore)).toEqual(['B']);
    expect(outbox.read()).toMatchObject(NOTHING_LEFT);

    phone.signOut(outbox);
    phone.signIn(outbox, 'member-1');
    await settleNow(MINUTE);
    expect(phone.titles().slice(sentBefore)).toEqual(['B', 'A']);
  });

  describe('a change set aside after ten minutes of 500', () => {
    it('and a second tab: it holds the row there too, and a release in one tab frees the other', async () => {
      const { phone, first, sentSince } = await setAsideInFirstTab();
      const second = phone.openApp();
      const saving = second.leave(request('B', { path: ROW }));
      await settleNow(MINUTE);
      expect(sentSince()).toEqual([]);
      expect(second.read()).toMatchObject({ waitingCount: 1, ...A_SET_ASIDE });

      phone.reply = () => answer();
      await first.sendAgain(first.read().refused[0]?.key ?? '');
      await settleNow(MINUTE);
      expect(sentSince().slice(0, 2)).toEqual(['A', 'B']);
      expect((await saving)?.status).toBe(200);
      expect(second.read()).toMatchObject(NOTHING_LEFT);
    });

    it('and a second tab: what one tab dropped is not sent again by the other', async () => {
      const { phone, first, sentSince } = await setAsideInFirstTab();
      const second = await openAndSettle(phone);
      const key = first.read().refused[0]?.key ?? '';
      await second.dismissRefusal(key);
      await first.sendAgain(key);
      await settleNow(MINUTE);
      expect(sentSince()).toEqual([]);
      expect(first.read()).toMatchObject(NOTHING_LEFT);
    });

    it('and a second tab: a late tap on the notice does not drop what the other tab sends again', async () => {
      const { phone, first } = await setAsideInFirstTab();
      const second = await openAndSettle(phone);
      const key = first.read().refused[0]?.key ?? '';
      phone.reply = () => CUT;
      await second.sendAgain(key);
      await first.dismissRefusal(key);
      phone.reply = () => answer();
      const sentBefore = phone.sent.length;
      await settleNow(MINUTE);
      expect(phone.titles().slice(sentBefore)).toContain('A');
    });

    it('and another member: it does not hold what they do, and waits for its own member', async () => {
      const { phone, first, sentSince } = await setAsideInFirstTab();
      phone.signOut(first);
      phone.signIn(first, 'member-2');
      void first.leave(request('B', { path: ROW }));
      await settleNow(MINUTE);
      expect(sentSince()).toEqual(['B']);
      expect(first.read()).toMatchObject(NOTHING_LEFT);

      phone.signOut(first);
      phone.signIn(first, 'member-1');
      await settleNow(MINUTE);
      expect(sentSince()).toEqual(['B']);
      expect(first.read()).toMatchObject(A_SET_ASIDE);
    });
  });

  it('a hanging request, two tabs: both count the change once it is late', async () => {
    const phone = createPhone();
    phone.doTabsHearEachOther = true;
    phone.reply = () => new Promise(() => undefined);
    const [first, second] = [await openAndSettle(phone), await openAndSettle(phone)];
    void first.leave(request('A', { path: ROW }));
    await settleNow(1_000);
    expect([first, second].map((tab) => tab.read().waitingCount)).toEqual([0, 0]);
    await settleNow(2_000);
    expect([first, second].map((tab) => tab.read().waitingCount)).toEqual([1, 1]);
    expect(phone.sent).toHaveLength(1);
  });

  it('a hanging request and an application opened meanwhile: it counts the change too', async () => {
    const phone = createPhone();
    phone.reply = () => new Promise(() => undefined);
    void phone.openApp().leave(request('A', { path: ROW }));
    await settleNow(1_000);
    const second = phone.openApp();
    void second.load();
    await settleNow(2_500);
    expect(second.read().waitingCount).toBe(1);
  });

  it.each([2, 3, 5])(
    'a server that answers 503 and %d tabs: no more attempts than with one tab',
    async (tabCount) => {
      expect(await countAttempts(tabCount)).toBe(await countAttempts(1));
    },
  );

  it('a server that answers 503 and two tabs: a new change of the other tab leaves with the next attempt', async () => {
    const phone = createPhone();
    phone.doTabsHearEachOther = true;
    phone.reply = () => answer(503);
    const [first, second] = [phone.openApp(), phone.openApp()];
    void first.leave(request('A', { path: ROW }));
    await settleNow(3 * MINUTE + 5_000);
    phone.reply = () => answer(200);
    phone.sent.length = 0;
    void second.leave(request('B', { path: OTHER_ROW }));
    await settleNow(LONGEST_PAUSE);
    expect([...new Set(phone.titles())]).toEqual(['A', 'B']);
    expect(new Set(phone.sent.map(({ key }) => key)).size).toBe(2);
  });

  it('a restored change and a new one refused together: the screen of the new one hears its own refusal', async () => {
    const phone = await closeWithAWaiting();
    phone.reply = (change) => answer(isTitled(change, 'A') ? 404 : 400);
    const outbox = phone.openApp();
    void outbox.load();
    const saving = outbox.leave(request('B', { path: OTHER_ROW }));
    await settleNow(MINUTE);
    expect(outbox.read().refused).toMatchObject([{ typedTexts: ['A'] }, { typedTexts: ['B'] }]);
    expect((await saving)?.status).toBe(400);
  });

  it('a change set aside after ten minutes of 500: its screen is told so apart from a refusal', async () => {
    const phone = createPhone();
    phone.reply = () => answer(500);
    const saving = phone.openApp().leave(request('A', { path: ROW }));
    await settleNow(12 * MINUTE);
    const settled = await saving;
    expect(settled !== null && isSetAsideAnswer(settled)).toBe(true);
  });

  it('two tabs of a reopened application: what waited is sent once', async () => {
    const phone = await closeWithAWaiting();
    const tabs = [phone.openApp(), phone.openApp()];
    for (const tab of tabs) void tab.load();
    await settleNow(MINUTE);
    expect(phone.titles()).toEqual(['A']);
    for (const tab of tabs) expect(tab.read()).toMatchObject(NOTHING_LEFT);
  });

  it('a reopened application and another member: they neither see nor send what waited', async () => {
    const phone = await closeWithAWaiting();
    phone.memberId = 'member-2';
    const outbox = await openAndSettle(phone);
    expect(phone.sent).toEqual([]);
    expect(outbox.read()).toMatchObject(NOTHING_LEFT);

    phone.signIn(outbox, 'member-1');
    await settleNow();
    expect(phone.titles()).toEqual(['A']);
  });

  it('two tabs and another member: neither tab sends what the first member made', async () => {
    const phone = createPhone();
    phone.reply = () => CUT;
    const [first, second] = [phone.openApp(), phone.openApp()];
    void first.leave(request('A', { path: ROW }));
    await settleNow(1);
    void second.leave(request('B', { path: ROW }));
    await settleNow(MINUTE);
    const sentBefore = phone.sent.length;

    phone.signOut(first);
    phone.memberId = 'member-2';
    phone.reply = () => answer();
    await settleNow(5 * MINUTE);
    expect(phone.sent).toHaveLength(sentBefore);

    phone.memberId = 'member-1';
    first.resume();
    await settleNow(MINUTE);
    expect(phone.titles().slice(sentBefore)).toEqual(['A', 'B']);
  });
});
