// @vitest-environment jsdom
import { QueryClientProvider } from '@tanstack/react-query';
import type { ReactElement, ReactNode } from 'react';
import { createIsolatedQueryClient } from '../../lib/queries/queries.test-utils';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import '../../i18n/i18n.setup';
import { indexRows } from '../../lib/found-row.utils';
import { BLANK_BAR_FORM } from '../../routes/bars/bar-form.core';
import { BarForm } from './BarForm';
import { CreateSessionDialog } from './CreateSessionDialog';
import { PracticeSongsSheet } from './PracticeSongsSheet';
import { RegistrationFollowUpSheet } from './RegistrationFollowUpSheet';

const lists = vi.hoisted(() => ({
  concertMembers: vi.fn(),
  sessions: vi.fn(),
  setlists: vi.fn(),
  songs: vi.fn(),
}));
const writes = vi.hoisted(() => ({
  amend: vi.fn(),
  createSession: vi.fn<(session: object) => Promise<void>>(() => Promise.resolve()),
  savePracticeSongs: vi.fn<(saved: object) => Promise<void>>(() => Promise.resolve()),
}));

vi.mock('../../lib/queries/audience.queries', () => ({
  useSuggestionSearch: () => ({ data: undefined, error: null, isFetching: false }),
}));
vi.mock('../../lib/queries/concert-registrations.queries', async () => {
  const { selectSendsOf } = await import('@borso/shared/query-cache/row-mutation');
  return {
    useAmendRegistration: () => ({
      mutate: writes.amend,
      sends: selectSendsOf(['no-send']),
      error: null,
    }),
    useConcertMemberNames: lists.concertMembers,
  };
});
vi.mock('../../lib/queries/sessions.queries', () => ({
  useCreateSession: () => ({ mutateAsync: writes.createSession }),
  useSessionsList: lists.sessions,
}));
vi.mock('../../lib/queries/setlists.queries', () => ({ useSetlistsList: lists.setlists }));
vi.mock('../../lib/queries/songs.queries', () => ({ useSongsList: lists.songs }));
vi.mock('../../lib/queries/practice-songs.queries', async () => {
  const { selectSendsOf } = await import('@borso/shared/query-cache/row-mutation');
  return {
    useSavePracticeSongs: () => ({
      mutateAsync: writes.savePracticeSongs,
      sends: selectSendsOf(['no-send']),
    }),
  };
});

const ADA = { id: 'member-1', firstName: 'Ada', color: '#c0392b' };
const BASSIST = { id: 'member-2', firstName: 'Bo', color: '#2d5fa0' };
const CONCERT = {
  id: '44444444-1111-4111-8111-000000000001',
  kind: 'concert',
  date: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
  venue: 'Le Zinc',
  capacity: null,
  friendsCountPerMember: {},
  preparedConcertId: null,
};

function read(data: object) {
  return { status: 'success', fetchStatus: 'idle', data, error: null };
}

