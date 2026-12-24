/**
 * @vitest-environment node
 */

import { afterEach, describe, expect, it, vi } from 'vitest';
import { readSecureParameter } from '../helpers/secrets/parameter-store.client';
import { putJsonObject } from '../helpers/storage/object-store.client';
import { archiveExport, ExportArchiveError, type ExportFetcher } from './export-archive.adapter';
import { runInWideEvent } from '../helpers/observability/wide-event.adapter';

vi.mock('../helpers/secrets/parameter-store.client', () => ({ readSecureParameter: vi.fn() }));
vi.mock('../helpers/storage/object-store.client', () => ({ putJsonObject: vi.fn() }));

const EXPORT_URL = 'https://talos.borso.fr/api/agent/export/page';
const ENVIRONMENT = {
  EXPORT_BUCKET: 'export-bucket',
  EXPORT_URL,
  AGENT_TOKEN_PARAMETER: '/talos/agent-token-build',
};
const NOW = new Date('2026-10-18T02:00:00Z');
const FOLDER = 'exports/2026-10-18T020000Z';
const REMAINING_MILLISECONDS = 60_000;
const CURSOR = '["memory_event","e1"]';
const FIRST_PAGE = JSON.stringify({
  exportedAt: '2026-10-18T02:00:04Z',
  tables: { memory_entity: [{ slug: 'a' }], memory_event: [{ id: 'e1' }] },
  next: CURSOR,
});
const LAST_PAGE = JSON.stringify({
  exportedAt: '2026-10-18T02:00:05Z',
  tables: { memory_event: [{ id: 'e2' }] },
  next: null,
});

function answers(...bodies: readonly string[]) {
  const remaining = [...bodies];
  return vi.fn<ExportFetcher>(
    async () => await Promise.resolve(new Response(remaining.shift() ?? '{}')),
  );
}

function refuses(body: string, status: number) {
  return vi.fn<ExportFetcher>(async () => await Promise.resolve(new Response(body, { status })));
}

const readsToken = async () => await Promise.resolve('jeton');
const storesNothing = () => vi.fn(async () => await Promise.resolve());

afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

async function readEventOf(work: () => Promise<unknown>): Promise<unknown> {
  const write = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
  await runInWideEvent({}, work);
  const line = String(write.mock.calls[0]?.[0]);
  write.mockRestore();
  const writtenEvent: unknown = JSON.parse(line);
  return writtenEvent;
}

