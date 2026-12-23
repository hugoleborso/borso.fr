import { describe, expect, it } from 'vitest';
import { storedInstantSchema, storedTextSchema } from './stored-value.schema';

// @FollowsBlueprint test-pure-unit
describe('storedInstantSchema', () => {
  it.each(['2026-09-19T07:00:00+02:00', '0001-01-01T00:00:00Z'])('accepts %s', (value) => {
    expect(storedInstantSchema.safeParse(value).success).toBe(true);
  });

  it.each(['2026-09-19', '0000-05-15T05:00:00Z', '0001-01-01T00:00:00+02:00'])(
    'refuses %s, which has no offset or falls in year 0',
    (value) => {
      expect(storedInstantSchema.safeParse(value).success).toBe(false);
    },
  );

  it('says why it refuses year 0', () => {
    expect(storedInstantSchema.safeParse('0000-05-15T05:00:00Z').error?.issues[0]?.message).toBe(
      'a date after year 0 only',
    );
  });
});

describe('storedTextSchema', () => {
  it('refuses the null character Postgres cannot store, and says so', () => {
    expect(storedTextSchema.safeParse('Lépin').success).toBe(true);
    expect(storedTextSchema.safeParse('a\u0000b').error?.issues[0]?.message).toBe(
      'no null character',
    );
  });
});
