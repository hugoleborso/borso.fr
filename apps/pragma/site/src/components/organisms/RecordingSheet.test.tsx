// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '../../i18n/i18n.setup';
import { BandProvider } from '../../lib/band/band-provider.test-utils';
import { stubBand, whenBandStarted } from '../../lib/band/band-start.test-utils';
import { createIsolatedQueryClient } from '../../lib/queries/queries.test-utils';
import type { RecordingOutcome, RecordingStart } from '../../lib/recorder.core';
import { RecordingSheet } from './RecordingSheet';

const recorder = vi.hoisted(() => ({
  startRecording: vi.fn(),
  readBrowserRecorderEnvironment: vi.fn(() => ({})),
}));
const queue = vi.hoisted(() => ({ queueTake: vi.fn() }));

vi.mock('../../lib/recorder.adapter', () => recorder);
vi.mock('../../lib/take-queue.setup', () => queue);

const STARTED_AT = Date.parse('2026-10-23T18:00:00.000Z');
const RECORDED: RecordingOutcome = {
  kind: 'recorded',
  audio: new Blob(['abc'], { type: 'audio/webm' }),
  contentType: 'audio/webm;codecs=opus',
  startedAtEpochMilliseconds: STARTED_AT,
  durationMilliseconds: 137_400,
};

function startedWith(outcome: RecordingOutcome): RecordingStart {
  return {
    kind: 'started',
    recording: { startedAtEpochMilliseconds: STARTED_AT, stop: () => Promise.resolve(outcome) },
  };
}

async function renderSheet(): Promise<void> {
  render(
    <BandProvider client={createIsolatedQueryClient()}>
      <RecordingSheet songId="song-1" songTitle="Seven Nation Army" sessionId="session-1" />
    </BandProvider>,
  );
  await whenBandStarted();
}

// @FollowsBlueprint test-component-render
describe('RecordingSheet', () => {
  const server = { stub: stubBand({}) };

  beforeEach(() => {
    server.stub = stubBand({});
    Object.assign(URL, { createObjectURL: vi.fn(() => 'blob:take'), revokeObjectURL: vi.fn() });
  });

  afterEach(() => {
    cleanup();
    server.stub.restore();
    vi.clearAllMocks();
  });

  it('records, stops, queues the take for its song and session, and closes', async () => {
    const user = userEvent.setup();
    recorder.startRecording.mockResolvedValue(startedWith(RECORDED));
    queue.queueTake.mockResolvedValue('queued');
    await renderSheet();

    await user.click(screen.getByRole('button', { name: 'Record a take of Seven Nation Army' }));
    expect(await screen.findByText('screen kept awake')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Stop' }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog', undefined)).toBeNull();
    });
    expect(queue.queueTake).toHaveBeenCalledWith(
      {
        songId: 'song-1',
        sessionId: 'session-1',
        recordedAt: new Date(STARTED_AT),
        durationSeconds: 137,
        rawContentType: 'audio/webm;codecs=opus',
        source: 'live',
        isFromPracticeMode: false,
      },
      RECORDED.audio,
    );
  });

  it('says the microphone is refused and offers Upload instead', async () => {
    const user = userEvent.setup();
    recorder.startRecording.mockResolvedValue({ kind: 'denied' });
    await renderSheet();

    await user.click(screen.getByRole('button', { name: 'Record a take of Seven Nation Army' }));

    expect((await screen.findByRole('alert')).textContent).toContain('Microphone refused');
    await user.click(screen.getByRole('button', { name: 'Upload' }));
    expect(await screen.findByText('Upload a take of Seven Nation Army')).toBeTruthy();
  });

  it('keeps what was recorded when the phone locks, and says it was cut', async () => {
    const user = userEvent.setup();
    const interruptHandlers: ((outcome: RecordingOutcome) => void)[] = [];
    recorder.startRecording.mockImplementation(
      (_environment: unknown, onInterrupted: (outcome: RecordingOutcome) => void) => {
        interruptHandlers.push(onInterrupted);
        return Promise.resolve(startedWith(RECORDED));
      },
    );
    queue.queueTake.mockResolvedValue('queued');
    await renderSheet();

    await user.click(screen.getByRole('button', { name: 'Record a take of Seven Nation Army' }));
    await screen.findByText('screen kept awake');
    for (const interrupt of interruptHandlers) interrupt({ ...RECORDED, kind: 'interrupted' });

    expect((await screen.findByRole('alert')).textContent).toContain('Cut when the phone locked');
    expect(queue.queueTake).toHaveBeenCalledTimes(1);
  });

  it('says nothing was recorded when Stop comes before any audio, and offers no download', async () => {
    const user = userEvent.setup();
    recorder.startRecording.mockResolvedValue(startedWith({ ...RECORDED, audio: new Blob([]) }));
    queue.queueTake.mockResolvedValue('empty');
    await renderSheet();

    await user.click(screen.getByRole('button', { name: 'Record a take of Seven Nation Army' }));
    await user.click(await screen.findByRole('button', { name: 'Stop' }));

    expect((await screen.findByRole('alert')).textContent).toBe(
      'Nothing was recorded, so no take was saved.',
    );
    expect(screen.queryByRole('link', { name: 'Download' })).toBeNull();
  });

  it('offers the take as a download when the device is full', async () => {
    const user = userEvent.setup();
    recorder.startRecording.mockResolvedValue(startedWith(RECORDED));
    queue.queueTake.mockResolvedValue('quota-exceeded');
    await renderSheet();

    await user.click(screen.getByRole('button', { name: 'Record a take of Seven Nation Army' }));
    await user.click(await screen.findByRole('button', { name: 'Stop' }));

    const download = await screen.findByRole('link', { name: 'Download' });
    expect(download.getAttribute('href')).toBe('blob:take');
    expect(download.getAttribute('download')).toBe('Seven Nation Army.webm');
    expect(screen.getByRole('alert').textContent).toContain('Storage full');
  });
});
