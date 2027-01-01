import * as Sentry from '@sentry/aws-serverless';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildTestContext, requestJson, TEST_SECRETS } from '../../../test/app-utils';
import { truncateAllTables } from '../../../test/database-utils';
import { getDatabase } from '../database/client';
import { startErrorReporting } from '../helpers/observability/error-reporting.adapter';

const FLUSH_TIMEOUT_MILLISECONDS = 2_000;
const BATCH_KEY = 'cle-du-lot-prive';
const RUN_SUMMARY = 'resume prive du lot';
const NOTE = 'une note privee';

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

async function postBatch(): Promise<Response> {
  const { app } = buildTestContext();
  return await requestJson(app, '/api/agent/changes', {
    method: 'POST',
    headers: { authorization: `Bearer ${TEST_SECRETS['agent-token-mac'] ?? ''}` },
    body: {
      idempotencyKey: BATCH_KEY,
      actor: 'routine:nuit',
      runId: 'run-1',
      summary: RUN_SUMMARY,
      operations: [{ op: 'document.write', slug: 'etat/notes', content: NOTE }],
    },
  });
}

// @FollowsBlueprint test-back-e2e
describe('an assistant batch that fails in the database', () => {
  beforeAll(() => {
    startErrorReporting({
      dsn: 'https://publickey@example.invalid/2',
      environment: 'prod',
      tracesSampleRate: 1,
    });
  });

  beforeEach(async () => {
    await truncateAllTables();
  });

  afterAll(async () => {
    await Sentry.close();
  });

  it.each(['memory_change_batch', 'memory_document'])(
    'writes, for %s, the statement and the driver code to the logs and to Sentry, and nothing the batch says',
    async (table) => {
      sentry.sent.length = 0;
      const write = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
      await getDatabase().execute(sql.raw(`ALTER TABLE ${table} RENAME TO hidden_table`));
      let status = 0;
      try {
        ({ status } = await postBatch());
      } finally {
        await getDatabase().execute(sql.raw(`ALTER TABLE hidden_table RENAME TO ${table}`));
      }
      await Sentry.flush(FLUSH_TIMEOUT_MILLISECONDS);
      const logged = write.mock.calls.map(([line]) => String(line)).join('');
      write.mockRestore();
      const reported = sentry.sent.join('');

      expect(status).toBe(500);
      expect(logged).toContain('"service.name":"talos-api"');
      expect(reported).toContain('"exception"');
      for (const record of [logged, reported]) {
        expect(record).toContain('code=42P01');
        expect(record).toContain(`from \\"${table}\\"`);
        for (const said of [BATCH_KEY, RUN_SUMMARY, NOTE, 'params:'])
          expect(record).not.toContain(said);
      }
    },
  );
});
