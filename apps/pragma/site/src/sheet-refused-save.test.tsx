// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { JSX } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import './i18n/i18n.setup';
import { FailureNotice } from './components/organisms/FailureNotice';
import { CreateSessionDialog } from './components/organisms/CreateSessionDialog';
import { CreateSetlistDialog } from './components/organisms/CreateSetlistDialog';
import { PracticeSongsSheet } from './components/organisms/PracticeSongsSheet';
import { SetlistEditor } from './components/organisms/SetlistEditor';
import { TransitionCommentModal } from './components/organisms/TransitionCommentModal';
import {
  createIsolatedQueryClient,
  type FetchStub,
  jsonResponse,
  stubFetch,
} from './lib/queries/queries.test-utils';
import { TasksPage } from './routes/band/TasksPage';
import { BarsPage } from './routes/bars/BarsPage';
import { BLANK_BAR_FORM } from './routes/bars/bar-form.core';
import { ImprovementsPage } from './routes/improvements/ImprovementsPage';
import { InstrumentsPage } from './routes/instruments/InstrumentsPage';
import { MembersPage } from './routes/members/MembersPage';
import { outbox } from './lib/api.client';
import { BandProvider } from './lib/band/band-provider.test-utils';
import { whenBandStarted } from './lib/band/band-start.test-utils';

const REFUSED = 400;
const STATUS_CODE_PATTERN = /\d{3}|unknown-error/;
const MEMBER = { id: 'member-1', firstName: 'Ada', color: '#c0392b' };
const BAR = { ...BLANK_BAR_FORM, id: 'bar-1', name: 'Le Klub', capacity: null };
const TASK = {
  id: 'task-1',
  title: 'Book the room',
  notes: '',
  status: 'doing',
  assigneeId: MEMBER.id,
  songId: null,
  sessionId: null,
  dueDate: null,
};
const INSTRUMENT = { id: 'bass', name: 'Bass', icon: 'bass', family: 'harmonic', position: 0 };
const IMPROVEMENT = {
  id: 'improvement-1',
  title: 'Dark mode',
  details: '',
  status: 'idea',
  kind: 'idea',
  voteCount: 0,
  votedByViewer: false,
};
const SONG = {
  id: 'song-1',
  title: 'Superstition',
  artist: 'Stevie Wonder',
  deezerAlbumId: null,
  durationSeconds: 245,
  baseEnergy: 3,
  defaultLineup: {},
  charts: [],
  status: 'rehearsed' as const,
};
const ENTRY = {
  id: 'entry-1',
  setlistId: 'setlist-1',
  songId: SONG.id,
  position: 0,
  lineupOverride: null,
  keyOverride: null,
  capo: null,
  notes: '',
  energy: null,
};
const ANSWER_BY_PATH: Readonly<Record<string, unknown>> = {
  '/api/bars': { bars: [BAR] },
  '/api/members': { members: [MEMBER] },
  '/api/members/instruments': { memberInstruments: [] },
  '/api/mastery/defaults': { defaults: [] },
  '/api/instruments': { instruments: [INSTRUMENT] },
  '/api/improvements': { improvements: [IMPROVEMENT] },
  '/api/outreach/template': { body: null },
  '/api/tasks': { tasks: [TASK] },
  '/api/songs': { songs: [SONG] },
  '/api/sessions': { sessions: [] },
  '/api/setlists': { setlists: [] },
  '/api/setlists/entries': { entries: [ENTRY] },
  '/api/setlists/breaks': { breaks: [] },
  '/api/transition-comments': { comments: [] },
  '/api/me': { memberId: MEMBER.id, firstName: 'Ada', calendarFeeds: [], phone: null, email: null },
};

function answerRefusingWrites(request: Request): Response {
  if (request.method !== 'GET') return jsonResponse({ error: 'refused' }, REFUSED);
  const answer = ANSWER_BY_PATH[new URL(request.url).pathname];
  return answer === undefined ? new Response(null, { status: 404 }) : jsonResponse(answer);
}

function press(name: string | RegExp): void {
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name }));
}

async function openRow(name: RegExp): Promise<void> {
  fireEvent.click(await screen.findByRole('button', { name }));
}