function renderForm(form: ReactElement) {
  const client = createIsolatedQueryClient();
  return render(form, {
    wrapper: ({ children }: { readonly children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  });
}

// @FollowsBlueprint test-component-render
describe('a form left open while the record it names is deleted', () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it.each([
    ['without an owner once that member left', [BASSIST], null],
    ['with an owner still in the band', [ADA, BASSIST], ADA.id],
    ['with its owner while the members are unread', undefined, ADA.id],
  ])('saves a bar %s', async (_case, owners, ownerMemberId) => {
    const onSubmit = vi.fn();
    renderForm(
      <BarForm
        initial={{ ...BLANK_BAR_FORM, id: 'bar-1', name: 'Le Zinc', ownerMemberId: ADA.id }}
        owners={owners}
        copyMessageLabel="Copy"
        onCopyMessage={null}
        onSubmit={onSubmit}
        onCancel={() => undefined}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledOnce());
    expect(onSubmit).toHaveBeenCalledWith('bar-1', expect.objectContaining({ ownerMemberId }));
  });

  it.each([
    ['for no concert once the picked one is deleted', [], null],
    ['for the picked concert while it is there', [CONCERT], CONCERT.id],
    ['for the picked concert while the list is unread again', undefined, CONCERT.id],
  ])('creates a practice %s', async (_case, laterConcerts, preparedConcertId) => {
    const drawDialog = (existingConcerts: readonly (typeof CONCERT)[] | undefined) => (
      <CreateSessionDialog
        kind="practice"
        existingConcerts={existingConcerts}
        onClose={() => undefined}
        onCreated={() => undefined}
      />
    );
    const { rerender } = renderForm(drawDialog([CONCERT]));
    fireEvent.change(screen.getByLabelText('Prepared concert'), { target: { value: CONCERT.id } });
    rerender(drawDialog(laterConcerts));
    fireEvent.click(screen.getByRole('button', { name: 'Create' }));
    await waitFor(() => expect(writes.createSession).toHaveBeenCalledOnce());
    expect(writes.createSession).toHaveBeenCalledWith(
      expect.objectContaining({ preparedConcertId }),
    );
  });

  it('has a visitor name no member who left, and send nothing in their place', async () => {
    const sheet = (
      <RegistrationFollowUpSheet
        registration={{ registrationId: 'registration-1', editToken: 'token-1' }}
        firstName="Max"
        onDone={() => undefined}
      />
    );
    lists.concertMembers.mockReturnValue(read({ members: [ADA, BASSIST] }));
    const { rerender } = renderForm(sheet);
    const send = screen.getByRole('button', { name: 'Send' });
    fireEvent.click(screen.getByRole('button', { name: 'Ada' }));

    lists.concertMembers.mockReturnValue(read({ members: [BASSIST] }));
    rerender(
      <RegistrationFollowUpSheet
        registration={{ registrationId: 'registration-1', editToken: 'token-1' }}
        firstName="Max"
        onDone={() => undefined}
      />,
    );
    fireEvent.click(send);
    await waitFor(() =>
      expect(send).toHaveProperty('validationMessage', 'Pick someone or a song.'),
    );
    expect(writes.amend).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Bo' }));
    fireEvent.click(send);
    await waitFor(() => expect(writes.amend).toHaveBeenCalledOnce());
    expect(writes.amend).toHaveBeenCalledWith(
      expect.objectContaining({ comingForMemberId: BASSIST.id }),
      expect.anything(),
    );
  });

  it('counts only the sources still there, and saves only the songs still there', async () => {
    const songs = ['Naima', 'Dreams'].map((title) => ({
      id: title,
      title,
      artist: 'Band',
      status: 'rehearsed' as const,
      deezerAlbumId: null,
      sourceTracks: [],
      charts: [],
    }));
    const drawSheet = (listed: typeof songs) => {
      lists.songs.mockReturnValue(read({ songs: listed }));
      return (
        <PracticeSongsSheet
          practice={{ id: 'practice-1', preparedConcertId: CONCERT.id }}
          setlistName="Practice"
          practiceSetlists={[]}
          practiceSongs={{
            entriesBySetlistId: {},
            outcome: 'read',
            songsById: indexRows(listed),
            songIds: [],
            songs: [],
          }}
          onClose={() => undefined}
        />
      );
    };
    const gala = {
      id: 'gala',
      name: 'Gala',
      status: 'locked',
      songCount: 2,
      songIds: ['Naima', 'Dreams'],
      sessionIds: [],
    };
    const wedding = { ...gala, id: 'wedding', name: 'Wedding' };
    lists.sessions.mockReturnValue(read({ sessions: [CONCERT] }));
    lists.setlists.mockReturnValue(read({ setlists: [gala, wedding] }));
    const { rerender } = renderForm(drawSheet(songs));
    fireEvent.click(screen.getByRole('tab', { name: 'Setlists' }));
    fireEvent.click(screen.getByRole('checkbox', { name: /^Gala/ }));
    fireEvent.click(screen.getByRole('checkbox', { name: /^Wedding/ }));
    expect(screen.getByRole('tab', { name: 'Concerts (1)' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    fireEvent.click(screen.getByRole('checkbox', { name: /^Naima/ }));
    fireEvent.click(screen.getByRole('checkbox', { name: /^Dreams/ }));

    lists.sessions.mockReturnValue(read({ sessions: [] }));
    lists.setlists.mockReturnValue(read({ setlists: [gala] }));
    rerender(drawSheet(songs.slice(1)));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(writes.savePracticeSongs).toHaveBeenCalledOnce());
    expect(writes.savePracticeSongs).toHaveBeenCalledWith(
      expect.objectContaining({ plan: expect.objectContaining({ addSongIds: ['Dreams'] }) }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(screen.getByRole('tab', { name: 'Concerts' })).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'Setlists (1)' })).toBeTruthy();
  });
});
