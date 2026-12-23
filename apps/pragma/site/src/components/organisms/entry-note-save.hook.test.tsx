// @vitest-environment jsdom
import { QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import type { JSX, ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { failureNoticeOf } from '../../lib/failure-notice.store';
import {
  createIsolatedQueryClient,
  deferred,
  type FetchStub,
  flushTasks,
  jsonResponse,
  stubFetch,
} from '../../lib/queries/queries.test-utils';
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

  it('says itself that the note is not saved while it is on the screen', async () => {
    const { result, notice } = typeANote();
    answer.resolve(jsonResponse({ error: 'invalid' }, 422));
    await waitFor(() => expect(result.current.display).toBe('failed'));
    await flushTasks();
    expect(notice.readFailedChange()).toBeNull();
    expect(reportEntryNoteSaveFailed).toHaveBeenCalledExactlyOnceWith('setlist-1');
  });

  it('leaves it to the notice once its sheet is closed before the answer', async () => {
    const { unmount, notice } = typeANote();
    unmount();
    answer.resolve(jsonResponse({ error: 'invalid' }, 422));
    await waitFor(() => expect(notice.readFailedChange()).toBe('common.writeFailed'));
  });
});
