// @vitest-environment jsdom
import { FailureNotice } from './FailureNotice';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '../../i18n/i18n.setup';
import {
  createIsolatedQueryClient,
  deferred,
  jsonResponse,
  stubFetch,
  type FetchStub,
} from '../../lib/queries/queries.test-utils';
import { recordProductEvent } from '../../observability/product-event.adapter';
import { TransitionCommentModal } from './TransitionCommentModal';

vi.mock('../../observability/product-event.adapter', () => ({
  recordProductEvent: vi.fn(),
}));
import { tapSheetScrim } from '../molecules/sheet.test-utils';
import { bandListKey } from '../../lib/band/band-lists.core';
import { BandProvider } from '../../lib/band/band-provider.test-utils';

const SONG_A = 'superstition';
const DRAFT = 'Enchainer sans pause';

function renderModal(songBId: string, queryClient = createIsolatedQueryClient()) {
  const onClose = vi.fn();
  const view = render(
    <BandProvider isSendingChanges client={queryClient}>
      <FailureNotice />
      <TransitionCommentModal
        songAId={SONG_A}
        songBId={songBId}
        songATitle="Superstition"
        songBTitle="Valerie"
        onClose={onClose}
      />
    </BandProvider>,
  );
  return { ...view, onClose, queryClient };
}

// @FollowsBlueprint test-component-render
describe('a transition comment draft', () => {
  let stub: FetchStub | null = null;
  const savedComments: string[] = [];
  const held: { comments: readonly unknown[] } = { comments: [] };

  beforeEach(() => {
    savedComments.length = 0;
    held.comments = [];
    stub = stubFetch(async (request) => {
      if (request.method === 'PUT') {
        const body: unknown = await request.json();
        const comment =
          typeof body === 'object' && body !== null && 'comment' in body
            ? String(body.comment)
            : '';
        savedComments.push(comment);
        const note = { songAId: SONG_A, songBId: 'respect', comment, updatedAt: '2026-10-27' };
        held.comments = [note];
        return jsonResponse(note);
      }
      return jsonResponse(held);
    });
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    stub?.restore();
  });

  it('is kept after a click on the backdrop and shown on reopening', async () => {
    const first = renderModal('valerie');
    fireEvent.change(await screen.findByRole('textbox'), { target: { value: DRAFT } });
    tapSheetScrim();
    expect(first.onClose).toHaveBeenCalled();
    first.unmount();
    renderModal('valerie', first.queryClient);
    expect(await screen.findByDisplayValue(DRAFT)).toBeTruthy();
  });

  it('is gone once saved: reopening shows the saved comment, then only what the server holds', async () => {
    const first = renderModal('respect');
    fireEvent.change(await screen.findByRole('textbox'), { target: { value: DRAFT } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => {
      expect(first.onClose).toHaveBeenCalled();
    });
    expect(savedComments).toEqual([DRAFT]);
    expect(recordProductEvent).toHaveBeenCalledExactlyOnceWith('transition_comment_saved');
    first.unmount();
    const second = renderModal('respect', first.queryClient);
    expect(await screen.findByDisplayValue(DRAFT)).toBeTruthy();
    second.unmount();
    held.comments = [];
    renderModal('respect', first.queryClient);
    expect(await screen.findByRole('textbox')).toHaveProperty('value', '');
  });

  it('stays open over what is typed during the save, and gives it back at the next opening', async () => {
    const answer = deferred<Response>();
    stub?.restore();
    stub = stubFetch(async (request) =>
      request.method === 'PUT' ? await answer.promise : jsonResponse({ comments: [] }),
    );
    const first = renderModal('typed-during');
    const field = await screen.findByRole('textbox');
    fireEvent.change(field, { target: { value: DRAFT } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(stub?.calls.some(({ method }) => method === 'PUT')).toBe(true));
    fireEvent.input(field, { target: { value: `${DRAFT}, ou presque` } });
    answer.resolve(jsonResponse({ comment: { songAId: SONG_A, songBId: 'x', comment: DRAFT } }));
    await waitFor(() => expect(recordProductEvent).toHaveBeenCalled());
    expect(first.onClose).not.toHaveBeenCalled();
    first.unmount();
    renderModal('typed-during', first.queryClient);
    expect(await screen.findByDisplayValue(`${DRAFT}, ou presque`)).toBeTruthy();
  });

  it('says a refused save in a sentence, and stays open', async () => {
    stub?.restore();
    stub = stubFetch((request) =>
      Promise.resolve(
        request.method === 'PUT'
          ? jsonResponse({ error: 'refused' }, 400)
          : jsonResponse({ comments: [] }),
      ),
    );
    const { onClose } = renderModal('refused');
    fireEvent.change(await screen.findByRole('textbox'), { target: { value: DRAFT } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect((await screen.findByRole('alert')).textContent).toBe(
      'The server refused a change. Setlists',
    );
    expect(onClose).not.toHaveBeenCalled();
  });

  it('names, at a second press after a refusal, the note the phone holds by then', async () => {
    stub?.restore();
    const written: unknown[] = [];
    const lists: { comments: readonly object[] } = {
      comments: [{ songAId: SONG_A, songBId: 'pressed-twice', comment: 'Slow', updatedAt: '2026' }],
    };
    stub = stubFetch(async (request) => {
      if (request.method !== 'PUT') return jsonResponse(lists);
      written.push(await request.json());
      lists.comments = lists.comments.map((note) => ({ ...note, comment: 'Drums alone' }));
      return jsonResponse({ error: 'change-conflict' }, 409);
    });
    const { queryClient } = renderModal('pressed-twice');
    fireEvent.change(await screen.findByDisplayValue('Slow'), { target: { value: DRAFT } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(JSON.stringify(queryClient.getQueryData(bandListKey('transitionNotes')))).toContain(
        'Drums alone',
      ),
    );
    expect(screen.getByDisplayValue(DRAFT)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(written).toHaveLength(2));
    expect(written).toEqual([
      { comment: DRAFT, seen: { comment: 'Slow' } },
      { comment: DRAFT, seen: { comment: 'Drums alone' } },
    ]);
  });

  it('offers no empty field and no Save while the comment could not be read', async () => {
    stub?.restore();
    stub = stubFetch(() => Promise.resolve(jsonResponse({ error: 'refused' }, 400)));
    renderModal('unread');
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(screen.getByRole('button', { name: 'Save' })).toHaveProperty('disabled', true);
  });
});