const SHEETS: readonly {
  readonly sheet: string;
  readonly drawn: JSX.Element;
  readonly refuse: () => Promise<void>;
}[] = [
  {
    sheet: 'a bar',
    drawn: <BarsPage />,
    refuse: async () => {
      await openRow(/^Le Klub/);
      press('Save');
    },
  },
  {
    sheet: 'the outreach message',
    drawn: <BarsPage />,
    refuse: async () => {
      await openRow(/^Outreach message/);
      press('Save the message');
    },
  },
  {
    sheet: 'a member',
    drawn: <MembersPage />,
    refuse: async () => {
      await openRow(/^Ada/);
      fireEvent.change(screen.getByLabelText('First name'), { target: { value: 'Bo' } });
      press('Save');
    },
  },
  {
    sheet: 'the instruments of a member',
    drawn: <MembersPage />,
    refuse: async () => {
      await openRow(/^Ada/);
      fireEvent.click(await screen.findByRole('checkbox', { name: 'Bass' }));
    },
  },
  {
    sheet: 'a task',
    drawn: <TasksPage />,
    refuse: async () => {
      await openRow(/^Book the room/);
      fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Book it' } });
      press('Save');
    },
  },
  {
    sheet: 'an instrument',
    drawn: <InstrumentsPage />,
    refuse: async () => {
      await openRow(/^Bass/);
      fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Cello' } });
      press('Save');
    },
  },
  {
    sheet: 'an improvement',
    drawn: <ImprovementsPage />,
    refuse: async () => {
      await openRow(/^Dark mode/);
      fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Darker' } });
      press('Save');
    },
  },
  {
    sheet: 'a transition',
    drawn: (
      <TransitionCommentModal
        songAId="song-1"
        songBId="song-2"
        songATitle="Superstition"
        songBTitle="Valerie"
        onClose={vi.fn()}
      />
    ),
    refuse: async () => {
      fireEvent.change(await screen.findByRole('textbox'), { target: { value: 'No pause' } });
      press('Save');
    },
  },
  {
    sheet: 'a new practice',
    drawn: <CreateSessionDialog kind="practice" onClose={vi.fn()} onCreated={vi.fn()} />,
    refuse: async () => {
      press('Create');
    },
  },
  {
    sheet: 'a new setlist',
    drawn: (
      <CreateSetlistDialog
        sessionId={null}
        suggestedName=""
        onClose={vi.fn()}
        onCreated={vi.fn()}
      />
    ),
    refuse: async () => {
      fireEvent.change(within(screen.getByRole('dialog')).getByRole('textbox'), {
        target: { value: 'Main set' },
      });
      press('Create');
    },
  },
  {
    sheet: 'the songs of a practice',
    drawn: (
      <PracticeSongsSheet
        practice={{ id: 'practice-1' }}
        setlistName="Wednesday"
        practiceSetlists={[]}
        practiceSongs={{
          entriesBySetlistId: {},
          outcome: 'read',
          songsById: { [SONG.id]: SONG },
          songIds: [SONG.id],
          songs: [SONG],
        }}
        onClose={vi.fn()}
      />
    ),
    refuse: async () => {
      press('Next');
      const save = within(screen.getByRole('dialog')).getByRole('button', { name: 'Save' });
      await waitFor(() => expect(save.hasAttribute('disabled')).toBe(false));
      press('Save');
    },
  },
  {
    sheet: 'the energy of a song in a setlist',
    drawn: (
      <SetlistEditor
        setlistId="setlist-1"
        setlistName="Main set"
        view="songs"
        memberId={null}
        onSelectMember={vi.fn()}
      />
    ),
    refuse: async () => {
      await openRow(/^01/);
      fireEvent.keyDown(screen.getByRole('slider'), { key: 'ArrowRight' });
    },
  },
  {
    sheet: 'the capo of a song in a setlist',
    drawn: (
      <SetlistEditor
        setlistId="setlist-1"
        setlistName="Main set"
        view="songs"
        memberId={null}
        onSelectMember={vi.fn()}
      />
    ),
    refuse: async () => {
      await openRow(/^01/);
      fireEvent.change(screen.getByLabelText('Capo'), { target: { value: '4' } });
    },
  },
];

// @FollowsBlueprint test-component-render
describe('a refused save', () => {
  let stub: FetchStub | null = null;

  beforeEach(() => {
    stub = stubFetch((request) => Promise.resolve(answerRefusingWrites(request)));
  });

  afterEach(async () => {
    cleanup();
    await Promise.all(outbox.read().refused.map(({ key }) => outbox.dismissRefusal(key)));
    vi.restoreAllMocks();
    stub?.restore();
  });

  it.each(SHEETS)('says so in words over the sheet of $sheet', async ({ drawn, refuse }) => {
    render(
      <BandProvider isSendingChanges client={createIsolatedQueryClient()}>
        <FailureNotice />
        <MemoryRouter>{drawn}</MemoryRouter>
      </BandProvider>,
    );
    await whenBandStarted();
    await refuse();
    await waitFor(() => expect(document.querySelectorAll('[role=alert]')).toHaveLength(1), {
      timeout: 2000,
    });
    const message = document.querySelector('[role=alert]');
    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(message?.closest('[data-react-aria-top-layer]')).not.toBeNull();
    expect(message?.textContent).not.toMatch(STATUS_CODE_PATTERN);
    expect(message?.textContent.length).toBeGreaterThan(0);
  });
});
