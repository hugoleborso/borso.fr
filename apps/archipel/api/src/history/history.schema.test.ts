import { describe, expect, it } from 'vitest';
import { historyQuerySchema, statisticsParamSchema } from './history.schema';

// @FollowsBlueprint test-pure-unit
describe('the inputs of the history routes', () => {
  it('reads the first page without a cursor and a later page with one', () => {
    expect(historyQuerySchema.parse({})).toStrictEqual({});
    expect(historyQuerySchema.parse({ cursor: 'abc' })).toStrictEqual({ cursor: 'abc' });
  });

  it('refuses an empty cursor and one longer than any cursor the API writes', () => {
    expect(historyQuerySchema.safeParse({ cursor: '' }).success).toBe(false);
    expect(historyQuerySchema.safeParse({ cursor: 'a'.repeat(201) }).success).toBe(false);
    expect(historyQuerySchema.safeParse({ cursor: 'a'.repeat(200) }).success).toBe(true);
  });

  it('needs the code of the game whose statistics it reads', () => {
    expect(statisticsParamSchema.safeParse({ code: '' }).success).toBe(false);
    expect(statisticsParamSchema.parse({ code: 'ABCDE' })).toStrictEqual({ code: 'ABCDE' });
  });
});