// @FollowsBlueprint test-node-adapter
describe('archiveExport', () => {
  it('records the calls and what was stored on the wide event', async () => {
    const event = await readEventOf(() =>
      archiveExport({
        fetcher: answers(FIRST_PAGE, LAST_PAGE),
        readParameter: readsToken,
        storeObject: storesNothing(),
        environment: ENVIRONMENT,
        now: NOW,
        remainingMilliseconds: REMAINING_MILLISECONDS,
      }),
    );
    expect(event).toMatchObject({
      'talos_api.calls': 2,
      'talos_api.status_code': 200,
      'export.object_key': `${FOLDER}/manifest.json`,
      'export.pages': 2,
      'export.rows': 3,
    });
  });

  it('stores each page as it was answered, then the manifest that says the export is whole', async () => {
    const fetcher = answers(FIRST_PAGE, LAST_PAGE);
    const storeObject = storesNothing();
    const archived = await archiveExport({
      fetcher,
      readParameter: readsToken,
      storeObject,
      environment: ENVIRONMENT,
      now: NOW,
      remainingMilliseconds: REMAINING_MILLISECONDS,
    });
    expect(archived).toEqual({
      manifestKey: `${FOLDER}/manifest.json`,
      pageCount: 2,
      rowCount: 3,
    });
    expect(fetcher.mock.calls.map(([url]) => url)).toEqual([
      EXPORT_URL,
      `${EXPORT_URL}?${new URLSearchParams({ after: CURSOR }).toString()}`,
    ]);
    expect(fetcher.mock.calls[0]?.[1]).toMatchObject({
      method: 'GET',
      headers: { Authorization: 'Bearer jeton', 'Accept-Encoding': 'gzip' },
    });
    expect(storeObject.mock.calls).toEqual([
      ['export-bucket', `${FOLDER}/page-0001.json`, FIRST_PAGE],
      ['export-bucket', `${FOLDER}/page-0002.json`, LAST_PAGE],
      [
        'export-bucket',
        `${FOLDER}/manifest.json`,
        JSON.stringify({
          exportedAt: '2026-10-18T02:00:00.000Z',
          pageKeys: [`${FOLDER}/page-0001.json`, `${FOLDER}/page-0002.json`],
          rowCount: 3,
        }),
      ],
    ]);
  });

  it('falls back to the process environment, Parameter Store, fetch, S3 and the clock', async () => {
    vi.stubEnv('EXPORT_BUCKET', ENVIRONMENT.EXPORT_BUCKET);
    vi.stubEnv('EXPORT_URL', ENVIRONMENT.EXPORT_URL);
    vi.stubEnv('AGENT_TOKEN_PARAMETER', ENVIRONMENT.AGENT_TOKEN_PARAMETER);
    vi.mocked(readSecureParameter).mockResolvedValue('jeton');
    vi.stubGlobal('fetch', answers(LAST_PAGE));
    const archived = await archiveExport({ remainingMilliseconds: REMAINING_MILLISECONDS });
    expect(archived.manifestKey).toMatch(/^exports\/\d{4}-\d{2}-\d{2}T\d{6}Z\/manifest\.json$/);
    expect(readSecureParameter).toHaveBeenCalledWith('/talos/agent-token-build');
    expect(putJsonObject).toHaveBeenCalledTimes(2);
  });

  it('names every missing setting', async () => {
    await expect(
      archiveExport({
        environment: { EXPORT_BUCKET: 'b' },
        remainingMilliseconds: REMAINING_MILLISECONDS,
      }),
    ).rejects.toThrow('missing EXPORT_URL, AGENT_TOKEN_PARAMETER');
  });

  it('names its failures so the Lambda log tells them from a crash', async () => {
    await expect(
      archiveExport({ environment: {}, remainingMilliseconds: REMAINING_MILLISECONDS }),
    ).rejects.toMatchObject({ name: 'ExportArchiveError' });
  });

  it('fails when the token cannot be read', async () => {
    await expect(
      archiveExport({
        readParameter: async () => await Promise.resolve(undefined),
        environment: ENVIRONMENT,
        remainingMilliseconds: REMAINING_MILLISECONDS,
      }),
    ).rejects.toThrow('/talos/agent-token-build could not be read');
  });

  it('fails with the answer when the api refuses a page', async () => {
    await expect(
      archiveExport({
        fetcher: refuses('{"error":"jeton invalide"}', 401),
        readParameter: readsToken,
        environment: ENVIRONMENT,
        remainingMilliseconds: REMAINING_MILLISECONDS,
      }),
    ).rejects.toThrow(
      new ExportArchiveError('export page 1 answered 401: {"error":"jeton invalide"}'),
    );
  });

  it('stores no manifest when a later page is not an export', async () => {
    const storeObject = storesNothing();
    await expect(
      archiveExport({
        fetcher: answers(FIRST_PAGE, '{}'),
        readParameter: readsToken,
        storeObject,
        environment: ENVIRONMENT,
        now: NOW,
        remainingMilliseconds: REMAINING_MILLISECONDS,
      }),
    ).rejects.toThrow('export page 2 is not { exportedAt, tables, next }');
    expect(storeObject.mock.calls).toEqual([
      ['export-bucket', `${FOLDER}/page-0001.json`, FIRST_PAGE],
    ]);
  });

  it('gives up five seconds before the Lambda would be killed, so the failure is still reported', async () => {
    const abortAfter = vi.spyOn(AbortSignal, 'timeout');
    const fetcher = answers(LAST_PAGE, LAST_PAGE);
    const run = async (remainingMilliseconds: number) =>
      await archiveExport({
        fetcher,
        readParameter: readsToken,
        storeObject: storesNothing(),
        environment: ENVIRONMENT,
        remainingMilliseconds,
      });
    await run(REMAINING_MILLISECONDS);
    await run(1_000);
    expect(abortAfter.mock.calls).toEqual([[55_000], [0]]);
    expect(fetcher.mock.calls[0]?.[1].signal).toBe(abortAfter.mock.results[0]?.value);
  });
});
