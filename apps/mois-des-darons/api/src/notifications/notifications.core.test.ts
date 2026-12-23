import { describe, expect, it } from 'vitest';
import {
  buildAlertPayload,
  countDelivered,
  selectExpiredEndpoints,
  selectFailureReports,
} from './notifications.core';

const DEVICES = [
  { endpoint: 'https://web.push.apple.com/a' },
  { endpoint: 'https://fcm.googleapis.com/b' },
  { endpoint: 'https://updates.push.services.mozilla.com/c' },
];
const DELIVERED = { delivery: 'delivered', statusCode: null } as const;
const EXPIRED = { delivery: 'expired', statusCode: 410 } as const;
const FAILED = { delivery: 'failed', statusCode: 500 } as const;
const OUTCOMES = [DELIVERED, EXPIRED, FAILED];

// @FollowsBlueprint test-pure-unit
describe('buildAlertPayload', () => {
  it('names the task and opens its vote', () => {
    expect(buildAlertPayload({ taskId: 'task-1', title: 'Trier le garage' })).toEqual({
      title: 'Nouvelle tâche au vote',
      body: 'Trier le garage',
      url: '/?ecran=taches&vue=au-vote&tache=task-1',
      tag: 'task-proposed:task-1',
    });
  });
});

describe('the outcomes of an alert', () => {
  it('names the devices whose subscription expired', () => {
    expect(selectExpiredEndpoints(DEVICES, OUTCOMES)).toEqual(['https://fcm.googleapis.com/b']);
  });

  it('reports a failed send by the host of its push service, never the device address', () => {
    expect(selectFailureReports(DEVICES, OUTCOMES)).toEqual([
      { host: 'updates.push.services.mozilla.com', statusCode: 500 },
    ]);
  });

  it('counts the delivered sends', () => {
    expect(countDelivered(OUTCOMES)).toBe(1);
  });

  it('reads a device with no outcome as neither expired nor failed', () => {
    expect(selectExpiredEndpoints(DEVICES, [])).toEqual([]);
    expect(selectFailureReports(DEVICES, [])).toEqual([]);
  });
});
