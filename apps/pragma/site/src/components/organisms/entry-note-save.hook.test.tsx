// @vitest-environment jsdom
import { act, cleanup, render, waitFor } from '@testing-library/react';
import type { JSX } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../lib/api.client';
import { BandProvider } from '../../lib/band/band-provider.test-utils';
import { listWrites, stubBand, whenBandIsRead } from '../../lib/band/band-start.test-utils';
import { failureNoticeOf, readToldRefusals } from '../../lib/failure-notice.store';
import {
  createIsolatedQueryClient,
  createMutateSlot,
  deferred,
  jsonResponse,
} from '../../lib/queries/queries.test-utils';
import { reportEntryNoteSaveFailed } from '../../observability/error-reporting.adapter';
import { type EntryNoteSave, useEntryNoteSave } from './entry-note-save.hook';

vi.mock('../../observability/error-reporting.adapter', () => ({
  reportEntryNoteSaveFailed: vi.fn(),
  reportStreaksReadFailed: vi.fn(),
}));

const ENTRY = { id: 'entry-1', setlistId: 'setlist-1', songId: 'song-1', position: 0, notes: '' };
const NOTE = { setlistId: 'setlist-1', entryId: 'entry-1', savedText: '' };

async function openNote() {
  const queryClient = createIsolatedQueryClient();
  failureNoticeOf(queryClient);
  const slot = createMutateSlot<EntryNoteSave>();
  const Note = (): null => {
    slot.sink(useEntryNoteSave(NOTE));
    return null;
  };
  const drawAround = (note: JSX.Element | null): JSX.Element => (
    <BandProvider isSendingChanges client={queryClient}>
      {note}
    </BandProvider>
  );
  const view = render(drawAround(<Note />));
  await whenBandIsRead(queryClient);
  return { read: slot.read, close: () => view.rerender(drawAround(null)) };
}

function type({ read }: Awaited<ReturnType<typeof openNote>>, text: string): void {
  act(() => read().type(text));
  act(() => read().flush());
}

// @FollowsBlueprint test-query-hook
describe('useEntryNoteSave', () => {
  const server = { answer: deferred<Response>(), stub: stubBand({}) };

  beforeEach(() => {
    server.stub.restore();
    server.answer = deferred<Response>();
    const { answer } = server;
    server.stub = stubBand({ '/api/setlists/entries': { entries: [ENTRY] } }, async () =>
      (await answer.promise).clone(),
    );
  });

  afterEach(() => {
    cleanup();
    server.stub.restore();
    vi.clearAllMocks();
  });

  it('sends the note to its entry, and says it is saved only once one was typed', async () => {
    const note = await openNote();
    expect(note.read().display).not.toBe('saved');
    type(note, 'Slow');
    await waitFor(() =>
      expect(listWrites(server.stub)).toEqual(['PUT /api/setlists/setlist-1/entries/entry-1']),
    );
    const sent = server.stub.calls.find(({ method }) => method === 'PUT');
    expect(await sent?.clone().json()).toEqual({ notes: 'Slow', seen: { notes: '' } });
    server.answer.resolve(jsonResponse({ entry: { id: 'entry-1' } }));
    await waitFor(() => expect(note.read().display).toBe('saved'));
  });

  it('names the note its author typed over, then the one the phone holds when asked again', async () => {
    server.stub.restore();
    server.stub = stubBand(
      { '/api/setlists/entries': { entries: [{ ...ENTRY, notes: 'Fast' }] } },
      async () => jsonResponse({ error: 'change-conflict' }, 409),
    );
    const note = await openNote();
    type(note, 'Slow');
    await waitFor(() => expect(note.read().display).toBe('failed'));
    act(() => note.read().retry());
    await waitFor(() => expect(listWrites(server.stub)).toHaveLength(2));
    const [first, second] = server.stub.calls.filter(({ method }) => method === 'PUT');
    expect(await first?.clone().json()).toEqual({ notes: 'Slow', seen: { notes: '' } });
    expect(await second?.clone().json()).toEqual({ notes: 'Slow', seen: { notes: 'Fast' } });
  });

  it('says that the note is not saved, with the error its line claims', async () => {
    const note = await openNote();
    type(note, 'Slow');
    server.answer.resolve(jsonResponse({ error: 'invalid' }, 422));
    await waitFor(() => expect(note.read().display).toBe('failed'));
    await waitFor(() => expect(note.read().error).toBeInstanceOf(ApiError));
    expect(reportEntryNoteSaveFailed).toHaveBeenCalledExactlyOnceWith('setlist-1');
  });

  it('says the note is kept on the phone while the server is late, then what it answered', async () => {
    const note = await openNote();
    vi.useFakeTimers();
    try {
      type(note, 'Slow');
      await act(() => vi.advanceTimersByTimeAsync(3_000));
      expect(note.read().display).toBe('kept');
      server.answer.resolve(jsonResponse({ error: 'invalid' }, 400));
      await act(() => vi.advanceTimersByTimeAsync(100));
      expect(note.read().display).toBe('failed');
    } finally {
      vi.useRealTimers();
    }
  });

  it('leaves it to the notice once its sheet is closed before the answer', async () => {
    const note = await openNote();
    type(note, 'Slow');
    note.close();
    server.answer.resolve(jsonResponse({ error: 'invalid' }, 422));
    await waitFor(() => expect(readToldRefusals()).toMatchObject([{ typedTexts: ['Slow'] }]));
  });
});
