import { usePushSender } from '@borso/shared/notifications/web-push';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { sessionCookieFor, truncateAllTables } from '../../../test/database-utils';
import {
  deviceEndpoint,
  deviceIdOf,
  readSentNotifications,
  stubPushService,
  subscribeDevice,
} from '../../../test/push-utils';
import { createApp } from '../app';
import { notifyAccounts, notifyFollowers, notifyShotgunOpening } from './notifications.service';

const subscriptionAnswerSchema = z.object({
  subscription: z.object({ wantsShotgunOpening: z.boolean() }).nullable(),
});
const publicKeyAnswerSchema = z.object({ publicKey: z.string().min(1) });
const followsAnswerSchema = z.object({ runnerSlugs: z.array(z.string()) });

const NOW = new Date('2027-05-01T08:05:00Z');
const TIMING = { occurredAt: NOW, now: NOW };
const OPENS_AT = new Date('2027-01-17T11:00:00Z');
const EDITION = 'lepin-2027';
const PAID_AT = new Date('2027-01-18T09:30:00Z');

const PASSAGE = {
  kind: 'station-passage',
  editionSlug: EDITION,
  runnerSlug: 'camille',
  runnerName: 'Camille',
  stationId: 'col',
  stationName: 'Le col',
  loopIndex: 3,
  passedAt: NOW,
} as const;

const CAMILLE = { id: 'google-sub-camille', email: 'camille@example.fr', displayName: 'Camille' };

async function readJson<Shape>(answer: Response, schema: z.ZodType<Shape>): Promise<Shape> {
  return schema.parse(await answer.json());
}

