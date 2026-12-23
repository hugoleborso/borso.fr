import { afterEach, describe, expect, it, vi } from 'vitest';
import { handler } from './main.export';

const exportArchive = vi.hoisted(() => ({ archiveExport: vi.fn() }));
const reportUnhandledError = vi.hoisted(() => vi.fn(async () => await Promise.resolve()));
const CLOCK = { getRemainingTimeInMillis: () => 60_000 };

vi.mock('./backups/export-archive.adapter', () => exportArchive);
vi.mock(import('./helpers/observability/error-reporting.adapter'), async (importOriginal) => ({
  ...(await importOriginal()),
  reportUnhandledError,
}));

function captureWrittenLines() {
  return vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
}

function readWrittenEvents(write: ReturnType<typeof captureWrittenLines>): unknown[] {
  return write.mock.calls.map(([line]) => {
    const writtenEvent: unknown = JSON.parse(String(line));
    return writtenEvent;
  });
}

afterEach(() => {
  vi.restoreAllMocks();
  exportArchive.archiveExport.mockReset();
  reportUnhandledError.mockClear();
});

describe('the export job handler', () => {
  it('runs the weekly export inside one scheduled wide event', async () => {
    const write = captureWrittenLines();
    const archived = { manifestKey: 'exports/x/manifest.json', pageCount: 2, rowCount: 3 };
    exportArchive.archiveExport.mockResolvedValueOnce(archived);

    expect(await handler({}, CLOCK)).toBe(archived);
    expect(exportArchive.archiveExport).toHaveBeenCalledWith({ remainingMilliseconds: 60_000 });
    expect(reportUnhandledError).not.toHaveBeenCalled();

    expect(readWrittenEvents(write)).toMatchObject([
      {
        'service.name': 'talos-api',
        'event.kind': 'scheduled',
        'scheduled.job': 'export',
        outcome: 'success',
      },
    ]);
  });

  it('records the failure of an export that threw, reports it to Sentry with its reason and throws it on', async () => {
    const write = captureWrittenLines();
    const failure = new Error('the export answered 503');
    exportArchive.archiveExport.mockRejectedValueOnce(failure);

    await expect(handler({}, CLOCK)).rejects.toBe(failure);
    expect(reportUnhandledError).toHaveBeenCalledExactlyOnceWith(failure);

    expect(readWrittenEvents(write)).toMatchObject([
      { 'scheduled.job': 'export', outcome: 'failed', 'error.message': 'the export answered 503' },
    ]);
  });
});
