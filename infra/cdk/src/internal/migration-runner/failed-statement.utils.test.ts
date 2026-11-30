import { describe, expect, it } from 'vitest';
import {
  nameFailedStatement,
  QUOTED_STATEMENT_MAX_LENGTH,
  quoteStatement,
} from './failed-statement.utils.js';

// @FollowsBlueprint test-pure-unit
describe('quoteStatement', () => {
  it('puts a statement on one line', () => {
    expect(quoteStatement('  DROP TABLE\n\t"sketch_lane";  ')).toBe('DROP TABLE "sketch_lane";');
  });

  it('keeps a statement at the limit whole and cuts a longer one', () => {
    const atLimit = 'x'.repeat(QUOTED_STATEMENT_MAX_LENGTH);
    expect(quoteStatement(atLimit)).toBe(atLimit);
    expect(quoteStatement(`${atLimit}y`)).toBe(`${atLimit}…`);
  });
});

describe('nameFailedStatement', () => {
  it('names the migration and the statement in the message, and keeps the code and the cause', () => {
    const error = Object.assign(new Error('column "song_id" does not exist'), { code: '42703' });
    const named = nameFailedStatement(
      error,
      '0027_drop_sketch_lane.sql',
      'DROP TABLE "sketch_lane";',
    );
    expect(named).toBeInstanceOf(Error);
    expect(named).toMatchObject({
      message:
        '0027_drop_sketch_lane.sql: column "song_id" does not exist [statement: DROP TABLE "sketch_lane";]',
      code: '42703',
      cause: error,
    });
  });

  it('hands back a thrown value that is not an Error as it came', () => {
    expect(nameFailedStatement('boom', '0001.sql', 'SELECT 1')).toBe('boom');
  });
});
