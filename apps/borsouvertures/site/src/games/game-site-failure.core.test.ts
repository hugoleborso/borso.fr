import { describe, expect, it } from 'vitest';
import { nameRejectedAnswer, nameUnansweredRequest } from './game-site-failure.core';

// @FollowsBlueprint test-pure-unit
describe('nameRejectedAnswer', () => {
  it.each([
    [404, { outcome: 'absent' }],
    [410, { outcome: 'absent' }],
    [403, { outcome: 'refused', status: '403' }],
    [429, { outcome: 'refused', status: '429' }],
    [500, { outcome: 'unreadable', status: '500' }],
  ])('names the status %i', (status, answer) => {
    expect(nameRejectedAnswer(status)).toEqual(answer);
  });
});

describe('nameUnansweredRequest', () => {
  it('names a stop first, then the missing network, then a refusal', () => {
    expect(nameUnansweredRequest(true, false)).toEqual({ outcome: 'stopped' });
    expect(nameUnansweredRequest(true, true)).toEqual({ outcome: 'stopped' });
    expect(nameUnansweredRequest(false, false)).toEqual({ outcome: 'offline' });
    expect(nameUnansweredRequest(false, true)).toEqual({
      outcome: 'refused',
      status: 'unanswered',
    });
  });
});
