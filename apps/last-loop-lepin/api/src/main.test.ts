import type * as RegistrationSweep from './registration/registration-sweep.service';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { handler } from './main';

const sweep = vi.hoisted(() => ({ sweepRegistrations: vi.fn() }));

vi.mock('./registration/registration-sweep.service', async (importOriginal) => ({
  ...(await importOriginal<typeof RegistrationSweep>()),
  ...sweep,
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
  sweep.sweepRegistrations.mockReset();
});

describe('the scheduled registration sweep', () => {
  it('runs inside one scheduled wide event that names its job', async () => {
    const write = captureWrittenLines();
    sweep.sweepRegistrations.mockResolvedValueOnce([]);

    await handler({ job: 'registration-sweep' });

    expect(sweep.sweepRegistrations).toHaveBeenCalledOnce();
    expect(readWrittenEvents(write)).toStrictEqual([
      expect.objectContaining({
        'service.name': 'last-loop-lepin-api',
        'event.kind': 'scheduled',
        'scheduled.job': 'registration-sweep',
        outcome: 'success',
      }),
    ]);
  });

  it('records the failure of a sweep that threw and throws it on', async () => {
    const write = captureWrittenLines();
    const failure = new RangeError('no edition');
    sweep.sweepRegistrations.mockRejectedValueOnce(failure);

    await expect(handler({ job: 'registration-sweep' })).rejects.toBe(failure);

    expect(readWrittenEvents(write)).toStrictEqual([
      expect.objectContaining({
        'scheduled.job': 'registration-sweep',
        outcome: 'failed',
        'error.type': 'RangeError',
      }),
    ]);
  });
});
