import { describe, expect, it } from 'vitest';
import {
  buildDeliveryKey,
  buildNotificationPayload,
  countDelivered,
  isShotgunOpeningRecent,
  type PushMessage,
  SHOTGUN_OPENING_PUSH_WINDOW_MILLISECONDS,
  selectExpiredDeviceIds,
  selectFailureReports,
} from './notifications.core';

const DEADLINE = new Date('2027-01-20T11:00:00Z');
const PASSED_AT = new Date('2027-05-01T08:05:00Z');

const SHOTGUN_OPENED: PushMessage = {
  kind: 'shotgun-opened',
  editionSlug: 'lepin-2027',
  editionName: 'Last Loop Lépin 2027',
};
const SEAT_WON: PushMessage = { kind: 'seat-won', requestId: 'request-1', deadline: DEADLINE };
const PAYMENT_REMINDER: PushMessage = {
  kind: 'payment-reminder',
  requestId: 'request-1',
  deadline: DEADLINE,
  paymentReference: '3L-K7QM',
};
const BIB_CONFIRMED: PushMessage = {
  kind: 'bib-confirmed',
  requestId: 'request-1',
  paidAt: new Date('2027-01-18T09:30:00Z'),
  bibLabel: '#17',
};
const STATION_PASSAGE: PushMessage = {
  kind: 'station-passage',
  editionSlug: 'lepin-2027',
  runnerSlug: 'camille roux',
  runnerName: 'Camille',
  stationId: 'col',
  stationName: 'Le col',
  loopIndex: 3,
  passedAt: PASSED_AT,
};
const LOOP_FINISHED: PushMessage = {
  kind: 'loop-finished',
  editionSlug: 'lepin-2027',
  runnerSlug: 'camille-roux',
  runnerName: 'Camille',
  loopIndex: 3,
  finishedAt: PASSED_AT,
};

const DELIVERED = { delivery: 'delivered', statusCode: null } as const;
const EXPIRED = { delivery: 'expired', statusCode: 410 } as const;
const FAILED = { delivery: 'failed', statusCode: 500 } as const;

// @FollowsBlueprint test-pure-unit
describe('buildNotificationPayload', () => {
  it('writes each push in French, with Paris times', () => {
    expect(
      [
        SHOTGUN_OPENED,
        SEAT_WON,
        PAYMENT_REMINDER,
        BIB_CONFIRMED,
        STATION_PASSAGE,
        LOOP_FINISHED,
      ].map((message) => buildNotificationPayload(message, 'fr')),
    ).toEqual([
      {
        title: 'Le shotgun est ouvert',
        body: 'Les dossards de Last Loop Lépin 2027 sont ouverts. Clique sur Mon dossard.',
        url: '/shotgun',
        tag: 'shotgun-opened:lepin-2027',
      },
      {
        title: 'Tu as une place',
        body: 'Paie ton dossard avant mercredi 20 janvier à 12:00.',
        url: '/paiement',
        tag: 'seat-won:request-1:2027-01-20T11:00:00.000Z',
      },
      {
        title: 'Plus que 24 h pour payer',
        body: 'Ta place expire mercredi 20 janvier à 12:00. Référence du virement 3L-K7QM.',
        url: '/paiement',
        tag: 'payment-reminder:request-1:2027-01-20T11:00:00.000Z',
      },
      {
        title: 'Dossard confirmé',
        body: 'Ton dossard #17 est confirmé. Rendez-vous sur la ligne de départ.',
        url: '/confirmation',
        tag: 'bib-confirmed:request-1:2027-01-18T09:30:00.000Z',
      },
      {
        title: 'Camille à Le col',
        body: 'Boucle 3, passage à 10:05.',
        url: '/r/camille%20roux',
        tag: 'station-passage:lepin-2027:camille roux:3:col',
      },
      {
        title: 'Camille a bouclé',
        body: 'Boucle 3 terminée à 10:05.',
        url: '/r/camille-roux',
        tag: 'loop-finished:lepin-2027:camille-roux:3',
      },
    ]);
  });

  it('writes each push in English for a device that subscribed in English', () => {
    expect(
      [
        SHOTGUN_OPENED,
        SEAT_WON,
        PAYMENT_REMINDER,
        BIB_CONFIRMED,
        STATION_PASSAGE,
        LOOP_FINISHED,
      ].map((message) => {
        const englishPush = buildNotificationPayload(message, 'en');
        return [englishPush.title, englishPush.body];
      }),
    ).toEqual([
      ['The shotgun is open', 'Bibs for Last Loop Lépin 2027 are open. Tap My bib.'],
      ['You have a place', 'Pay for your bib before Wednesday 20 January at 12:00.'],
      [
        '24 hours left to pay',
        'Your place expires Wednesday 20 January at 12:00. Transfer reference 3L-K7QM.',
      ],
      ['Bib confirmed', 'Your bib #17 is confirmed. See you on the start line.'],
      ['Camille at Le col', 'Loop 3, passed at 10:05.'],
      ['Camille finished a loop', 'Loop 3 finished at 10:05.'],
    ]);
  });
});

