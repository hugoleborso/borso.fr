import { type PushSender, usePushSender } from '@borso/shared/notifications/web-push';
import { vi } from 'vitest';
import { z } from 'zod';
import type { createApp } from '../api/src/app';

type App = ReturnType<typeof createApp>;

const DELIVERED_ANSWER = { statusCode: 201, body: '', headers: {} };

const pushTargetSchema = z.object({ endpoint: z.string() });
const notificationPayloadSchema = z.object({
  title: z.string(),
  body: z.string(),
  url: z.string(),
  tag: z.string(),
});

export type SentNotification = z.infer<typeof notificationPayloadSchema> & {
  readonly endpoint: string;
};

// @FollowsBlueprint test-fixtures-object-mother
export function stubPushService(
  answer: () => Promise<typeof DELIVERED_ANSWER> = async () =>
    await Promise.resolve(DELIVERED_ANSWER),
) {
  const send = vi.fn<PushSender>().mockImplementation(answer);
  usePushSender(send);
  return send;
}

export function readSentNotifications(
  send: ReturnType<typeof stubPushService>,
): SentNotification[] {
  return send.mock.calls.map(([target, payload]) => ({
    endpoint: pushTargetSchema.parse(target).endpoint,
    ...notificationPayloadSchema.parse(JSON.parse(z.string().parse(payload))),
  }));
}

export function deviceIdOf(device: number): string {
  return `00000000-0000-4000-8000-${String(device).padStart(12, '0')}`;
}

export function deviceEndpoint(device: number): string {
  return `https://web.push.apple.com/device-${device}`;
}

export interface DeviceSubscriptionOptions {
  readonly cookie?: string;
  readonly locale?: 'fr' | 'en';
  readonly wantsShotgunOpening?: boolean;
}

// @FollowsBlueprint test-fixtures-object-mother
export async function subscribeDevice(
  app: App,
  device: number,
  options: DeviceSubscriptionOptions = {},
): Promise<Response> {
  return app.request(`/api/push/subscriptions/${deviceIdOf(device)}`, {
    method: 'PUT',
    headers: {
      'content-type': 'application/json',
      ...(options.cookie === undefined ? {} : { cookie: options.cookie }),
    },
    body: JSON.stringify({
      endpoint: deviceEndpoint(device),
      keys: { p256dh: `device-${device}-key`, auth: `device-${device}-auth` },
      locale: options.locale ?? 'fr',
      ...(options.wantsShotgunOpening === undefined
        ? {}
        : { wantsShotgunOpening: options.wantsShotgunOpening }),
    }),
  });
}
