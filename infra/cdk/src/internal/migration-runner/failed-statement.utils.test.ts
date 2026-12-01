import { describe, expect, it } from 'vitest';
import { nameFailedStatement, QUOTED_STATEMENT_MAX_LENGTH } from './failed-statement.utils.js';

// @FollowsBlueprint test-pure-unit
describe('nameFailedStatement', () => {
  it('names the migration and the statement in the message, and keeps the code and the cause', () => {
    const error = Object.assign(new Error('column "song_id" does not exist'), { code: '42703' });
    const named = nameFailedStatement(
      error,
      '0027_drop_sketch_lane.sql',
      '  DROP TABLE\n  "sketch_lane";\n',
    );
    expect(named).toBeInstanceOf(Error);
    expect(named).toMatchObject({
      message:
        '0027_drop_sketch_lane.sql: column "song_id" does not exist [statement: DROP TABLE "sketch_lane";]',
      code: '42703',
      cause: error,
    });
  });

  it('quotes the statement on one line, cut at the limit', () => {
    const long = `SELECT  \n${'x'.repeat(QUOTED_STATEMENT_MAX_LENGTH)}`;
    const named = nameFailedStatement(new Error('boom'), '0001.sql', long);
    expect(named).toMatchObject({
      message: `0001.sql: boom [statement: SELECT ${'x'.repeat(QUOTED_STATEMENT_MAX_LENGTH - 7)}]`,
    });
  });

  it('hands back a thrown value that is not an Error as it came', () => {
    expect(nameFailedStatement('boom', '0001.sql', 'SELECT 1')).toBe('boom');
  });
});