describe('buildDeliveryKey', () => {
  it('sends a second seat-won push when the same request wins a seat again with a new deadline', () => {
    const later = { ...SEAT_WON, deadline: new Date('2027-01-23T11:00:00Z') };
    expect(buildDeliveryKey(later)).not.toEqual(buildDeliveryKey(SEAT_WON));
  });

  it('keys the bib confirmation on the request and the time it was paid, so a new payment pushes again', () => {
    expect(buildDeliveryKey(BIB_CONFIRMED)).toEqual({
      kind: 'bib-confirmed',
      subjectKey: 'request-1:2027-01-18T09:30:00.000Z',
    });
  });
});

describe('isShotgunOpeningRecent', () => {
  const opensAt = new Date('2027-01-17T11:00:00Z');

  it('announces an opening during the hour that follows it', () => {
    expect(isShotgunOpeningRecent(opensAt, opensAt)).toBe(true);
    expect(
      isShotgunOpeningRecent(
        opensAt,
        new Date(opensAt.getTime() + SHOTGUN_OPENING_PUSH_WINDOW_MILLISECONDS - 1),
      ),
    ).toBe(true);
  });

  it('stays silent before the opening and once the hour is over', () => {
    expect(isShotgunOpeningRecent(opensAt, new Date(opensAt.getTime() - 1))).toBe(false);
    expect(
      isShotgunOpeningRecent(
        opensAt,
        new Date(opensAt.getTime() + SHOTGUN_OPENING_PUSH_WINDOW_MILLISECONDS),
      ),
    ).toBe(false);
  });
});

describe('delivery outcomes', () => {
  const targets = [
    { deviceId: 'device-a', endpoint: 'https://web.push.apple.com/a' },
    { deviceId: 'device-b', endpoint: 'https://fcm.googleapis.com/b' },
    { deviceId: 'device-c', endpoint: 'https://updates.push.services.mozilla.com/c' },
  ];
  const outcomes = [DELIVERED, EXPIRED, FAILED];

  it('names the devices whose subscription expired', () => {
    expect(selectExpiredDeviceIds(targets, outcomes)).toEqual(['device-b']);
  });

  it('reports each failed send by push service host and status', () => {
    expect(selectFailureReports(targets, outcomes)).toEqual([
      { host: 'updates.push.services.mozilla.com', statusCode: 500 },
    ]);
  });

  it('reads a device with no outcome as neither expired nor failed', () => {
    expect(selectExpiredDeviceIds(targets, [])).toEqual([]);
    expect(selectFailureReports(targets, [])).toEqual([]);
  });

  it('counts the delivered sends', () => {
    expect(countDelivered(outcomes)).toBe(1);
  });

  it('reads a device the send never reached as neither expired nor failed', () => {
    expect(selectExpiredDeviceIds(targets, [DELIVERED])).toEqual([]);
    expect(selectFailureReports(targets, [DELIVERED])).toEqual([]);
  });
});
