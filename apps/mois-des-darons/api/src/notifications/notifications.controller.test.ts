import { usePushSender } from '@borso/shared/notifications/web-push';
import { sql } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import {
  type Browser,
  FIRST_ADMIN_PSEUDO,
  giveAdminRight,
  signUpAs,
} from '../../../test/account-utils';
import { askProposal, proposeTask, readTasks, signUpAdmin } from '../../../test/competition-utils';
import { truncateAllTables } from '../../../test/database-utils';
import {
  buildSubscription,
  readSentNotifications,
  refusePush,
  stubPushService,
  subscribeDevice,
  unsubscribeDevice,
} from '../../../test/push-utils';
import { getDatabase } from '../database/client';
import { pushSubscriptionTable, vapidKeyPairTable } from '../database/schema';

const PARIS_MIDNIGHT_OF_FEBRUARY = '2027-02-01T00:00:00+01:00';
const PROPOSAL = { title: 'Trier le garage', limit: 'once' };
const publicKeySchema = z.strictObject({ publicKey: z.string().min(1) });

async function readPublicKey(browser: Browser): Promise<string> {
  const response = await browser.request('GET', '/api/notifications/public-key');
  const body: unknown = await response.json();
  return publicKeySchema.parse(body).publicKey;
}

async function listKeptEndpoints(): Promise<string[]> {
  const rows = await getDatabase().select().from(pushSubscriptionTable);
  return rows.map((row) => row.endpoint).toSorted();
}

function endpointOf(device: string): string {
  return buildSubscription(device).endpoint;
}

beforeEach(async () => {
  await truncateAllTables();
});

afterEach(() => {
  usePushSender(null);
  vi.restoreAllMocks();
  vi.useRealTimers();
});

// @FollowsBlueprint test-back-e2e
describe('the VAPID key pair', () => {
  it('is made on first use, once, and given unchanged afterwards', async () => {
    const { browser } = await signUpAdmin('Mamie Gâteau');
    const keys = await Promise.all([readPublicKey(browser), readPublicKey(browser)]);
    keys.push(await readPublicKey(browser));
    expect(new Set(keys).size).toBe(1);
    expect(await getDatabase().select().from(vapidKeyPairTable)).toHaveLength(1);
  });
});

