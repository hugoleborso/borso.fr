import { vi } from 'vitest';
import { z } from 'zod';
import { createDeviceNotes } from './device-notes.utils';
import {
  createFakeRecordDatabase,
  type FakeRecordDatabase,
} from './fake-record-database.test-utils';
import { openOutboxStorage, type RunExclusively } from './outbox.adapter';
import { announceEachWrite } from './outbox-tabs.adapter';
import type { ChangeRequest, KeptChange, OutboxAlert } from './outbox.core';
import { createFakeNoteStorage, type FakeNoteStorage } from './outbox.test-utils';
import { createOutbox, type Outbox } from './outbox.store';
import type { OutboxAttempt } from './outbox-attempt.utils';

export const ROW = '/api/tasks/11111111-0000-4000-8000-000000000000';
export const OTHER_ROW = '/api/tasks/22222222-0000-4000-8000-000000000000';

export function request(title: string, overrides: Partial<ChangeRequest> = {}): ChangeRequest {
  return {
    root: 'tasks',
    method: 'PUT',
    path: '/api/tasks/1',
    body: JSON.stringify({ title }),
    headers: {},
    ...overrides,
  };
}

export function answer(status = 200, body: unknown = {}): OutboxAttempt {
  return { kind: 'answered', response: Response.json(body, { status }) };
}

export const CUT: OutboxAttempt = { kind: 'dropped', error: new TypeError('Failed to fetch') };

export interface Phone {
  readonly database: FakeRecordDatabase;
  readonly notes: FakeNoteStorage;
  isOnline: boolean;
  doTabsHearEachOther: boolean;
  memberId: string | null;
  readonly sent: KeptChange[];
  readonly rowsAtSend: string[][];
  readonly alerts: OutboxAlert[];
  reply: (change: KeptChange) => OutboxAttempt | Promise<OutboxAttempt>;
  readonly openApp: () => Outbox;
  readonly closeEveryApp: () => void;
  readonly signOut: (outbox: Outbox) => void;
  readonly signIn: (outbox: Outbox, memberId: string) => void;
  readonly titles: () => unknown[];
}

const titleSchema = z.object({ title: z.string() });

export function createPhone(): Phone {
  const openTabs = new Set<Outbox>();
  const locks = new Map<string, Promise<unknown>>();
  let opening = 0;
  const never = <Result>(): Promise<Result> => new Promise(() => undefined);
  const lockUntilDone: RunExclusively = async (name, task) => {
    const turn = (locks.get(name) ?? Promise.resolve()).then(task);
    locks.set(
      name,
      turn.catch(() => undefined),
    );
    return await turn;
  };
  const phone: Phone = {
    database: createFakeRecordDatabase('key'),
    notes: createFakeNoteStorage(),
    isOnline: true,
    doTabsHearEachOther: false,
    memberId: 'member-1',
    sent: [],
    rowsAtSend: [],
    alerts: [],
    reply: () => answer(),
    openApp: () => {
      const ownOpening = opening;
      const isClosed = (): boolean => ownOpening !== opening;
      const tellOtherTabs = (): void => {
        if (isClosed() || !phone.doTabsHearEachOther) return;
        for (const tab of openTabs) if (tab !== outbox) void tab.readAgain();
      };
      const outbox: Outbox = createOutbox({
        storage: announceEachWrite(openOutboxStorage(phone.database), { announce: tellOtherTabs }),
        notes: createDeviceNotes(phone.notes),
        send: async (change) => {
          phone.sent.push(change);
          phone.rowsAtSend.push([...phone.database.rows.keys()]);
          const attempt = await phone.reply(change);
          return isClosed() ? await never<OutboxAttempt>() : attempt;
        },
        runExclusively: lockUntilDone,
        readMemberId: () => phone.memberId,
        isOnline: () => phone.isOnline,
        now: () => Date.now(),
        wait: async (milliseconds) => {
          await new Promise((resolve) => setTimeout(resolve, milliseconds));
          if (isClosed()) await never();
        },
        createKey: () => crypto.randomUUID(),
        buildSessionEndedResponse: () => new Response(null, { status: 401 }),
      });
      outbox.onAlert((alert) => phone.alerts.push(alert));
      openTabs.add(outbox);
      return outbox;
    },
    signOut: (outbox) => {
      phone.memberId = null;
      outbox.releaseCallers();
    },
    signIn: (outbox, memberId) => {
      phone.memberId = memberId;
      outbox.resume();
    },
    closeEveryApp: () => {
      opening += 1;
      openTabs.clear();
      locks.clear();
    },
    titles: () =>
      phone.sent.map((change) => titleSchema.parse(JSON.parse(change.body ?? '{}')).title),
  };
  return phone;
}

export function settleNow(milliseconds = 0): Promise<unknown> {
  return vi.advanceTimersByTimeAsync(milliseconds);
}

export function watch(promise: Promise<unknown> | null): { status: 'pending' | 'settled' } {
  const watched: { status: 'pending' | 'settled' } = { status: 'pending' };
  void promise?.finally(() => {
    watched.status = 'settled';
  });
  return watched;
}
