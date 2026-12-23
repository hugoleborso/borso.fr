import { HTTPException } from 'hono/http-exception';
import { describe, expect, it } from 'vitest';
import { selectErrorResponse, translateUnreadableBody } from './error-response.core';
import { CompetitionRefusalError } from './competition-refusal.types';

// @FollowsBlueprint test-pure-unit
describe('selectErrorResponse', () => {
  it('answers a refusal with its own code and status', () => {
    expect(selectErrorResponse(new CompetitionRefusalError('pseudo-taken'))).toEqual({
      body: { error: 'pseudo-taken' },
      status: 409,
    });
  });

  it('answers the status the code carries', () => {
    expect(selectErrorResponse(new CompetitionRefusalError('task-not-found')).status).toBe(404);
  });

  it('answers an unexpected failure for any other error', () => {
    expect(selectErrorResponse(new Error('connection reset'))).toEqual({
      body: { error: 'unexpected-failure' },
      status: 500,
    });
  });

  it('never lets the message of an unexpected failure out', () => {
    expect(JSON.stringify(selectErrorResponse(new Error('secret')))).not.toContain('secret');
  });

  it('answers an unexpected failure for a thrown value that is not an error', () => {
    expect(selectErrorResponse('boom').body.error).toBe('unexpected-failure');
  });
});

describe('translateUnreadableBody', () => {
  it('reads a body that is not JSON as a value out of range, so it never reaches Sentry', () => {
    expect(translateUnreadableBody(new HTTPException(400))).toEqual(
      new CompetitionRefusalError('value-out-of-range'),
    );
  });

  it.each([new HTTPException(503), new Error('connection reset'), 'boom'])(
    'hands any other failure back as it came',
    (failure) => {
      expect(translateUnreadableBody(failure)).toBe(failure);
    },
  );
});
