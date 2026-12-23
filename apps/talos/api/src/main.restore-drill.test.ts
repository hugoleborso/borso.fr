import { afterEach, describe, expect, it, vi } from 'vitest';
import { handler } from './main.restore-drill';

const restoreDrill = vi.hoisted(() => ({ runRestoreDrill: vi.fn() }));

vi.mock('./backups/restore-drill.adapter', () => restoreDrill);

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
  restoreDrill.runRestoreDrill.mockReset();
});

describe('the restore drill handler', () => {
  it('runs the restore drill inside one scheduled wide event', async () => {
    const write = captureWrittenLines();
    const started = { step: 'backup-started', backupJobId: 'job-1' };
    restoreDrill.runRestoreDrill.mockResolvedValueOnce(started);

    expect(await handler()).toBe(started);

    expect(readWrittenEvents(write)).toMatchObject([
      {
        'service.name': 'talos-api',
        'event.kind': 'scheduled',
        'scheduled.job': 'restore-drill',
        outcome: 'success',
      },
    ]);
  });

  it('records the failure of a restore drill that threw and throws it on', async () => {
    const write = captureWrittenLines();
    const failure = new Error('missing CLUSTER_ARN');
    restoreDrill.runRestoreDrill.mockRejectedValueOnce(failure);

    await expect(handler()).rejects.toBe(failure);

    expect(readWrittenEvents(write)).toMatchObject([
      {
        'scheduled.job': 'restore-drill',
        outcome: 'failed',
        'error.message': 'missing CLUSTER_ARN',
      },
    ]);
  });
});
