// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { deferred } from '../../lib/queries/queries.test-utils';
import { queueTake } from '../../lib/take-queue.setup';
import { hearToldFailures } from '../../lib/told-failures.test-utils';
import { useRecordingSheet } from './recording-sheet.hook';

vi.mock('../../lib/take-queue.setup', () => ({ queueTake: vi.fn() }));

const SONG = { songId: 'song-1', songTitle: 'Le Phare', sessionId: 'session-1' };
const STARTED_AT = Date.parse('2026-12-31T20:00:00.000Z');
const FILE_ADDRESS = 'blob:take';
const toldFailures = hearToldFailures();

class FakeRecorder extends EventTarget {
  static readonly started: FakeRecorder[] = [];
  readonly mimeType = 'audio/mp4';
  state: RecordingState = 'inactive';
  start(): void {
    this.state = 'recording';
    FakeRecorder.started.push(this);
  }
  stop(): void {
    this.state = 'inactive';
    this.dispatchEvent(Object.assign(new Event('dataavailable'), { data: new Blob(['la']) }));
    this.dispatchEvent(new Event('stop'));
  }
}

function getRecorder(): FakeRecorder {
  const recorder = FakeRecorder.started.at(-1);
  if (recorder === undefined) throw new Error('nothing records');
  return recorder;
}

const openSheet = () => renderHook(useRecordingSheet).result;
type Sheet = ReturnType<typeof openSheet>;

async function record(sheet: Sheet, subject: Parameters<Sheet['current']['start']>[0] = SONG) {
  await act(async () => {
    await sheet.current.start(subject);
  });
  vi.setSystemTime(STARTED_AT + 42_000);
}

const stop = async (sheet: Sheet): Promise<void> => {
  await act(async () => {
    await sheet.current.stop();
  });
};

// @FollowsBlueprint test-jsdom-gap-stub
describe('useRecordingSheet', () => {
  const microphone = { open: vi.fn<() => Promise<{ getTracks: () => [] }>>() };
  const addresses = { create: vi.fn(() => FILE_ADDRESS), revoke: vi.fn() };

  beforeEach(() => {
    vi.useFakeTimers({ now: STARTED_AT, toFake: ['Date'] });
    FakeRecorder.started.length = 0;
    microphone.open.mockResolvedValue({ getTracks: () => [] });
    vi.mocked(queueTake).mockResolvedValue('queued');
    vi.stubGlobal('MediaRecorder', FakeRecorder);
    vi.stubGlobal('navigator', { mediaDevices: { getUserMedia: microphone.open } });
    URL.createObjectURL = addresses.create;
    URL.revokeObjectURL = addresses.revoke;
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it('shows nothing until a song is recorded, and stops nothing', async () => {
    const sheet = openSheet();
    expect(sheet.current).toMatchObject({
      subject: null,
      isUploadOpen: false,
      view: { isOpen: false },
    });
    await stop(sheet);
    expect(sheet.current.view.isOpen).toBe(false);
    expect(queueTake).not.toHaveBeenCalled();
  });

  it('says it waits for the microphone, then counts from the moment it records', async () => {
    const allowed = deferred<{ getTracks: () => [] }>();
    microphone.open.mockReturnValue(allowed.promise);
    const sheet = openSheet();
    act(() => void sheet.current.start(SONG));
    expect(sheet.current).toMatchObject({
      subject: SONG,
      view: { messageKey: 'takes.recording.starting' },
    });
    await act(async () => {
      allowed.resolve({ getTracks: () => [] });
      await allowed.promise;
    });
    expect(sheet.current.view).toMatchObject({ isRecording: true, elapsedSince: STARTED_AT });
  });

  it('queues the take of the song and closes, once however often stop is pressed', async () => {
    const queueing = deferred<'queued'>();
    vi.mocked(queueTake).mockReturnValue(queueing.promise);
    const sheet = openSheet();
    await record(sheet);
    await act(async () => {
      void sheet.current.stop();
      void sheet.current.stop();
      await Promise.resolve();
    });
    expect(sheet.current.view.messageKey).toBe('takes.recording.saving');
    await act(async () => {
      queueing.resolve('queued');
      await queueing.promise;
    });
    expect(sheet.current.view.isOpen).toBe(false);
    expect(vi.mocked(queueTake).mock.calls).toEqual([
      [
        {
          songId: 'song-1',
          sessionId: 'session-1',
          recordedAt: new Date(STARTED_AT),
          durationSeconds: 42,
          rawContentType: 'audio/mp4',
          source: 'live',
          isFromPracticeMode: false,
        },
        expect.any(Blob),
      ],
    ]);
  });

  it('marks the take recorded from the practice mode', async () => {
    const sheet = openSheet();
    await record(sheet, { ...SONG, isFromPracticeMode: true });
    await stop(sheet);
    expect(vi.mocked(queueTake).mock.calls[0]?.[0].isFromPracticeMode).toBe(true);
  });

  it('keeps what was played when a call cuts the microphone, and says so', async () => {
    const queueing = deferred<'queued'>();
    vi.mocked(queueTake).mockReturnValue(queueing.promise);
    const sheet = openSheet();
    await record(sheet);
    act(() => getRecorder().stop());
    expect(sheet.current.view.messageKey).toBe('takes.recording.saving');
    await act(async () => {
      queueing.resolve('queued');
      await queueing.promise;
    });
    expect(sheet.current.view.messageKey).toBe('takes.recording.interrupted');
    expect(toldFailures.takeIncidentMet.mock.calls).toEqual([['RecordingInterrupted']]);
    await stop(sheet);
    expect(queueTake).toHaveBeenCalledTimes(1);
    expect(sheet.current.view.messageKey).toBe('takes.recording.interrupted');
  });

  it('offers the file of a take the phone could not keep, and frees it on closing', async () => {
    vi.mocked(queueTake).mockResolvedValue('quota-exceeded');
    const sheet = openSheet();
    await record(sheet);
    await stop(sheet);
    expect(sheet.current.view.download).toEqual({ url: FILE_ADDRESS, name: 'Le Phare.m4a' });
    expect(addresses.create).toHaveBeenCalledWith(vi.mocked(queueTake).mock.calls[0]?.[1]);
    act(() => sheet.current.close());
    expect(addresses.revoke.mock.calls).toEqual([[FILE_ADDRESS]]);
    expect(sheet.current.view.isOpen).toBe(false);
  });

  it('offers a file to send when the microphone is refused, and nothing to stop', async () => {
    microphone.open.mockRejectedValue(new DOMException('no', 'NotAllowedError'));
    const sheet = openSheet();
    await record(sheet);
    expect(sheet.current.view.messageKey).toBe('takes.recording.denied');
    await stop(sheet);
    expect(sheet.current.view.messageKey).toBe('takes.recording.denied');
    act(() => sheet.current.uploadInstead());
    expect(sheet.current).toMatchObject({ isUploadOpen: true, view: { isOpen: false } });
    act(() => sheet.current.closeUpload());
    expect(sheet.current.isUploadOpen).toBe(false);
    act(() => sheet.current.close());
    expect(addresses.revoke).not.toHaveBeenCalled();
  });
});
