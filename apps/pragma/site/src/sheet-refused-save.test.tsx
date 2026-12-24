import { MutationObserver, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { JSX } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import './i18n/i18n.setup';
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
  [`/api/members/${MEMBER.id}/instruments`]: { instruments: [] },
  '/api/instruments': { instruments: [INSTRUMENT] },
  '/api/improvements': { improvements: [IMPROVEMENT] },
  '/api/outreach/template': { body: null },
  '/api/tasks': { tasks: [TASK] },
  '/api/songs': { songs: [SONG] },
  '/api/sessions': { sessions: [] },
  '/api/setlists': { setlists: [] },
  '/api/setlists/setlist-1/entries': { entries: [ENTRY] },
  '/api/transition-comments': { comments: [] },
  '/api/me': { memberId: MEMBER.id, firstName: 'Ada', calendarFeeds: [], phone: null, email: null },
};

function answerRefusingWrites(request: Request): Response {
  if (request.method !== 'GET') return jsonResponse({ error: 'refused' }, REFUSED);
  const answer = ANSWER_BY_PATH[new URL(request.url).pathname];
  return answer === undefined ? new Response(null, { status: 404 }) : jsonResponse(answer);
}

function holdRejectedSubmit(): void {
  const write = Reflect.get(MutationObserver.prototype, 'mutate');
  vi.spyOn(MutationObserver.prototype, 'mutate').mockImplementation(async function hold(
    this: MutationObserver,
    ...variables
  ) {
    try {
      const written: unknown = await Reflect.apply(write, this, variables);
      return written;
    } catch {
      return await new Promise(() => undefined);
    }
  });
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
  readonly isSubmitRejectionUncaught?: boolean;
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
    isSubmitRejectionUncaught: true,
    drawn: <TasksPage />,
    refuse: async () => {
      await openRow(/^Book the room/);
      press('Save');
    },
  },
  {
    sheet: 'an instrument',
    isSubmitRejectionUncaught: true,
    drawn: <InstrumentsPage />,
    refuse: async () => {
      await openRow(/^Bass/);
      press('Save');
    },
  },
  {
    sheet: 'an improvement',
    isSubmitRejectionUncaught: true,
    drawn: <ImprovementsPage />,
    refuse: async () => {
      await openRow(/^Dark mode/);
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
    isSubmitRejectionUncaught: true,
    drawn: <CreateSessionDialog kind="practice" onClose={vi.fn()} onCreated={vi.fn()} />,
    refuse: async () => {
      press('Create');
    },
  },
  {
    sheet: 'a new setlist',
    isSubmitRejectionUncaught: true,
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
        sessions={[]}
        practiceSetlists={[]}
        practiceSongs={{
          entriesBySetlistId: {},
          isLoading: false,
          songsById: { [SONG.id]: SONG },
          songIds: [SONG.id],
          songs: [SONG],
        }}
        onClose={vi.fn()}
      />
    ),
    refuse: async () => {
      press('Next');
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

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    stub?.restore();
  });

  it.each(SHEETS)(
    'says so in words inside the sheet of $sheet',
    async ({ drawn, refuse, isSubmitRejectionUncaught = false }) => {
      if (isSubmitRejectionUncaught) holdRejectedSubmit();
      render(
        <QueryClientProvider client={createIsolatedQueryClient()}>
          <MemoryRouter>{drawn}</MemoryRouter>
        </QueryClientProvider>,
      );
      await refuse();
      await waitFor(() => expect(document.querySelectorAll('[role=alert]')).toHaveLength(1), {
        timeout: 2000,
      });
      const message = document.querySelector('[role=alert]');
      expect(screen.getByRole('dialog').contains(message)).toBe(true);
      expect(message?.textContent).not.toMatch(STATUS_CODE_PATTERN);
      expect(message?.textContent.length).toBeGreaterThan(0);
    },
  );
});
