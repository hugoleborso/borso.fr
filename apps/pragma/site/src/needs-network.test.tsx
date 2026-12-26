// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { JSX } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AddSongForm } from './components/organisms/AddSongForm';
import { BarPlaceSearch } from './components/organisms/BarPlaceSearch';
import { CalendarFeedForm } from './components/organisms/CalendarFeedForm';
import { ConcertFriendsCard } from './components/organisms/ConcertFriendsCard';
import { ConcertPublicPagePanel } from './components/organisms/ConcertPublicPagePanel';
import { ConcertRegistrationsCard } from './components/organisms/ConcertRegistrationsCard';
import { FailureNotice } from './components/organisms/FailureNotice';
import { FileDrop } from './components/organisms/FileDrop';
import { FreeSlotsPanel } from './components/organisms/FreeSlotsPanel';
import { EMPTY_INSPIRATION_FORM } from './components/organisms/inspiration-form.core';
import { InspirationForm } from './components/organisms/InspirationForm';
import { PasskeysCard } from './components/organisms/PasskeysCard';
import { PasswordChangeAction } from './components/organisms/PasswordChangeAction';
import { SetlistSongPicker } from './components/organisms/SetlistSongPicker';
import { SongChartCard } from './components/organisms/SongChartCard';
import { SongSearch } from './components/organisms/SongSearch';
import { SongSourceTracksField } from './components/organisms/SongSourceTracksField';
import { NO_SOURCE_TRACKS } from './components/organisms/source-tracks-field.core';
import { TakeList } from './components/organisms/TakeList';
import { TakeSheet } from './components/organisms/TakeSheet';
import { TakeUploadAction } from './components/organisms/TakeUploadAction';
import { TakeUploadForm } from './components/organisms/TakeUploadForm';
import { VotingRoundPanel } from './components/organisms/VotingRoundPanel';
import { i18next } from './i18n/i18n.setup';
import { BandProvider } from './lib/band/band-provider.test-utils';
import { stubBand, whenBandIsRead } from './lib/band/band-start.test-utils';
import {
  createIsolatedQueryClient,
  type FetchStub,
  jsonResponse,
  stubFetch,
} from './lib/queries/queries.test-utils';
import { EMPTY_BAND_ANSWERS } from './lib/band/fake-band-server.test-utils';
import type { ListedTake } from './lib/queries/takes.queries';

vi.mock('./lib/passkey.adapter', () => ({
  isPasskeySupported: () => true,
  startPasskeyEnrolment: vi.fn(),
}));

const NEEDS_NETWORK = i18next.t('common.needsNetwork');
const DAY_MS = 86_400_000;
const PAST_CONCERT = 'aaaaaaaa-1111-4111-8111-111111111111';
const NEXT_CONCERT = 'bbbbbbbb-2222-4222-8222-222222222222';
const LEA = {
  id: 'cccccccc-3333-4333-8333-333333333333',
  firstName: 'Léa',
  email: 'lea@example.com',
  registeredAt: '2026-11-20T18:00:00.000Z',
  drawnAt: null,
  comingFor: null,
  wishedSong: null,
};
const TAKE: ListedTake = {
  id: 'take-1',
  songId: 'song-1',
  sessionId: null,
  memberId: 'member-1',
  authorName: 'Hugo',
  objectKey: 'take/song-1/take-1.webm',
  contentType: 'audio/webm',
  durationSeconds: 200,
  recordedAt: '2026-10-24T18:00:00.000Z',
  createdAt: '2026-10-24T18:00:00.000Z',
  commentCount: 1,
};
const COMMENT = {
  id: 'comment-1',
  takeId: TAKE.id,
  memberId: 'member-1',
  authorName: 'Léa',
  body: 'late',
  atSeconds: 12,
  createdAt: '2026-10-24T18:05:00.000Z',
};
const SLOT = { start: '2026-11-03T18:00:00.000Z', end: '2026-11-03T20:00:00.000Z' };
const POOLED_SONG = {
  songId: 'song-1',
  title: 'Slow Burn',
  artist: 'The Embers',
  status: 'concert_ready',
  voteCount: 7,
  isSuggestion: false,
};

function concertIn(id: string, days: number) {
  const date = new Date(Date.now() + days * DAY_MS).toISOString();
  return { id, kind: 'concert', date, venue: 'La Java' };
}

