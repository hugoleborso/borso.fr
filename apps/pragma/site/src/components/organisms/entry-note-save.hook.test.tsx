// @vitest-environment jsdom
import { QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import type { JSX, ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../lib/api.client';
import { failureNoticeOf } from '../../lib/failure-notice.store';
import {
  createIsolatedQueryClient,
  deferred,
  type FetchStub,
  jsonResponse,
  stubFetch,
} from '../../lib/queries/queries.test-utils';
import { forgetSessionMember, rememberSessionMember } from '../../lib/session-marker.adapter';
import { reportEntryNoteSaveFailed } from '../../observability/error-reporting.adapter';
import { useEntryNoteSave } from './entry-note-save.hook';

vi.mock('../../observability/error-reporting.adapter', () => ({
  reportEntryNoteSaveFailed: vi.fn(),
}));

const NOTE = { setlistId: 'setlist-1', entryId: 'entry-1', savedText: '' };

function typeANote() {
  const queryClient = createIsolatedQueryClient();
  const notice = failureNoticeOf(queryClient);
  const Around = ({ children }: { readonly children: ReactNode }): JSX.Element => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  const view = renderHook(() => useEntryNoteSave(NOTE), { wrapper: Around });
  const shownAtFirst = view.result.current.display;
  act(() => view.result.current.type('Slow'));
  act(() => view.result.current.flush());
  return { ...view, notice, shownAtFirst };
}

// @FollowsBlueprint test-query-hook
describe('useEntryNoteSave', () => {
  let stub: FetchStub | null = null;
  let answer = deferred<Response>();

  beforeEach(() => {
    answer = deferred<Response>();
    stub = stubFetch(() => answer.promise);
  });

  afterEach(() => {
    cleanup();
    stub?.restore();
    vi.clearAllMocks();
  });

  it('sends the note to its entry, and says it is saved only once one was typed', async () => {
    const { result, shownAtFirst } = typeANote();
    await waitFor(() => expect(stub?.calls).toHaveLength(1));
    expect(stub?.calls[0]?.url).toContain('/setlists/setlist-1/entries/entry-1');
    expect(await stub?.calls[0]?.clone().json()).toEqual({ notes: 'Slow' });
    answer.resolve(jsonResponse({ entry: { id: 'entry-1' } }));
    await waitFor(() => expect(result.current.display).toBe('saved'));
    expect(shownAtFirst).not.toBe('saved');
  });

  it('says that the note is not saved, with the error its line claims', async () => {
    const { result } = typeANote();
    answer.resolve(jsonResponse({ error: 'invalid' }, 422));
    await waitFor(() => expect(result.current.display).toBe('failed'));
    await waitFor(() => expect(result.current.error).toBeInstanceOf(ApiError));
    expect(reportEntryNoteSaveFailed).toHaveBeenCalledExactlyOnceWith('setlist-1');
  });

  it('says the note is kept on the phone while the server is late, then what it answered', async () => {
    vi.useFakeTimers();
    rememberSessionMember('member-1');
    try {
      const { result } = typeANote();
      await act(() => vi.advanceTimersByTimeAsync(3_000));
      expect(result.current.display).toBe('kept');
      answer.resolve(jsonResponse({ error: 'invalid' }, 400));
      await act(() => vi.advanceTimersByTimeAsync(100));
      expect(result.current.display).toBe('failed');
    } finally {
      forgetSessionMember();
      vi.useRealTimers();
    }
  });

  it('leaves it to the notice once its sheet is closed before the answer', async () => {
    const { unmount, notice } = typeANote();
    unmount();
    answer.resolve(jsonResponse({ error: 'invalid' }, 422));
    await waitFor(() => expect(notice.readFailedChange()).toBe('common.writeFailed'));
  });
});
