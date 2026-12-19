import { describe, expect, it } from 'vitest';
import { isRegistrationSweepEvent } from './lambda-event.core';

const API_GATEWAY_EVENT = {
  version: '2.0',
  routeKey: '$default',
  rawPath: '/api/editions',
  headers: {},
  requestContext: { http: { method: 'GET', path: '/api/editions' } },
  isBase64Encoded: false,
};

// @FollowsBlueprint test-pure-unit
describe('isRegistrationSweepEvent', () => {
  it('routes the payload of the minute schedule to the sweep', () => {
    expect(isRegistrationSweepEvent({ job: 'registration-sweep' })).toBe(true);
  });

  it('leaves an API Gateway event to Hono', () => {
    expect(isRegistrationSweepEvent(API_GATEWAY_EVENT)).toBe(false);
  });

  it('refuses a job of another name, or the job payload with an extra key', () => {
    expect(isRegistrationSweepEvent({ job: 'streak-reminder' })).toBe(false);
    expect(isRegistrationSweepEvent({ job: 'registration-sweep', rawPath: '/api' })).toBe(false);
  });

  it('refuses a value that is not an object', () => {
    expect(isRegistrationSweepEvent('registration-sweep')).toBe(false);
    expect(isRegistrationSweepEvent(null)).toBe(false);
  });
});