const ANSWERS = {
  '/api/sessions': { sessions: [concertIn(PAST_CONCERT, -7), concertIn(NEXT_CONCERT, 1)] },
  [`/api/concert-registrations/concerts/${PAST_CONCERT}/registrations`]: { registrations: [LEA] },
  [`/api/concert-registrations/concerts/${NEXT_CONCERT}/registrations`]: { registrations: [LEA] },
  '/api/takes/comments': { comments: [COMMENT] },
  '/api/free-slots': { slots: [SLOT], excludedMembers: [] },
  '/api/me/passkeys': { passkeys: [{ id: 'passkey-1', label: 'iPhone', createdAt: '' }] },
  [`/api/audience/concerts/${PAST_CONCERT}/state`]: {
    state: { round: null, pool: [POOLED_SONG], ownVotes: [], ballotCount: 0, capacity: null },
  },
  [`/api/audience/concerts/${PAST_CONCERT}/rounds`]: {
    rounds: [
      {
        id: 'round-1',
        openedAt: '2026-08-26T21:04:00.000Z',
        isSettled: true,
        winningSongId: POOLED_SONG.songId,
        winningSongTitle: POOLED_SONG.title,
      },
    ],
  },
};

function setNetwork(isOnline: boolean): void {
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(isOnline);
  act(() => {
    globalThis.dispatchEvent(new Event(isOnline ? 'online' : 'offline'));
  });
}

function ignorePress(): void {
  return undefined;
}

async function answerSaved(): Promise<'saved'> {
  return await Promise.resolve('saved');
}

interface GreyedCase {
  readonly what: string;
  readonly element: JSX.Element;
  readonly findControls: () => readonly HTMLElement[];
}

const FRIENDS_CARD = {
  session: { id: PAST_CONCERT, capacity: null, friendsCountPerMember: {} },
  members: [],
};

const DISABLED_CASES: readonly GreyedCase[] = [
  {
    what: 'the search of a song on Deezer',
    element: <SongSearch onPick={ignorePress} />,
    findControls: () => screen.getAllByRole('searchbox'),
  },
  {
    what: 'the search of a source track on Deezer',
    element: <SongSourceTracksField value={NO_SOURCE_TRACKS} onChange={ignorePress} />,
    findControls: () =>
      screen.getAllByRole('button', { name: new RegExp(`${i18next.t('common.add')}$`) }),
  },
  {
    what: 'the search for a bar',
    element: <BarPlaceSearch onPick={ignorePress} />,
    findControls: () => screen.getAllByRole('searchbox'),
  },
  {
    what: 'the opening of a round',
    element: <VotingRoundPanel sessionId={PAST_CONCERT} pinnedArea={null} />,
    findControls: () =>
      screen.getAllByRole('button', { name: new RegExp(i18next.t('audience.openRound')) }),
  },
  {
    what: 'the file of a take, from the song',
    element: <TakeUploadAction songId="song-1" songTitle="Creep" />,
    findControls: () => screen.getAllByRole('button'),
  },
  {
    what: 'the file of a take, in its form',
    element: (
      <TakeUploadForm
        songId="song-1"
        songTitle="Creep"
        presetSessionId={null}
        onClose={ignorePress}
      />
    ),
    findControls: () => [screen.getByLabelText('Audio file')],
  },
  {
    what: 'the photo and the PDF of a chart',
    element: (
      <SongChartCard
        card={{
          cardId: 'card-1',
          kind: 'chordpro',
          chordproText: '',
          pdfS3Key: '',
          imageS3Key: '',
          instrumentIds: [],
          label: '',
        }}
        index={0}
        cardCount={1}
        instruments={[]}
        onChange={ignorePress}
        onChordproChange={ignorePress}
        onMove={ignorePress}
        onRemove={ignorePress}
      />
    ),
    findControls: () => [
      screen.getByRole('button', { name: i18next.t('catalog.chordsPhoto') }),
      screen.getByRole('button', { name: i18next.t('catalog.chordsPdf') }),
    ],
  },
  {
    what: 'the file of a chart, to replace it',
    element: <FileDrop onUploaded={ignorePress} />,
    findControls: () => [
      screen.getByRole('button', { name: new RegExp(i18next.t('catalog.uploadPrompt')) }),
    ],
  },
  {
    what: 'the poster of a concert',
    element: <ConcertPublicPagePanel sessionId={PAST_CONCERT} />,
    findControls: () => [
      screen.getByRole('button', { name: new RegExp(i18next.t('sessions.posterAdd')) }),
    ],
  },
  {
    what: 'the password',
    element: <PasswordChangeAction />,
    findControls: () => screen.getAllByRole('button'),
  },
  {
    what: 'the passkeys',
    element: <PasskeysCard />,
    findControls: () => screen.getAllByRole('button'),
  },
  {
    what: 'the first calendar feed',
    element: (
      <CalendarFeedForm
        feeds={[]}
        message={null}
        refusal={null}
        isRemoving={false}
        onSave={answerSaved}
        onRemove={ignorePress}
      />
    ),
    findControls: () => screen.getAllByRole('button'),
  },
  {
    what: 'the calendar feeds already there',
    element: (
      <CalendarFeedForm
        feeds={[{ id: 'feed-1', name: 'Work' }]}
        message={null}
        refusal={null}
        isRemoving={false}
        onSave={answerSaved}
        onRemove={ignorePress}
      />
    ),
    findControls: () => screen.getAllByRole('button'),
  },
];

