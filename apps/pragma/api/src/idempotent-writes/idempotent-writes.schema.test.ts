import { describe, expect, it } from 'vitest';
import { idempotencyKeySchema } from './idempotent-writes.schema';

// @FollowsBlueprint test-pure-unit
describe('idempotencyKeySchema', () => {
  it('takes a UUID and nothing else', () => {
    const key = '0b7c1f52-7a53-4a4e-9f0e-0d6a1b1c2d3e';
    expect(idempotencyKeySchema.safeParse(key).success).toBe(true);
    expect(idempotencyKeySchema.safeParse(`${key}0`).success).toBe(false);
    expect(idempotencyKeySchema.safeParse('').success).toBe(false);
  });
});
