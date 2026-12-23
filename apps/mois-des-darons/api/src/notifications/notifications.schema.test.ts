import { describe, expect, it } from 'vitest';
import { pushSubscriptionInputSchema, pushSubscriptionRemovalSchema } from './notifications.schema';

const ENDPOINT = 'https://web.push.apple.com/device-1';
const KEYS = { p256dh: 'device-1-key', auth: 'device-1-auth' };

function isSubscriptionAccepted(overrides: Record<string, unknown>): boolean {
  return pushSubscriptionInputSchema.safeParse({ endpoint: ENDPOINT, keys: KEYS, ...overrides })
    .success;
}

// @FollowsBlueprint test-pure-unit
describe('pushSubscriptionInputSchema', () => {
  it('takes the subscription as a browser writes it, and keeps what a push needs', () => {
    expect(
      pushSubscriptionInputSchema.parse({ endpoint: ENDPOINT, expirationTime: null, keys: KEYS }),
    ).toEqual({ endpoint: ENDPOINT, keys: KEYS });
  });

  it('refuses an endpoint that is not https, or not an address', () => {
    expect(isSubscriptionAccepted({ endpoint: 'http://push.example/device-1' })).toBe(false);
    expect(isSubscriptionAccepted({ endpoint: 'xhttps://push.example/device-1' })).toBe(false);
    expect(isSubscriptionAccepted({ endpoint: 'httpsx://push.example/device-1' })).toBe(false);
    expect(isSubscriptionAccepted({ endpoint: 'device-1' })).toBe(false);
  });

  it('refuses an endpoint or a key too long, and an empty key', () => {
    expect(isSubscriptionAccepted({ endpoint: `${ENDPOINT}${'a'.repeat(2_000)}` })).toBe(false);
    expect(isSubscriptionAccepted({ keys: { ...KEYS, auth: '' } })).toBe(false);
    expect(isSubscriptionAccepted({ keys: { ...KEYS, p256dh: 'a'.repeat(501) } })).toBe(false);
  });
});

describe('pushSubscriptionRemovalSchema', () => {
  it('needs the endpoint alone, and takes a whole subscription too', () => {
    expect(pushSubscriptionRemovalSchema.parse({ endpoint: ENDPOINT })).toEqual({
      endpoint: ENDPOINT,
    });
    expect(pushSubscriptionRemovalSchema.parse({ endpoint: ENDPOINT, keys: KEYS })).toEqual({
      endpoint: ENDPOINT,
    });
    expect(pushSubscriptionRemovalSchema.safeParse({}).success).toBe(false);
  });
});
