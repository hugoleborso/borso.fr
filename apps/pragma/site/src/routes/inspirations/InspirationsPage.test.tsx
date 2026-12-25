// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import '../../i18n/i18n.setup';
import {
  createIsolatedQueryClient,
  deferred,
  type FetchStub,
  jsonResponse,
  stubFetch,
} from '../../lib/queries/queries.test-utils';
import { FailureNotice } from '../../components/organisms/FailureNotice';
import { outbox } from '../../lib/api.client';
import { forgetSessionMember, rememberSessionMember } from '../../lib/session-marker.adapter';
import { InspirationsPage } from './InspirationsPage';
import { BandProvider } from '../../lib/band/band-provider.test-utils';

const CALL_ME_MAYBE = {
  id: '11111111-1111-4111-8111-111111111111',
  youtubeVideoId: 'dQw4w9WgXcQ',
  title: 'Call Me Maybe',
  artist: 'Carly Rae Jepsen',
  deezerTrackId: '1234',
  deezerAlbumId: null,
  startSeconds: 52,
  endSeconds: 64,
  note: 'the trumpet',
  authorMemberId: null,
  authorName: null,
  createdAt: '2026-11-13T10:00:00.000Z',
  sketchCount: 1,
};

class SilentPlayer {
  getCurrentTime(): number {
    return 0;
  }
  destroy(): void {
    return undefined;
  }
}

function answerApi(request: Request): Response {
  const { pathname } = new URL(request.url);
  if (pathname === '/api/inspirations') return jsonResponse({ inspirations: [CALL_ME_MAYBE] });
  if (pathname === `/api/inspirations/${CALL_ME_MAYBE.id}` && request.method === 'DELETE') {
    return jsonResponse(
      {
        error: 'inspiration-in-use',
        sketches: [{ compositionId: 'composition-1', title: 'New 7' }],
      },
      409,
    );
  }
  if (pathname === '/api/me') return jsonResponse({ memberId: 'member-1', firstName: 'Ada' });
  return new Response(null, { status: 404 });
}

function renderInspirationsPage(): void {
  render(
    <BandProvider client={createIsolatedQueryClient()}>
      <FailureNotice />
      <MemoryRouter initialEntries={['/inspirations']}>
        <InspirationsPage />
      </MemoryRouter>
    </BandProvider>,
  );
}

// @FollowsBlueprint test-component-render
describe('the inspirations page', () => {
  let stub: FetchStub | null = null;

  beforeEach(() => {
    vi.stubGlobal('YT', { Player: SilentPlayer });
    stub = stubFetch((request) => Promise.resolve(answerApi(request)));
  });

  afterEach(() => {
    cleanup();
    stub?.restore();
    vi.unstubAllGlobals();
  });

  it('shows each passage with its range, its note, a former member and its sketch count', async () => {
    renderInspirationsPage();
    const card = (await screen.findByRole('heading', { name: 'Call Me Maybe' })).closest('article');
    expect(card).not.toBeNull();
    const text = card?.textContent ?? '';
    expect(text).toContain('Carly Rae Jepsen · 0:52\u00A0→\u00A01:04');
    expect(text).toContain('the trumpet');
    expect(text).toContain('former member · in 1 sketch');
  });

  it('opens the form from the one primary action', async () => {
    renderInspirationsPage();
    await screen.findByRole('heading', { name: 'Call Me Maybe' });
    fireEvent.click(screen.getByRole('button', { name: 'New inspiration' }));
    const sheet = screen.getByRole('dialog', { name: 'New inspiration' });
    expect(within(sheet).getByLabelText('YouTube link')).toBeTruthy();
  });

  it('opens the same form filled in from Edit', async () => {
    renderInspirationsPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Edit Call Me Maybe' }));
    const sheet = screen.getByRole('dialog', { name: 'Edit the inspiration' });
    const link = within(sheet).getByLabelText('YouTube link');
    expect(link instanceof HTMLInputElement ? link.value : '').toBe(
      'https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=52',
    );
  });

  it('opens Edit on the passage, with the song one tap away', async () => {
    renderInspirationsPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Edit Call Me Maybe' }));
    const sheet = screen.getByRole('dialog', { name: 'Edit the inspiration' });
    expect(within(sheet).getByRole('textbox', { name: 'Note' })).toBeTruthy();
    expect(within(sheet).queryByRole('textbox', { name: 'Title' })).toBeNull();
    fireEvent.click(within(sheet).getByRole('tab', { name: 'Song' }));
    expect(within(sheet).getByRole('textbox', { name: 'Title' })).toHaveProperty(
      'value',
      CALL_ME_MAYBE.title,
    );
  });

  it('names the sketch that refuses the deletion and keeps the card', async () => {
    rememberSessionMember('member-1');
    onTestFinished(async () => {
      await Promise.all(outbox.read().refused.map(({ key }) => outbox.dismissRefusal(key)));
      forgetSessionMember();
    });
    renderInspirationsPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Delete Call Me Maybe' }));
    fireEvent.click(
      within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Delete' }),
    );
    await waitFor(() =>
      expect(screen.getByRole('alert').textContent).toContain(
        'Used by New 7. Remove its clips there first.',
      ),
    );
    expect(screen.getByRole('heading', { name: 'Call Me Maybe' })).toBeTruthy();
  });

  it('tells an edit refused because the inspiration is gone, though its sheet closed first', async () => {
    rememberSessionMember('member-1');
    onTestFinished(async () => {
      await Promise.all(outbox.read().refused.map(({ key }) => outbox.dismissRefusal(key)));
      forgetSessionMember();
    });
    const answer = deferred<Response>();
    stub?.restore();
    stub = stubFetch(async (request) =>
      request.method === 'GET' ? answerApi(request) : await answer.promise,
    );
    renderInspirationsPage();
    fireEvent.click(await screen.findByRole('button', { name: /^Edit/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    answer.resolve(jsonResponse({ error: 'inspiration-not-found' }, 404));
    expect((await screen.findByRole('alert')).textContent).toContain(
      'This inspiration cannot be found.',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Show' }));
    expect(document.querySelector('[data-failure-notice]')?.textContent).toContain('Call Me Maybe');
  });
});
