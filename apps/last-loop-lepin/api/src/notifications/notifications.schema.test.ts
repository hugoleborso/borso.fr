import { getTableName } from 'drizzle-orm';
import { getTableConfig } from 'drizzle-orm/pg-core';
import { describe, expect, it } from 'vitest';
import {
  deviceIdParamSchema,
  deviceQuerySchema,
  followedEditionParamSchema,
  followParamSchema,
  followsTable,
  notificationDeliveriesTable,
  pushSubscriptionInputSchema,
  pushSubscriptionsTable,
  vapidKeyPairTable,
} from './notifications.schema';

const DEVICE_ID = '6f1c2b8e-3d4a-4f5b-9c6d-7e8f9a0b1c2d';

const SUBSCRIPTION = {
  endpoint: 'https://web.push.apple.com/device-a',
  keys: { p256dh: 'p256dh-key', auth: 'auth-secret' },
  locale: 'fr',
};

// @FollowsBlueprint test-pure-unit
describe('notifications.schema', () => {
  it('names the four push tables', () => {
    expect(
      [pushSubscriptionsTable, followsTable, notificationDeliveriesTable, vapidKeyPairTable].map(
        getTableName,
      ),
    ).toEqual(['push_subscriptions', 'follows', 'notification_deliveries', 'vapid_key_pair']);
  });

  it('keeps one follow per edition, device and runner, and one delivery per kind and subject', () => {
    expect(
      getTableConfig(followsTable).primaryKeys[0]?.columns.map((column) => column.name),
    ).toEqual(['edition_slug', 'device_id', 'runner_slug']);
    expect(
      getTableConfig(notificationDeliveriesTable).primaryKeys[0]?.columns.map(
        (column) => column.name,
      ),
    ).toEqual(['kind', 'subject_key']);
  });

  it('accepts a subscription with or without the shotgun opening choice', () => {
    expect(pushSubscriptionInputSchema.parse(SUBSCRIPTION)).toEqual(SUBSCRIPTION);
    expect(
      pushSubscriptionInputSchema.parse({ ...SUBSCRIPTION, wantsShotgunOpening: true }),
    ).toMatchObject({ wantsShotgunOpening: true });
  });

  it('refuses an endpoint that is not https, an empty key and an unknown locale', () => {
    expect(
      pushSubscriptionInputSchema.safeParse({ ...SUBSCRIPTION, endpoint: 'http://push.example/a' })
        .success,
    ).toBe(false);
    expect(
      pushSubscriptionInputSchema.safeParse({ ...SUBSCRIPTION, keys: { p256dh: '', auth: 'a' } })
        .success,
    ).toBe(false);
    expect(pushSubscriptionInputSchema.safeParse({ ...SUBSCRIPTION, locale: 'de' }).success).toBe(
      false,
    );
  });

  it('refuses an endpoint longer than 2000 characters', () => {
    const endpoint = `https://web.push.apple.com/${'a'.repeat(2_000)}`;
    expect(pushSubscriptionInputSchema.safeParse({ ...SUBSCRIPTION, endpoint }).success).toBe(
      false,
    );
  });

  it('reads a device id only as a uuid', () => {
    expect(deviceIdParamSchema.safeParse({ deviceId: DEVICE_ID }).success).toBe(true);
    expect(deviceIdParamSchema.safeParse({ deviceId: 'device-a' }).success).toBe(false);
    expect(deviceQuerySchema.safeParse({ deviceId: DEVICE_ID }).success).toBe(true);
  });

  it('reads a follow as an edition slug and a runner slug', () => {
    expect(followParamSchema.safeParse({ edition: 'lepin-2027', runner: 'camille' }).success).toBe(
      true,
    );
    expect(followParamSchema.safeParse({ edition: 'lepin-2027', runner: 'Camille!' }).success).toBe(
      false,
    );
    expect(followedEditionParamSchema.safeParse({ edition: 'lepin-2027' }).success).toBe(true);
  });
});