describe('the alert of a proposal', () => {
  it('reaches each device of each admin, first admin included, and opens the vote', async () => {
    const send = stubPushService();
    const first = await signUpAs(FIRST_ADMIN_PSEUDO);
    const second = await signUpAdmin('Mamie Gâteau');
    const { browser } = await signUpAs('Papa Poule');
    await subscribeDevice(first.browser, 'first-phone');
    await subscribeDevice(second.browser, 'second-phone');
    await subscribeDevice(second.browser, 'second-laptop');

    const task = await proposeTask(browser, { title: 'Trier le garage' });

    const alert = {
      title: 'Nouvelle tâche au vote',
      body: 'Trier le garage',
      url: `/?ecran=taches&vue=au-vote&tache=${task.id}`,
      tag: `task-proposed:${task.id}`,
    };
    const sent = readSentNotifications(send);
    expect(sent).toHaveLength(3);
    expect(sent).toEqual(
      expect.arrayContaining(
        ['first-phone', 'second-phone', 'second-laptop'].map((device) => ({
          endpoint: endpointOf(device),
          ...alert,
        })),
      ),
    );
  });

  it('no longer reaches an admin who lost the right, nor a device that was removed', async () => {
    const send = stubPushService();
    const former = await signUpAdmin('Mamie Gâteau');
    const admin = await signUpAdmin('Tonton Bricole');
    await subscribeDevice(former.browser, 'former-phone');
    await subscribeDevice(admin.browser, 'kept-phone');
    await subscribeDevice(admin.browser, 'removed-phone');
    await giveAdminRight(former.member.id, false);
    expect((await unsubscribeDevice(admin.browser, 'removed-phone')).status).toBe(204);

    await proposeTask(admin.browser);

    expect(readSentNotifications(send).map((sent) => sent.endpoint)).toEqual([
      endpointOf('kept-phone'),
    ]);
  });

  it('sends nothing for a proposal that is refused', async () => {
    const send = stubPushService();
    const { browser } = await signUpAdmin('Mamie Gâteau');
    await subscribeDevice(browser, 'phone');
    expect((await askProposal(browser, { ...PROPOSAL, title: ' ' })).status).toBe(400);
    await browser.moveClock(PARIS_MIDNIGHT_OF_FEBRUARY);
    expect((await askProposal(browser, PROPOSAL)).status).toBe(409);
    expect(send).not.toHaveBeenCalled();
  });

  it('forgets a device its push service calls expired, keeps one that failed, and logs no address', async () => {
    stubPushService(async (endpoint) =>
      endpoint === endpointOf('expired-phone') ? await refusePush(410) : await refusePush(500),
    );
    const { browser } = await signUpAdmin('Mamie Gâteau');
    await subscribeDevice(browser, 'expired-phone');
    await subscribeDevice(browser, 'failing-phone');
    const write = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);

    expect((await askProposal(browser, PROPOSAL)).status).toBe(201);

    const lines = write.mock.calls.map(([line]) => String(line)).join('');
    expect(await listKeptEndpoints()).toEqual([endpointOf('failing-phone')]);
    expect(lines).toContain('"push.pruned_count":1');
    expect(lines).toContain('"push_service.calls":2');
    expect(lines).toContain('"push_service.failures":2');
    expect(lines).toContain('"push.failed_hosts":["web.push.apple.com"]');
    expect(lines).not.toMatch(/-phone|Trier le garage/u);
  });

  it('never fails the proposal, even when no alert can be prepared', async () => {
    const send = stubPushService();
    const { browser } = await signUpAdmin('Mamie Gâteau');
    await subscribeDevice(browser, 'phone');
    const write = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    await getDatabase().execute(sql`ALTER TABLE vapid_key_pair RENAME TO vapid_key_pair_away`);
    try {
      expect((await askProposal(browser, PROPOSAL)).status).toBe(201);
    } finally {
      await getDatabase().execute(sql`ALTER TABLE vapid_key_pair_away RENAME TO vapid_key_pair`);
    }
    const lines = write.mock.calls.map(([line]) => String(line)).join('');
    expect(lines).toContain('push.alert_failure_type');
    expect(lines).toMatch(/"push.alert_failure_queries":\[[^\]]*from \\"vapid_key_pair/u);
    expect(lines).not.toContain('Trier le garage');
    expect(send).not.toHaveBeenCalled();
    expect(await readTasks(browser)).toHaveLength(1);
  });

  it('answers the proposal when a push service never does', async () => {
    const { browser } = await signUpAdmin('Mamie Gâteau');
    await subscribeDevice(browser, 'phone');
    stubPushService(
      async () =>
        await new Promise(() => {
          queueMicrotask(() => vi.advanceTimersByTime(5_000));
        }),
    );
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const write = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);

    expect((await askProposal(browser, PROPOSAL)).status).toBe(201);

    const lines = write.mock.calls.map(([line]) => String(line)).join('');
    expect(lines).toContain('"push_service.failures":1');
    expect(await listKeptEndpoints()).toEqual([endpointOf('phone')]);
  });
});

describe('the devices of an admin', () => {
  it('are kept once each, and belong to the last admin who turned alerts on there', async () => {
    const first = await signUpAdmin('Mamie Gâteau');
    const second = await signUpAdmin('Tonton Bricole');
    expect((await subscribeDevice(first.browser, 'shared-phone')).status).toBe(204);
    expect((await subscribeDevice(first.browser, 'shared-phone')).status).toBe(204);
    await subscribeDevice(second.browser, 'shared-phone');
    const rows = await getDatabase().select().from(pushSubscriptionTable);
    expect(rows).toEqual([expect.objectContaining({ memberId: second.member.id })]);
  });

  it('are removed by their owner alone, a former admin included, even after the end', async () => {
    const owner = await signUpAdmin('Mamie Gâteau');
    const stranger = await signUpAs('Papa Poule');
    await subscribeDevice(owner.browser, 'phone');
    expect((await unsubscribeDevice(stranger.browser, 'phone')).status).toBe(204);
    expect(await listKeptEndpoints()).toEqual([endpointOf('phone')]);
    await giveAdminRight(owner.member.id, false);
    await owner.browser.moveClock(PARIS_MIDNIGHT_OF_FEBRUARY);
    expect((await unsubscribeDevice(owner.browser, 'phone')).status).toBe(204);
    expect(await listKeptEndpoints()).toEqual([]);
  });

  it('refuse an address that is not https', async () => {
    const { browser } = await signUpAdmin('Mamie Gâteau');
    const response = await browser.request('PUT', '/api/notifications/subscription', {
      ...buildSubscription('phone'),
      endpoint: 'http://169.254.169.254/latest',
    });
    expect(response.status).toBe(400);
  });
});
