import { describe, expect, it } from 'vitest';
import { storedInstantSchema, storedTextSchema } from './stored-value.schema';

// @FollowsBlueprint test-pure-unit
describe('storedInstantSchema', () => {
  it.each(['2026-09-19T07:00:00+02:00', '0001-01-01T00:00:00Z', '9999-12-31T23:59:59Z'])(
    'accepts %s',
    (value) => {
      expect(storedInstantSchema.safeParse(value).success).toBe(true);
    },
  );

  it.each([
    '2026-09-19',
    '0000-05-15T05:00:00Z',
    '0001-01-01T00:00:00+02:00',
    '9999-12-31T23:59:59-23:59',
  ])('refuses %s, which has no offset or falls outside years 1 to 9999', (value) => {
    expect(storedInstantSchema.safeParse(value).success).toBe(false);
  });

  it('says which years it accepts', () => {
    expect(storedInstantSchema.safeParse('0000-05-15T05:00:00Z').error?.issues[0]?.message).toBe(
      'a year from 1 to 9999 only',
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
