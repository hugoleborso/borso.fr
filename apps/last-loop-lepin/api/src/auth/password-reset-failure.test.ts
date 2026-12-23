import * as Sentry from '@sentry/aws-serverless';
import { sql } from 'drizzle-orm';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  forgetRecordedAccountEmails,
  listRecordedAccountEmails,
} from '@borso/shared/account-handling/recorded-account-email';
import { truncateAllTables } from '../../../test/database-utils';
import { createApp } from '../app';
import { getDatabase } from '../database/client';
import {
  flushErrorReports,
  startErrorReporting,
} from '../helpers/observability/error-reporting.adapter';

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

const TOKEN_IN_AN_IDENTIFIER = /reset-password:\w/;

const LOU = { email: 'lou@example.fr', password: 'loop after loop', displayName: 'Lou' };

async function postJson(path: string, body: unknown): Promise<number> {
  const response = await createApp().request(`/api/auth/password/${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  return response.status;
}

async function runWhileDatabaseRefuses(
  statements: { readonly refuse: string; readonly accept: string },
  work: () => Promise<number>,
): Promise<number> {
  await getDatabase().execute(sql.raw(statements.refuse));
  try {
    return await work();
  } finally {
    await getDatabase().execute(sql.raw(statements.accept));
  }
}

function hidingTable(table: string) {
  return {
    refuse: `ALTER TABLE ${table} RENAME TO hidden_table`,
    accept: `ALTER TABLE hidden_table RENAME TO ${table}`,
  };
}

function refusingEveryRowOf(table: string) {
  return {
    refuse: `ALTER TABLE ${table} ADD CONSTRAINT refuse_every_row CHECK (false) NOT VALID`,
    accept: `ALTER TABLE ${table} DROP CONSTRAINT refuse_every_row`,
  };
}

// @FollowsBlueprint test-back-e2e
describe('a password reset that fails in the database', () => {
  beforeAll(() => {
    startErrorReporting({
      dsn: 'https://publickey@example.invalid/2',
      environment: 'preview',
      tracesSampleRate: 1,
    });
  });

  beforeEach(async () => {
    await truncateAllTables();
    forgetRecordedAccountEmails();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  afterAll(async () => {
    await Sentry.close();
  });

  it.each([
    {
      failure: 'a token that cannot be spent',
      path: 'reset',
      statements: hidingTable('auth_verification'),
      facts: ['code=42P01', 'delete from'],
    },
    {
      failure: 'a password that cannot be stored',
      path: 'reset',
      statements: refusingEveryRowOf('auth_account'),
      facts: ['code=23514', 'constraint_name=refuse_every_row', 'update'],
    },
    {
      failure: 'a link that cannot be stored',
      path: 'reset-request',
      statements: refusingEveryRowOf('auth_verification'),
      facts: ['code=23514', 'constraint_name=refuse_every_row', 'insert into'],
    },
    {
      failure: 'a request that cannot be counted',
      path: 'reset-request',
      statements: refusingEveryRowOf('password_reset_requests'),
      facts: ['code=23514', 'constraint_name=refuse_every_row', 'insert into'],
    },
  ])(
    'reports $failure with the statement and the driver code, and no value of the runner',
    async ({ path, statements, facts }) => {
      await postJson('sign-up', LOU);
      await postJson('reset-request', { email: LOU.email });
      const token = /reset=(\S+)/.exec(listRecordedAccountEmails()[0]?.text ?? '')?.[1] ?? '';
      expect(token).not.toBe('');
      await flushErrorReports();
      sentry.sent.length = 0;
      const write = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);

      const status = await runWhileDatabaseRefuses(statements, async () =>
        postJson(path, path === 'reset' ? { token, password: 'one more loop' } : LOU),
      );
      await flushErrorReports();
      const wideEvent = write.mock.calls.map(([line]) => String(line)).join('');
      write.mockRestore();
      const reported = sentry.sent.join('');

      expect(status).toBe(500);
      expect(reported).toContain('"exception"');
      for (const record of [wideEvent, reported]) {
        for (const fact of ['FailedQuery', ...facts]) expect(record).toContain(fact);
        expect(record).not.toMatch(TOKEN_IN_AN_IDENTIFIER);
        for (const secret of [token, LOU.email, 'scrypt$', 'params:']) {
          expect(record).not.toContain(secret);
        }
      }
    },
  );
});
