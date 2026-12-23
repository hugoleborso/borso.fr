import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  answer,
  createPhone,
  OTHER_ROW,
  type Phone,
  request,
  ROW,
  settleNow,
} from './outbox-phone.test-utils';
import type { OutboxStorage } from './outbox.adapter';
import { announceEachWrite, createOutboxTabs } from './outbox-tabs.adapter';

const MINUTE = 60_000;

class FakeChannel extends EventTarget {
  static readonly open: FakeChannel[] = [];
  readonly name: string;
  constructor(name: string) {
    super();
    this.name = name;
    FakeChannel.open.push(this);
  }
  postMessage(data: unknown): void {
    const others = FakeChannel.open.filter((other) => other !== this && other.name === this.name);
    for (const other of others) other.dispatchEvent(new MessageEvent('message', { data }));
  }
}

const saveInto = (isDiskFull: boolean) => {
  const storage: OutboxStorage = {
    list: () => Promise.resolve({ kind: 'read', changes: [] }),
    save: () =>
      Promise.resolve(
        isDiskFull ? { kind: 'not-kept', error: new Error('full') } : { kind: 'kept' },
      ),
    remove: () => Promise.resolve(!isDiskFull),
  };
  const announce = vi.fn();
  return { announce, storage: announceEachWrite(storage, { announce }) };
};
const CHANGE = {
  ...request('A'),
  key: 'key-1',
  memberId: 'member-1',
  sequence: 1,
  madeAt: 1,
  state: 'waiting',
  canSendAgain: false,
  serverErrors: null,
  isOverdueReported: false,
} as const;

async function leaveOneInEachTab() {
  const phone: Phone = createPhone();
  phone.doTabsHearEachOther = true;
  phone.isOnline = false;
  const [first, second] = [phone.openApp(), phone.openApp()];
  const firstSaving = first.leave(request('A', { path: ROW }));
  await settleNow(1);
  const secondSaving = second.leave(request('B', { path: OTHER_ROW }));
  await settleNow(1);
  return {
    phone,
    first,
    second,
    savings: Promise.all([firstSaving, secondSaving].flatMap((saving) => saving ?? [])),
  };
}

// @FollowsBlueprint test-node-adapter
describe('createOutboxTabs', () => {
  beforeEach(() => {
    FakeChannel.open.length = 0;
  });
  afterEach(() => vi.unstubAllGlobals());

  it('tells every other tab that the queue changed, and never the tab that says it', () => {
    vi.stubGlobal('BroadcastChannel', FakeChannel);
    const [first, second] = [createOutboxTabs(), createOutboxTabs()];
    const [heardByFirst, heardBySecond] = [vi.fn(), vi.fn()];
    first.join(heardByFirst);
    second.join(heardBySecond);

    first.announce();

    expect(heardBySecond).toHaveBeenCalledOnce();
    expect(heardByFirst).not.toHaveBeenCalled();
    expect(FakeChannel.open.map((channel) => channel.name)).toEqual([
      'pragma-outbox',
      'pragma-outbox',
    ]);
  });

  it('stays quiet where the browser has no channel, and before the tab joined', () => {
    vi.stubGlobal('BroadcastChannel', undefined);
    const tabs = createOutboxTabs();
    expect(() => {
      tabs.announce();
      tabs.join(() => undefined);
      tabs.announce();
    }).not.toThrow();
  });
});

describe('announceEachWrite', () => {
  it('announces a change once it is on the disk, and once it left it', async () => {
    const { announce, storage } = saveInto(false);
    expect(await storage.list()).toEqual({ kind: 'read', changes: [] });
    expect(announce).not.toHaveBeenCalled();
    expect(await storage.save(CHANGE)).toEqual({ kind: 'kept' });
    expect(announce).toHaveBeenCalledTimes(1);
    expect(await storage.remove('key-1')).toBe(true);
    expect(announce).toHaveBeenCalledTimes(2);
  });

  it('announces nothing that the disk refused, since the other tabs could not read it', async () => {
    const { announce, storage } = saveInto(true);
    expect(await storage.save(CHANGE)).toEqual({ kind: 'not-kept', error: new Error('full') });
    expect(await storage.remove('key-1')).toBe(false);
    expect(announce).not.toHaveBeenCalled();
  });
});

describe('two open tabs that hear each other', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('each count the changes of both, and neither once they were answered', async () => {
    const { phone, first, second, savings } = await leaveOneInEachTab();
    expect(first.read().waitingCount).toBe(2);
    expect(second.read().waitingCount).toBe(2);

    phone.isOnline = true;
    first.resume();
    second.resume();
    await settleNow(MINUTE);

    const answers = await savings;
    expect(answers.map((response) => response.status)).toEqual([200, 200]);
    expect(new Set(phone.sent.map((change) => change.key)).size).toBe(2);
    expect([first.read().waitingCount, second.read().waitingCount]).toEqual([0, 0]);
    expect(phone.database.rows.size).toBe(0);
  });

  it('send what another tab left, and stop asking the server once it answered', async () => {
    const { phone, first } = await leaveOneInEachTab();
    phone.isOnline = true;
    phone.reply = () => answer();
    first.resume();
    await settleNow(MINUTE);
    expect(phone.database.rows.size).toBe(0);
    expect(first.read().waitingCount).toBe(0);
    const sentOnceAnswered = phone.sent.length;

    await settleNow(10 * MINUTE);
    expect(phone.sent).toHaveLength(sentOnceAnswered);
  });

  it('send a change made online once, though both know it', async () => {
    const phone = createPhone();
    phone.doTabsHearEachOther = true;
    const [first, second] = [phone.openApp(), phone.openApp()];
    void first.leave(request('A'));
    await settleNow(MINUTE);
    expect(phone.titles()).toEqual(['A']);
    expect([first.read().waitingCount, second.read().waitingCount]).toEqual([0, 0]);
  });
});