// @FollowsBlueprint test-repository-integration
describe('push subscriptions and follows', () => {
  const app = createApp();

  beforeEach(async () => {
    await truncateAllTables();
  });

  afterEach(() => {
    usePushSender(null);
  });

  async function readSubscription(device: number) {
    const answer = await app.request(`/api/push/subscriptions/${deviceIdOf(device)}`);
    return (await readJson(answer, subscriptionAnswerSchema)).subscription;
  }

  async function follow(method: 'PUT' | 'DELETE', device: number, runner: string) {
    const answer = await app.request(
      `/api/follows/${EDITION}/${runner}?deviceId=${deviceIdOf(device)}`,
      { method },
    );
    return (await readJson(answer, followsAnswerSchema)).runnerSlugs;
  }

  describe('VAPID key pair', () => {
    it('is generated on first use, stored, and given unchanged afterwards', async () => {
      const [first, second] = await Promise.all([
        app.request('/api/push/public-key'),
        app.request('/api/push/public-key'),
      ]);
      const third = await app.request('/api/push/public-key');
      const keys = await Promise.all(
        [first, second, third].map(async (answer) => readJson(answer, publicKeyAnswerSchema)),
      );
      expect(new Set(keys.map((key) => key.publicKey)).size).toBe(1);
    });
  });

  describe('a device subscription', () => {
    it('is kept per device without an account, and keeps the opening choice a later save leaves out', async () => {
      expect(await readSubscription(1)).toBeNull();
      expect((await subscribeDevice(app, 1)).status).toBe(200);
      expect(await readSubscription(1)).toEqual({ wantsShotgunOpening: false });

      await subscribeDevice(app, 1, { wantsShotgunOpening: true });
      await subscribeDevice(app, 1);
      expect(await readSubscription(1)).toEqual({ wantsShotgunOpening: true });

      await subscribeDevice(app, 1, { wantsShotgunOpening: false });
      expect(await readSubscription(1)).toEqual({ wantsShotgunOpening: false });
    });

    it('is deleted on request', async () => {
      await subscribeDevice(app, 1);
      const answer = await app.request(`/api/push/subscriptions/${deviceIdOf(1)}`, {
        method: 'DELETE',
      });
      expect(answer.status).toBe(200);
      expect(await readSubscription(1)).toBeNull();
    });

    it('refuses a device id that is not a uuid', async () => {
      const answer = await app.request('/api/push/subscriptions/device-1');
      expect(answer.status).toBe(400);
    });

    it('carries the pushes of the account signed in when it subscribed, in the device language', async () => {
      const send = stubPushService();
      const cookie = await sessionCookieFor(CAMILLE);
      await subscribeDevice(app, 1, { cookie, locale: 'en' });
      await subscribeDevice(app, 2);

      const outcome = await notifyAccounts(
        [CAMILLE.id],
        { kind: 'bib-confirmed', requestId: 'request-1', paidAt: PAID_AT, bibLabel: '#17' },
        TIMING,
      );

      expect(outcome).toBe('sent');
      expect(readSentNotifications(send)).toEqual([
        {
          endpoint: deviceEndpoint(1),
          title: 'Bib confirmed',
          body: 'Your bib #17 is confirmed. See you on the start line.',
          url: '/confirmation',
          tag: `bib-confirmed:request-1:${PAID_AT.toISOString()}`,
        },
      ]);
    });

    it('keeps the account it was linked to when it saves again signed out', async () => {
      const send = stubPushService();
      await subscribeDevice(app, 1, { cookie: await sessionCookieFor(CAMILLE) });
      await subscribeDevice(app, 1);

      await notifyAccounts(
        [CAMILLE.id],
        { kind: 'bib-confirmed', requestId: 'request-1', paidAt: PAID_AT, bibLabel: '#17' },
        TIMING,
      );
      expect(send).toHaveBeenCalledTimes(1);
    });
  });

  describe('a push', () => {
    it('goes out once, however many times it is asked for', async () => {
      const send = stubPushService();
      await subscribeDevice(app, 1, { cookie: await sessionCookieFor(CAMILLE) });
      const message = {
        kind: 'bib-confirmed',
        requestId: 'request-1',
        paidAt: PAID_AT,
        bibLabel: '#17',
      } as const;

      const outcomes = await Promise.all([
        notifyAccounts([CAMILLE.id], message, TIMING),
        notifyAccounts([CAMILLE.id], message, TIMING),
      ]);
      const later = await notifyAccounts([CAMILLE.id], message, TIMING);

      expect(outcomes.toSorted()).toEqual(['already-sent', 'sent']);
      expect(later).toBe('already-sent');
      expect(send).toHaveBeenCalledTimes(1);
    });

    it('deletes a subscription whose push service answers that it expired', async () => {
      stubPushService(async () =>
        Promise.reject(Object.assign(new Error('gone'), { statusCode: 410 })),
      );
      await subscribeDevice(app, 1, { cookie: await sessionCookieFor(CAMILLE) });

      await notifyAccounts(
        [CAMILLE.id],
        { kind: 'bib-confirmed', requestId: 'request-1', paidAt: PAID_AT, bibLabel: '#17' },
        TIMING,
      );

      expect(await readSubscription(1)).toBeNull();
    });

    it('keeps a subscription whose push service failed for another reason', async () => {
      stubPushService(async () =>
        Promise.reject(Object.assign(new Error('down'), { statusCode: 500 })),
      );
      await subscribeDevice(app, 1, { cookie: await sessionCookieFor(CAMILLE) });

      const outcome = await notifyAccounts(
        [CAMILLE.id],
        { kind: 'bib-confirmed', requestId: 'request-1', paidAt: PAID_AT, bibLabel: '#17' },
        TIMING,
      );

      expect(outcome).toBe('sent');
      expect(await readSubscription(1)).toEqual({ wantsShotgunOpening: false });
    });

    it('answers no-recipients for an account with no device', async () => {
      const send = stubPushService();
      const outcome = await notifyAccounts(
        [CAMILLE.id],
        { kind: 'bib-confirmed', requestId: 'request-1', paidAt: PAID_AT, bibLabel: '#17' },
        TIMING,
      );
      expect(outcome).toBe('no-recipients');
      expect(send).not.toHaveBeenCalled();
    });
  });

  describe('the shotgun opening', () => {
    it('reaches only the devices that asked for it, during the hour after the opening', async () => {
      const send = stubPushService();
      await subscribeDevice(app, 1, { wantsShotgunOpening: true });
      await subscribeDevice(app, 2);
      const opening = {
        editionSlug: EDITION,
        editionName: 'Last Loop Lépin 2027',
        opensAt: OPENS_AT,
      };

      expect(await notifyShotgunOpening(opening, new Date(OPENS_AT.getTime() - 1))).toBe(
        'no-recipients',
      );
      expect(await notifyShotgunOpening(opening, OPENS_AT)).toBe('sent');
      expect(await notifyShotgunOpening(opening, new Date(OPENS_AT.getTime() + 60_000))).toBe(
        'already-sent',
      );
      expect(readSentNotifications(send).map((sent) => sent.endpoint)).toEqual([deviceEndpoint(1)]);
    });
  });

  describe('follows', () => {
    it('keep the edition and the runner the client typed out of the event', async () => {
      const write = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
      const typed = `/api/follows/ada-lovelace/grace-hopper?deviceId=${deviceIdOf(1)}`;
      for (const method of ['PUT', 'DELETE']) await app.request(typed, { method });
      await app.request('/api/editions/ada-lovelace');
      const events = write.mock.calls.map(([line]) => String(line)).join('');
      write.mockRestore();

      expect(events).toContain('follow_saved');
      expect(events).toContain('follow_deleted');
      expect(events).toContain('/api/editions/:');
      expect(events).not.toMatch(/ada-lovelace|grace-hopper/);
    });

    it('are kept per device and edition, and listed', async () => {
      expect(await follow('PUT', 1, 'camille')).toEqual(['camille']);
      expect(await follow('PUT', 1, 'basile')).toEqual(['basile', 'camille']);
      expect(await follow('PUT', 1, 'camille')).toEqual(['basile', 'camille']);
      expect(await follow('DELETE', 1, 'basile')).toEqual(['camille']);

      const listed = await app.request(`/api/follows/${EDITION}?deviceId=${deviceIdOf(1)}`);
      expect((await readJson(listed, followsAnswerSchema)).runnerSlugs).toEqual(['camille']);
      const other = await app.request(`/api/follows/${EDITION}?deviceId=${deviceIdOf(2)}`);
      expect((await readJson(other, followsAnswerSchema)).runnerSlugs).toEqual([]);
    });

    it('send each passage to the subscribed devices following that runner', async () => {
      const send = stubPushService();
      await subscribeDevice(app, 1);
      await subscribeDevice(app, 2);
      await subscribeDevice(app, 3);
      await follow('PUT', 1, 'camille');
      await follow('PUT', 2, 'basile');
      await follow('PUT', 4, 'camille');

      expect(await notifyFollowers(PASSAGE, TIMING)).toBe('sent');
      expect(readSentNotifications(send)).toEqual([
        {
          endpoint: deviceEndpoint(1),
          title: 'Camille à Le col',
          body: 'Boucle 3, passage à 10:05.',
          url: '/r/camille',
          tag: 'station-passage:lepin-2027:camille:3:col',
        },
      ]);
    });
  });
});
