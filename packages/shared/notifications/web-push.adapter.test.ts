/**
 * @vitest-environment node
 */

import webPush from 'web-push';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildWideEventRun, findOpenWideEvent } from '../observability/wide-event.adapter';
import {
  deliverWebPush,
  generateVapidKeyPair,
  type PushSender,
  usePushSender,
} from './web-push.adapter';

const TARGET = { endpoint: 'https://push.example/abc', p256dh: 'device-key', auth: 'device-auth' };
const VAPID_KEYS = { publicKey: 'public', privateKey: 'private' };
const SUBJECT = 'https://app.example';
const BASE64URL = /^[\w-]+$/;
const UNCOMPRESSED_P256_POINT_BYTES = 65;
const P256_PRIVATE_KEY_BYTES = 32;

function succeeding(): PushSender {
  return vi.fn(async () => await Promise.resolve({ statusCode: 201, body: '', headers: {} }));
}

function rejectingWith(failure: Error): PushSender {
  return vi.fn(async () => await Promise.reject(failure));
}

afterEach(() => {
  usePushSender(null);
  vi.restoreAllMocks();
});

// @FollowsBlueprint test-node-adapter
describe('deliverWebPush', () => {
  it('signs the push as the subject, with the urgency and the socket bound asked', async () => {
    const sender = succeeding();
    expect(
      await deliverWebPush(TARGET, '{"title":"T"}', {
        vapidKeys: VAPID_KEYS,
        subject: SUBJECT,
        urgency: 'high',
        timeoutMilliseconds: 3_000,
        sender,
      }),
    ).toEqual({ delivery: 'delivered', statusCode: null });
    expect(sender).toHaveBeenCalledWith(
      { endpoint: TARGET.endpoint, keys: { p256dh: 'device-key', auth: 'device-auth' } },
      '{"title":"T"}',
      {
        vapidDetails: { subject: SUBJECT, publicKey: 'public', privateKey: 'private' },
        urgency: 'high',
        TTL: 86_400,
        timeout: 3_000,
      },
    );
  });

  it('reports an expired subscription instead of throwing', async () => {
    const gone = Object.assign(new Error('gone'), { statusCode: 410 });
    expect(
      await deliverWebPush(TARGET, '{}', {
        vapidKeys: VAPID_KEYS,
        subject: SUBJECT,
        sender: rejectingWith(gone),
      }),
    ).toEqual({ delivery: 'expired', statusCode: 410 });
  });

  it('reports any other failure with its status, or none', async () => {
    expect(
      await deliverWebPush(TARGET, '{}', {
        vapidKeys: VAPID_KEYS,
        subject: SUBJECT,
        sender: rejectingWith(new Error('socket hang up')),
      }),
    ).toEqual({ delivery: 'failed', statusCode: null });
  });

  it('sends through the sender the composition root chose when the call names none', async () => {
    const chosen = succeeding();
    usePushSender(chosen);
    await deliverWebPush(TARGET, '{}', { vapidKeys: VAPID_KEYS, subject: SUBJECT });
    expect(chosen).toHaveBeenCalledOnce();
  });

  it('prefers the sender the call names over the chosen one', async () => {
    const chosen = succeeding();
    const named = succeeding();
    usePushSender(chosen);
    await deliverWebPush(TARGET, '{}', { vapidKeys: VAPID_KEYS, subject: SUBJECT, sender: named });
    expect(named).toHaveBeenCalledOnce();
    expect(chosen).not.toHaveBeenCalled();
  });

  it('notes the push as a write outside the database in the event of the request', async () => {
    vi.spyOn(process.stdout, 'write').mockReturnValue(true);
    const runInWideEvent = buildWideEventRun({ serviceName: 'an-api', recordOnSpan: vi.fn() });
    const outsideWrites = await runInWideEvent({}, async () => {
      await deliverWebPush(TARGET, '{}', {
        vapidKeys: VAPID_KEYS,
        subject: SUBJECT,
        sender: succeeding(),
      });
      return findOpenWideEvent()?.outsideWrites;
    });
    expect(outsideWrites).toEqual(['web_push']);
  });

  it('sends through the web-push library by default', async () => {
    const sendNotification = vi
      .spyOn(webPush, 'sendNotification')
      .mockResolvedValue({ statusCode: 201, body: '', headers: {} });
    expect(await deliverWebPush(TARGET, '{}', { vapidKeys: VAPID_KEYS, subject: SUBJECT })).toEqual(
      { delivery: 'delivered', statusCode: null },
    );
    expect(sendNotification).toHaveBeenCalledOnce();
  });
});

describe('generateVapidKeyPair', () => {
  it('generates a P-256 pair in the base64url form web-push signs with', () => {
    const pair = generateVapidKeyPair();
    expect(Object.keys(pair).sort()).toEqual(['privateKey', 'publicKey']);
    expect(pair.publicKey).toMatch(BASE64URL);
    expect(pair.privateKey).toMatch(BASE64URL);
    expect(Buffer.from(pair.publicKey, 'base64url')).toHaveLength(UNCOMPRESSED_P256_POINT_BYTES);
    expect(Buffer.from(pair.privateKey, 'base64url')).toHaveLength(P256_PRIVATE_KEY_BYTES);
  });

  it('generates a different pair each time', () => {
    expect(generateVapidKeyPair().privateKey).not.toBe(generateVapidKeyPair().privateKey);
  });
});
