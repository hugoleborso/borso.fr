import { describe, expect, it } from 'vitest';
import {
  describeRequest,
  describeVisitor,
  describeWait,
  isFinalAnswer,
  judgeStoredWrite,
  selectOldestKeptMoment,
  selectSentKey,
  type StoredWrite,
  type WriteClaim,
} from './idempotent-writes.core';

const CLAIMED_AT = new Date('2026-12-23T10:00:00.000Z');
const CLAIM: WriteClaim = {
  key: 'key',
  memberId: 'member',
  visitorFingerprint: null,
  requestFingerprint: 'request',
  createdAt: new Date('2026-12-23T10:00:05.000Z'),
};
const UNANSWERED: StoredWrite = {
  ...CLAIM,
  createdAt: CLAIMED_AT,
  status: null,
  contentType: null,
  body: null,
};
const ANSWER = { status: 201, contentType: 'application/json', body: '{}' };

// @FollowsBlueprint test-pure-unit
describe('judgeStoredWrite', () => {
  it('serves the stored answer to the same write of the same member', () => {
    expect(judgeStoredWrite({ ...UNANSWERED, ...ANSWER }, CLAIM)).toStrictEqual({
      kind: 'answered',
      answer: ANSWER,
    });
  });

  it.each([
    ['another member', { memberId: 'other' }],
    ['a signed-out visitor', { memberId: null, visitorFingerprint: 'visitor' }],
    ['another visitor', { visitorFingerprint: 'visitor' }],
    ['another request', { requestFingerprint: 'other' }],
  ])('refuses the key to %s, answered or not', (_who, difference) => {
    const claim = { ...CLAIM, ...difference };
    expect(judgeStoredWrite({ ...UNANSWERED, ...ANSWER }, claim)).toStrictEqual({
      kind: 'key-reused',
    });
    expect(judgeStoredWrite(UNANSWERED, claim)).toStrictEqual({ kind: 'key-reused' });
  });

  it('holds a claim in progress until 30 seconds have passed, then calls it abandoned', () => {
    const justBefore = { ...CLAIM, createdAt: new Date('2026-12-23T10:00:29.999Z') };
    const onTime = { ...CLAIM, createdAt: new Date('2026-12-23T10:00:30.000Z') };
    expect(judgeStoredWrite(UNANSWERED, justBefore)).toStrictEqual({ kind: 'in-progress' });
    expect(judgeStoredWrite(UNANSWERED, onTime)).toStrictEqual({ kind: 'abandoned' });
  });
});

describe('isFinalAnswer', () => {
  it.each([200, 201, 204, 400, 403, 404, 409, 422, 499])('keeps %i', (status) => {
    expect(isFinalAnswer(status)).toBe(true);
  });

  it.each([401, 408, 429, 500, 502, 503, 504])('lets %i be sent again', (status) => {
    expect(isFinalAnswer(status)).toBe(false);
  });
});

describe('describeRequest', () => {
  it('names the method, the target and the body', () => {
    expect(describeRequest({ method: 'POST', target: '/api/tasks?a=1', body: '{}' })).toBe(
      'POST\n/api/tasks?a=1\n{}',
    );
  });
});

describe('selectSentKey', () => {
  it('reads the key of a kept write only', () => {
    const kept = { key: 'key', method: 'POST', path: '/api/tasks' };
    expect(selectSentKey(kept)).toBe('key');
    expect(selectSentKey({ ...kept, key: undefined })).toBeNull();
    expect(selectSentKey({ ...kept, path: '/api/auth/login' })).toBeNull();
  });
});

describe('describeWait', () => {
  it('reads the wait and the tries as numbers', () => {
    expect(describeWait({ waitedMilliseconds: '1500', tries: '2' })).toStrictEqual({
      'kept_write.waited_ms': 1500,
      'kept_write.tries': 2,
    });
  });

  it.each([undefined, '', '-1', '1.5', 'soon', '1'.repeat(16)])('leaves out %s', (header) => {
    expect(describeWait({ waitedMilliseconds: header, tries: header })).toStrictEqual({
      'kept_write.waited_ms': undefined,
      'kept_write.tries': undefined,
    });
  });
});

describe('describeVisitor', () => {
  it('names nobody when no token was sent', () => {
    expect(describeVisitor([undefined, ''])).toBeNull();
  });

  it('tells apart the same token sent under two headers', () => {
    expect(describeVisitor(['token', undefined])).toBe('["token",null]');
    expect(describeVisitor([undefined, 'token'])).toBe('[null,"token"]');
  });
});

describe('selectOldestKeptMoment', () => {
  it('goes back 30 days', () => {
    expect(selectOldestKeptMoment(CLAIMED_AT)).toStrictEqual(new Date('2026-11-23T10:00:00.000Z'));
  });
});
