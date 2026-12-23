import { type PushSender, usePushSender } from '@borso/shared/notifications/web-push';
import { vi } from 'vitest';
import { z } from 'zod';
import type { Browser } from './account-utils';

const DELIVERED_ANSWER = { statusCode: 201, body: '', headers: {} };

const pushTargetSchema = z.object({ endpoint: z.string() });
const notificationPayloadSchema = z.strictObject({
  title: z.string(),
  body: z.string(),
  url: z.string(),
  tag: z.string(),
});

// @FollowsBlueprint test-fixtures-object-mother
export function buildSubscription(device: string) {
  return {
    endpoint: `https://web.push.apple.com/${device}`,
    expirationTime: null,
    keys: { p256dh: `${device}-key`, auth: `${device}-auth` },
  };
}

export function stubPushService(
  answer: (endpoint: string) => Promise<typeof DELIVERED_ANSWER> = async () =>
    await Promise.resolve(DELIVERED_ANSWER),
) {
  const send = vi
    .fn<PushSender>()
    .mockImplementation(async (target) => await answer(pushTargetSchema.parse(target).endpoint));
  usePushSender(send);
  return send;
}

export async function refusePush(statusCode: number): Promise<never> {
  return await Promise.reject(Object.assign(new Error('push refused'), { statusCode }));
}

export function readSentNotifications(send: ReturnType<typeof stubPushService>) {
  return send.mock.calls.map(([target, payload]) => ({
    endpoint: pushTargetSchema.parse(target).endpoint,
    ...notificationPayloadSchema.parse(JSON.parse(z.string().parse(payload))),
  }));
}

export async function subscribeDevice(browser: Browser, device: string): Promise<Response> {
  return await browser.request('PUT', '/api/notifications/subscription', buildSubscription(device));
}

export async function unsubscribeDevice(browser: Browser, device: string): Promise<Response> {
  const { endpoint } = buildSubscription(device);
  return await browser.request('DELETE', '/api/notifications/subscription', { endpoint });
}