async function open(element: JSX.Element): Promise<void> {
  const client = createIsolatedQueryClient();
  render(
    <BandProvider client={client}>
      <MemoryRouter>
        <FailureNotice />
        {element}
      </MemoryRouter>
    </BandProvider>,
  );
  await whenBandIsRead(client);
}

function countOfflineIcons(): number {
  return screen.queryAllByRole('img', { name: NEEDS_NETWORK }).length;
}

function readPlayer(): HTMLAudioElement {
  const player = document.querySelector('audio');
  if (player === null) throw new Error('no player is shown');
  return player;
}

async function openTake(): Promise<HTMLAudioElement> {
  await open(<TakeSheet take={TAKE} songTitle="Creep" onClose={ignorePress} />);
  return await waitFor(readPlayer);
}

// @FollowsBlueprint test-component-render
describe('a control that needs the network', () => {
  let stub: FetchStub | null = null;

  beforeEach(() => {
    stub = stubBand(ANSWERS);
  });

  afterEach(() => {
    setNetwork(true);
    cleanup();
    vi.restoreAllMocks();
    stub?.restore();
  });

  it.each(DISABLED_CASES)(
    'is greyed with an icon, then back by itself: $what',
    async ({ element, findControls }) => {
      await open(element);
      setNetwork(false);
      for (const control of findControls()) expect(control).toHaveProperty('disabled', true);
      expect(countOfflineIcons()).toBeGreaterThan(0);
      expect(screen.queryByRole('alert')).toBeNull();

      setNetwork(true);
      for (const control of findControls()) expect(control).toHaveProperty('disabled', false);
      expect(countOfflineIcons()).toBe(0);
    },
  );

  it('tells a screen reader why an icon alone is greyed, and keeps its name', async () => {
    await open(<TakeUploadAction songId="song-1" songTitle="Creep" />);
    setNetwork(false);
    const upload = screen.getByRole('button', { name: i18next.t('takes.upload') });
    const described = document.getElementById(upload.getAttribute('aria-describedby') ?? '');
    expect(described?.getAttribute('aria-label')).toBe(NEEDS_NETWORK);
  });

  it.each([
    [
      'the new song',
      <AddSongForm key="song" initialTitle="So What" />,
      'setlist.addSongsFromService',
    ],
    [
      'the picker of a setlist',
      <SetlistSongPicker
        key="picker"
        open
        setlistId="setlist-1"
        setlistName="Friday"
        songs={[]}
        areSongsRead
        setlistSongIds={[]}
        onClose={ignorePress}
      />,
      'setlist.addSongsFromService',
    ],
    [
      'an inspiration',
      <InspirationForm
        key="inspiration"
        isNew
        initialValues={EMPTY_INSPIRATION_FORM}
        onSave={vi.fn()}
        onClose={ignorePress}
      />,
      'inspirations.searchResults',
    ],
  ] as const)('greys Deezer alone in the form of %s', async (_form, element, heading) => {
    await open(element);
    setNetwork(false);
    const field = screen.queryByRole('searchbox') ?? screen.getAllByRole('textbox')[0];
    if (field === undefined) throw new Error('the form has no title field');
    fireEvent.change(field, { target: { value: 'So What' } });
    const service = await screen.findByRole('heading', {
      name: (name) => name.startsWith(NEEDS_NETWORK) && name.endsWith(i18next.t(heading)),
    });
    expect(service).toBeTruthy();
    expect(field).toHaveProperty('disabled', false);
    setNetwork(true);
    expect(countOfflineIcons()).toBe(0);
  });

  it('keeps what was typed in a search while the network is away', async () => {
    await open(<SongSearch onPick={ignorePress} />);
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'So What' } });
    setNetwork(false);
    expect(screen.getByRole('searchbox')).toHaveProperty('value', 'So What');
    expect(screen.queryByText(i18next.t('catalog.searchNoResults'))).toBeNull();
  });

  it('hides the free slots behind the icon, with no error, then shows them', async () => {
    const book = { name: /^Book a practice/ };
    await open(<FreeSlotsPanel pinnedArea={null} onBook={ignorePress} />);
    expect(await screen.findAllByRole('button', book)).toHaveLength(1);
    setNetwork(false);
    expect(screen.queryByRole('button', book)).toBeNull();
    expect(countOfflineIcons()).toBe(1);
    expect(screen.queryByRole('alert')).toBeNull();
    setNetwork(true);
    expect(await screen.findAllByRole('button', book)).toHaveLength(1);
  });

  it('greys the standings and the rounds of the live vote', async () => {
    await open(<VotingRoundPanel sessionId={PAST_CONCERT} pinnedArea={null} />);
    for (const part of ['standing', 'rounds'] as const) {
      fireEvent.click(
        await screen.findByRole('tab', { name: i18next.t(`audience.parts.${part}`) }),
      );
      expect(await screen.findByText(POOLED_SONG.title)).toBeTruthy();
      setNetwork(false);
      expect(screen.queryByText(POOLED_SONG.title)).toBeNull();
      expect(countOfflineIcons()).toBe(1);
      setNetwork(true);
      expect(await screen.findByText(POOLED_SONG.title)).toBeTruthy();
    }
  });

  it('greys the friends of a past concert, on both of its screens', async () => {
    await open(
      <>
        <ConcertFriendsCard {...FRIENDS_CARD} />
        <ConcertRegistrationsCard sessionId={PAST_CONCERT} pinnedArea={null} />
      </>,
    );
    expect(await screen.findByText(LEA.firstName)).toBeTruthy();
    setNetwork(false);
    expect(screen.queryByText(LEA.firstName)).toBeNull();
    expect(screen.queryByText(i18next.t('sessions.registrationsEmpty'))).toBeNull();
    expect(countOfflineIcons()).toBe(3);
    expect(screen.queryByRole('alert')).toBeNull();
    setNetwork(true);
    expect(await screen.findByText(LEA.firstName)).toBeTruthy();
  });

  it('leaves the friends of the next concert as they are', async () => {
    await open(<ConcertRegistrationsCard sessionId={NEXT_CONCERT} pinnedArea={null} />);
    expect(await screen.findByText(LEA.firstName)).toBeTruthy();
    setNetwork(false);
    expect(screen.getByText(LEA.firstName)).toBeTruthy();
    expect(countOfflineIcons()).toBe(0);
  });

  describe('that plays a take', () => {
    beforeEach(() => {
      stub?.restore();
      stub = stubFetch((request) => {
        const lists: Readonly<Record<string, object>> = {
          ...EMPTY_BAND_ANSWERS,
          ...ANSWERS,
          '/api/uploads/sign-get': { getUrl: 'blob:take' },
        };
        return Promise.resolve(jsonResponse(lists[new URL(request.url).pathname] ?? {}));
      });
    });

    it('gives way to the icon with its moments greyed, its comments still read', async () => {
      await openTake();
      setNetwork(false);
      expect(document.querySelector('audio')).toBeNull();
      expect(screen.getByText(COMMENT.body)).toBeTruthy();
      for (const moment of screen.getAllByRole('button', { name: /0:12$/ })) {
        expect(moment).toHaveProperty('disabled', true);
      }
      setNetwork(true);
      await waitFor(readPlayer);
    });

    it('lets a take that is playing go on, and greys it once it stops', async () => {
      const player = await openTake();
      fireEvent.play(player);
      setNetwork(false);
      expect(readPlayer()).toBe(player);
      fireEvent.pause(player);
      expect(document.querySelector('audio')).toBeNull();
    });

    it('greys a take that the cut stopped by an error', async () => {
      const player = await openTake();
      fireEvent.play(player);
      setNetwork(false);
      fireEvent.error(player);
      expect(document.querySelector('audio')).toBeNull();
    });

    it('starts again where it stood once the network is back', async () => {
      const player = await openTake();
      player.currentTime = 42;
      fireEvent.timeUpdate(player);
      setNetwork(false);
      setNetwork(true);
      const reopened = await waitFor(readPlayer);
      expect(reopened).not.toBe(player);
      fireEvent.loadedMetadata(reopened);
      expect(reopened.currentTime).toBe(42);
    });

    it('shows the icon in the list too, and still opens the comments', async () => {
      const onSelect = vi.fn();
      await open(
        <TakeList
          page="song"
          rows={[{ kind: 'listed', id: TAKE.id, recordedAt: TAKE.recordedAt, take: TAKE }]}
          outcome="read"
          sessions={[]}
          selectedTakeId={null}
          onSelect={onSelect}
          onRetry={ignorePress}
        />,
      );
      setNetwork(false);
      expect(countOfflineIcons()).toBe(1);
      fireEvent.click(screen.getByRole('button'));
      expect(onSelect).toHaveBeenCalledWith(TAKE.id);
    });
  });
});
