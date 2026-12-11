import { describe, expect, it } from 'vitest';
import {
  buildPushRequestOptions,
  classifyPushFailure,
  readPushFailureStatus,
} from './web-push.core';

const VAPID_KEYS = { publicKey: 'public', privateKey: 'private' };

// @FollowsBlueprint test-pure-unit
describe('classifyPushFailure', () => {
  it('reads a gone or unknown subscription as expired, with its status', () => {
    expect(classifyPushFailure({ statusCode: 410 })).toEqual({
      delivery: 'expired',
      statusCode: 410,
    });
    expect(classifyPushFailure({ statusCode: 404 })).toEqual({
      delivery: 'expired',
      statusCode: 404,
    });
  });

  it('reads any other failure as a failure, with its status or none', () => {
    expect(classifyPushFailure({ statusCode: 500 })).toEqual({
      delivery: 'failed',
      statusCode: 500,
    });
    expect(classifyPushFailure({ statusCode: 403 })).toEqual({
      delivery: 'failed',
      statusCode: 403,
    });
    expect(classifyPushFailure(new Error('network'))).toEqual({
      delivery: 'failed',
      statusCode: null,
    });
  });
});

describe('readPushFailureStatus', () => {
  it('reads the status a push service answered, or none', () => {
    expect(readPushFailureStatus({ statusCode: 429 })).toBe(429);
    expect(readPushFailureStatus(new Error('socket hang up'))).toBeNull();
  });
});

describe('buildPushRequestOptions', () => {
  it('signs as the subject, keeps the push a day and asks for the urgency and the timeout', () => {
    expect(
      buildPushRequestOptions({
        vapidKeys: VAPID_KEYS,
        subject: 'https://app.example',
        urgency: 'high',
        timeoutMilliseconds: 3_000,
      }),
    ).toEqual({
      vapidDetails: { subject: 'https://app.example', publicKey: 'public', privateKey: 'private' },
      urgency: 'high',
      TTL: 86_400,
      timeout: 3_000,
    });
  });

  it('asks for normal urgency and leaves the socket unbounded by default', () => {
    const options = buildPushRequestOptions({
      vapidKeys: VAPID_KEYS,
      subject: 'https://app.example',
    });
    expect(options).toEqual({
      vapidDetails: { subject: 'https://app.example', publicKey: 'public', privateKey: 'private' },
      urgency: 'normal',
      TTL: 86_400,
    });
    expect(Object.keys(options)).not.toContain('timeout');
  });
});
