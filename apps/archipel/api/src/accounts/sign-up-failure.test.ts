import { inspect } from 'node:util';
import * as Sentry from '@sentry/aws-serverless';
import { sql } from 'drizzle-orm';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { Browser } from '../../../test/account-utils';
import { truncateAllTables } from '../../../test/database-utils';
import { getDatabase } from '../database/client';
import { startErrorReporting } from '../helpers/observability/error-reporting.adapter';

const sentry = vi.hoisted((): { readonly sent: string[] } => ({ sent: [] }));

vi.mock(import('@sentry/aws-serverless'), async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    init: (options) =>
      actual.init({
        ...options,
        transport: (transportOptions) =>
          actual.createTransport(transportOptions, async (request) => {
            sentry.sent.push(
              typeof request.body === 'string'
                ? request.body
                : new TextDecoder().decode(request.body),
            );
            return await Promise.resolve({ statusCode: 200 });
          }),
      }),
  };
});

const ADA = {
  email: 'ada@example.test',
  password: 'correct horse battery',
  nickname: 'Ada Lovelace',
};
const FLUSH_TIMEOUT_MILLISECONDS = 2_000;

function recordPrintedLines(): () => string {
  const writes = [process.stdout, process.stderr].map((stream) =>
    vi.spyOn(stream, 'write').mockImplementation(() => true),
  );
  const consoleCalls = (['error', 'warn', 'info', 'log', 'debug'] as const).map((method) =>
    vi.spyOn(console, method),
  );
  return () =>
    [
      ...writes.flatMap((write) => write.mock.calls.map(([line]) => String(line))),
      ...consoleCalls.flatMap((call) => call.mock.calls.map((values) => inspect(values))),
    ].join('\n');
}

// @FollowsBlueprint test-back-e2e
describe('a sign-up that fails in the database', () => {
  beforeAll(() => {
    startErrorReporting({
      dsn: 'https://publickey@example.invalid/2',
      environment: 'preview',
      tracesSampleRate: 1,
    });
  });

  beforeEach(async () => {
    await truncateAllTables();
    await getDatabase().execute(
      sql`ALTER TABLE auth_user ADD CONSTRAINT refuse_every_row CHECK (false) NOT VALID`,
    );
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await getDatabase().execute(sql`ALTER TABLE auth_user DROP CONSTRAINT refuse_every_row`);
  });

  afterAll(async () => {
    await Sentry.close();
  });

  it('is told in the wide event with its statement and driver code, and prints and reports no value of the player', async () => {
    const readPrintedLines = recordPrintedLines();

    const answer = await new Browser().request('POST', '/api/accounts/sign-up', ADA);
    await Sentry.flush(FLUSH_TIMEOUT_MILLISECONDS);
    const printed = readPrintedLines();
    vi.restoreAllMocks();
    const reported = sentry.sent.join('\n');

    expect(answer.status).toBe(500);
    expect(reported).toContain('"exception"');
    for (const record of [printed, reported]) {
      for (const secret of [ADA.email, ADA.nickname, 'params:']) {
        expect(record).not.toContain(secret);
      }
    }
    for (const fact of ['code=23514', 'constraint_name=refuse_every_row', 'insert into']) {
      expect(printed).toContain(fact);
    }
  });
});
