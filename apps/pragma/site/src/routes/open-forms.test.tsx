// @vitest-environment jsdom
import type { BandCollectionName } from '@domain/read-group.core';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { JSX } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import '../i18n/i18n.setup';
import { BandProvider } from '../lib/band/band-provider.test-utils';
import { bandListKey } from '../lib/band/band-lists.core';
import {
  listWrites,
  seedBandList,
  stubBand,
  whenBandIsRead,
} from '../lib/band/band-start.test-utils';
import { readBandRefusals } from '../lib/band/told-refusals.store';
import {
  createIsolatedQueryClient,
  deferred,
  type FetchStub,
  jsonResponse,
} from '../lib/queries/queries.test-utils';
import { ContactDetailsCard } from '../components/organisms/ContactDetailsCard';
import { TasksPage } from './band/TasksPage';
import { BarsPage } from './bars/BarsPage';
import { SketchPage } from './compos/SketchPage';
import { ImprovementsPage } from './improvements/ImprovementsPage';
import { InspirationsPage } from './inspirations/InspirationsPage';
import { InstrumentsPage } from './instruments/InstrumentsPage';
import { MembersPage } from './members/MembersPage';
import { SessionDetailPage } from './sessions/SessionDetailPage';
import { SessionGearPage } from './sessions/SessionGearPage';
import { SetlistEditorPage } from './setlists/SetlistEditorPage';

const ADA = 'member-1';
const TASK = {
  id: 'task-1',
  title: 'Strings',
  notes: 'Nickel',
  status: 'todo',
  assigneeId: ADA,
  songId: null,
  sessionId: null,
  dueDate: null,
};
const BAR = {
  id: 'bar-1',
  name: 'Le Zinc',
  status: 'lead',
  notes: '',
  city: 'Lyon',
  capacity: null,
  contactName: null,
  contactEmail: null,
  contactPhone: null,
  ownerMemberId: null,
  concertMood: null,
  availableSupport: [],
};
const IMPROVEMENT = {
  id: 'better-1',
  title: 'Dark mode',
  details: 'At night',
  status: 'idea',
  kind: 'idea',
  authorMemberId: ADA,
  createdAt: '2026-10-01',
  voteCount: 0,
  votedByViewer: false,
};
const INSPIRATION = {
  id: 'insp-1',
  youtubeVideoId: 'dQw4w9WgXcQ',
  title: 'Call Me Maybe',
  artist: 'Carly',
  deezerTrackId: null,
  deezerAlbumId: null,
  startSeconds: 52,
  endSeconds: 64,
  note: 'the trumpet',
  authorMemberId: ADA,
  authorName: 'Ada',
  createdAt: '2026-11-13',
};
const BASS = { id: 'bass', name: 'Bass', family: 'harmonic', icon: 'bass', position: 0 };
const MEMBER = { id: ADA, firstName: 'Ada', color: '#111111', phone: null, email: null };
const CONCERT = {
  id: 'concert-1',
  kind: 'concert',
  date: '2099-12-20T20:00:00.000Z',
  venue: 'La Java',
  capacity: 80,
  preparedConcertId: null,
  friendsCountPerMember: {},
};
const PRACTICE = {
  ...CONCERT,
  id: 'practice-1',
  kind: 'practice',
  venue: null,
  capacity: null,
};
const AMP = {
  id: 'gear-1',
  sessionId: 'concert-1',
  label: 'Amp',
  status: 'to_find',
  memberId: null,
  position: 0,
  isInstalled: false,
  stageObject: null,
  model: null,
  placement: null,
  note: null,
};
const ANNOUNCEMENT = {
  sessionId: 'concert-1',
  message: 'Free entry',
  posterS3Key: null,
  posterUrl: null,
  prizeLabel: '3 beers',
  prizeIcon: 'beer',
};
const SETLIST = {
  id: 'set-1',
  name: 'Evening',
  kind: 'manual',
  status: 'locked',
  songCount: 2,
  songIds: ['song-1', 'song-2'],
  sessionIds: [],
  targetSongCount: 10,
  sessionPlaces: [],
  spotifyPlaylist: null,
};
const SONGS = ['Naima', 'So What'].map((title, index) => ({
  id: `song-${String(index + 1)}`,
  title,
  artist: 'Quartet',
  status: 'repertoire',
  notes: '',
  links: [],
  charts: [],
  tags: [],
  defaultLineup: {},
  sourceTracks: [],
  deezerAlbumId: null,
  durationSeconds: null,
  baseEnergy: null,
  createdAt: '2026-10-01T00:00:00.000Z',
}));
const PLAIN = { energy: null, keyOverride: null, capo: null, notes: '', lineupOverride: null };
const ENTRIES = SONGS.map(({ id: songId }, position) => ({
  id: `entry-${String(position + 1)}`,
  setlistId: 'set-1',
  songId,
  position,
  ...PLAIN,
}));
const NOTE = { songAId: 'song-1', songBId: 'song-2', comment: 'Slow', updatedAt: '2026-10-01' };
const SIGNED_IN = { memberId: ADA, firstName: 'Ada', phone: null, email: null, calendarFeeds: [] };
const PAUSE = { id: 'break-1', setlistId: 'set-1', label: 'Bar', position: 1 };
const COMPOSITION = { id: 'compo-1', title: 'New 7', songId: null, createdAt: '2026-11-13' };
const LANE = { id: 'lane-1', compositionId: 'compo-1', name: 'Drums', position: 0 };

const UNLINK_SEEN = 'DELETE /api/setlists/set-1/sessions/practice-1';
const LISTS: Readonly<Record<string, object>> = {
  '/api/tasks': { tasks: [TASK] },
  '/api/bars': { bars: [BAR] },
  '/api/improvements': { improvements: [IMPROVEMENT] },
  '/api/inspirations': { inspirations: [INSPIRATION] },
  '/api/instruments': { instruments: [BASS] },
  '/api/members': { members: [MEMBER] },
  '/api/me': SIGNED_IN,
  '/api/outreach/template': { body: 'Hello' },
  '/api/sessions': { sessions: [CONCERT] },
  '/api/gear-items': { items: [AMP] },
  '/api/concert-registrations/announcements': { announcements: [ANNOUNCEMENT] },
  '/api/concert-registrations/concerts/concert-1/registrations': { registrations: [] },
  '/api/setlists': { setlists: [SETLIST] },
  '/api/setlists/entries': { entries: ENTRIES },
  '/api/songs': { songs: SONGS },
  '/api/transition-comments': { comments: [NOTE] },
  '/api/compositions': { compositions: [COMPOSITION] },
  '/api/sketches/lanes': { lanes: [LANE] },
};

interface OpenForm {
  readonly form: string;
  readonly path: string;
  readonly address: string;
  readonly page: JSX.Element;
  readonly open: readonly (string | RegExp)[];
  readonly field: string;
  readonly typed: string;
  readonly list: BandCollectionName;
  readonly rowsSince: readonly object[];
  readonly save: string;
  readonly sent: { readonly route: string; readonly body: object };
}

const FORMS: readonly OpenForm[] = [
  {
    form: 'a task',
    path: '/tasks',
    address: '/tasks',
    page: <TasksPage />,
    open: [/Strings/],
    field: 'Title',
    typed: 'New strings',
    list: 'tasks',
    rowsSince: [{ ...TASK, title: 'Buy strings', notes: 'Steel' }],
    save: 'Save',
    sent: {
      route: 'PUT /api/tasks/task-1',
      body: { title: 'New strings', seen: { title: 'Strings' } },
    },
  },
  {
    form: 'a bar',
    path: '/bars',
    address: '/bars',
    page: <BarsPage />,
    open: [/Le Zinc/],
    field: 'Name',
    typed: 'Le Comptoir',
    list: 'bars',
    rowsSince: [{ ...BAR, name: 'Zinc', city: 'Paris' }],
    save: 'Save',
    sent: {
      route: 'PUT /api/bars/bar-1',
      body: { name: 'Le Comptoir', seen: { name: 'Le Zinc' } },
    },
  },
  {
    form: 'an improvement',
    path: '/improvements',
    address: '/improvements',
    page: <ImprovementsPage />,
    open: ['Dark mode'],
    field: 'Title',
    typed: 'Night mode',
    list: 'improvements',
    rowsSince: [{ ...IMPROVEMENT, title: 'Black mode', details: 'On stage' }],
    save: 'Save',
    sent: {
      route: 'PUT /api/improvements/better-1',
      body: { title: 'Night mode', seen: { title: 'Dark mode' } },
    },
  },
  {
    form: 'an inspiration',
    path: '/inspirations',
    address: '/inspirations',
    page: <InspirationsPage />,
    open: [/Edit/],
    field: 'Note',
    typed: 'the brass',
    list: 'inspirations',
    rowsSince: [{ ...INSPIRATION, note: 'the horns', artist: 'Carly Rae Jepsen' }],
    save: 'Save',
    sent: {
      route: 'PATCH /api/inspirations/insp-1',
      body: { note: 'the brass', seen: { note: 'the trumpet' } },
    },
  },
  {
    form: 'an instrument',
    path: '/instruments',
    address: '/instruments',
    page: <InstrumentsPage />,
    open: [/Bass/],
    field: 'Name',
    typed: 'Double bass',
    list: 'instruments',
    rowsSince: [{ ...BASS, name: 'Fretless', family: 'other' }],
    save: 'Save',
    sent: {
      route: 'PUT /api/instruments/bass',
      body: { name: 'Double bass', seen: { name: 'Bass' } },
    },
  },
  {
    form: 'a member',
    path: '/members',
    address: '/members',
    page: <MembersPage />,
    open: ['Ada'],
    field: 'First name',
    typed: 'Adèle',
    list: 'members',
    rowsSince: [{ ...MEMBER, firstName: 'Adah', color: '#333333' }],
    save: 'Save',
    sent: {
      route: 'PUT /api/members/member-1',
      body: { firstName: 'Adèle', seen: { firstName: 'Ada' } },
    },
  },
  {
    form: 'a gear item',
    path: '/sessions/:sessionId/gear',
    address: '/sessions/concert-1/gear',
    page: <SessionGearPage />,
    open: ['Edit Amp'],
    field: 'Item',
    typed: 'Bass amp',
    list: 'gearItems',
    rowsSince: [{ ...AMP, label: 'Big amp', status: 'have', memberId: ADA }],
    save: 'Save',
    sent: {
      route: 'PUT /api/gear-items/concert-1/gear-1',
      body: { label: 'Bass amp', seen: { label: 'Amp' } },
    },
  },
  {
    form: 'the details of a concert',
    path: '/sessions/:sessionId',
    address: '/sessions/concert-1?view=details',
    page: <SessionDetailPage />,
    open: ['Edit'],
    field: 'Venue',
    typed: 'Le Trabendo',
    list: 'sessions',
    rowsSince: [{ ...CONCERT, venue: 'La Boule', capacity: 300 }],
    save: 'Save',
    sent: {
      route: 'PUT /api/sessions/concert-1',
      body: { venue: 'Le Trabendo', seen: { venue: 'La Java' } },
    },
  },
  {
    form: 'the announcement of a concert',
    path: '/sessions/:sessionId',
    address: '/sessions/concert-1?view=public',
    page: <SessionDetailPage />,
    open: ['Prize and message'],
    field: 'Public message',
    typed: 'Come early',
    list: 'announcements',
    rowsSince: [{ ...ANNOUNCEMENT, message: 'Doors at 8', prizeLabel: '5 beers' }],
    save: 'Save',
    sent: {
      route: 'PATCH /api/concert-registrations/concerts/concert-1/announcement',
      body: { message: 'Come early', seen: { message: 'Free entry' } },
    },
  },
  {
    form: 'the name of a setlist',
    path: '/setlists/:setlistId',
    address: '/setlists/set-1',
    page: <SetlistEditorPage />,
    open: ['More actions', 'Rename'],
    field: 'Rename',
    typed: 'Late evening',
    list: 'setlists',
    rowsSince: [{ ...SETLIST, name: 'Night' }],
    save: 'Save',
    sent: {
      route: 'PUT /api/setlists/set-1',
      body: { name: 'Late evening', seen: { name: 'Evening' } },
    },
  },
  {
    form: 'the note of a song in a setlist',
    path: '/setlists/:setlistId',
    address: '/setlists/set-1',
    page: <SetlistEditorPage />,
    open: ['Naima'],
    field: 'Notes',
    typed: 'Fast',
    list: 'setlistEntries',
    rowsSince: ENTRIES.map((entry) => ({ ...entry, notes: 'Slow' })),
    save: 'Close',
    sent: {
      route: 'PUT /api/setlists/set-1/entries/entry-1',
      body: { notes: 'Fast', seen: { notes: '' } },
    },
  },
  {
    form: 'the key of a song in a setlist',
    path: '/setlists/:setlistId',
    address: '/setlists/set-1',
    page: <SetlistEditorPage />,
    open: ['Naima'],
    field: 'Key',
    typed: 'Am',
    list: 'setlistEntries',
    rowsSince: ENTRIES.map((entry) => ({ ...entry, keyOverride: 'Dm' })),
    save: 'Close',
    sent: {
      route: 'PUT /api/setlists/set-1/entries/entry-1',
      body: { keyOverride: 'Am', seen: { keyOverride: null } },
    },
  },
  {
    form: 'the note between two songs',
    path: '/setlists/:setlistId',
    address: '/setlists/set-1',
    page: <SetlistEditorPage />,
    open: [/ransition/],
    field: 'Transition comment',
    typed: 'Straight in',
    list: 'transitionNotes',
    rowsSince: [{ ...NOTE, comment: 'Drums alone' }],
    save: 'Save',
    sent: {
      route: 'PUT /api/transition-comments/song-1/song-2',
      body: { comment: 'Straight in', seen: { comment: 'Slow' } },
    },
  },
  {
    form: 'the title of a composition',
    path: '/compos/:compositionId/sketch',
    address: '/compos/compo-1/sketch',
    page: <SketchPage />,
    open: ['Rename'],
    field: 'Title',
    typed: 'Seven',
    list: 'compositions',
    rowsSince: [{ ...COMPOSITION, title: 'New 8' }],
    save: 'Save',
    sent: {
      route: 'PATCH /api/compositions/compo-1',
      body: { title: 'Seven', seen: { title: 'New 7' } },
    },
  },
  {
    form: 'the name of a lane',
    path: '/compos/:compositionId/sketch',
    address: '/compos/compo-1/sketch',
    page: <SketchPage />,
    open: [/Drums/],
    field: 'Lane name',
    typed: 'Percussion',
    list: 'sketchLanes',
    rowsSince: [{ ...LANE, name: 'Kit' }],
    save: 'Save',
    sent: {
      route: 'PATCH /api/sketches/compo-1/lanes/lane-1',
      body: { name: 'Percussion', seen: { name: 'Drums' } },
    },
  },
  {
    form: 'the contact details',
    path: '/account',
    address: '/account',
    page: <ContactDetailsCard />,
    open: [],
    field: 'Phone',
    typed: '+331',
    list: 'me',
    rowsSince: [{ ...SIGNED_IN, phone: '+332', email: 'ada@x.org' }],
    save: 'Save',
    sent: {
      route: 'PUT /api/me/contact',
      body: { phone: '+331', seen: { phone: null } },
    },
  },
  {
    form: 'the message to the bars',
    path: '/bars',
    address: '/bars',
    page: <BarsPage />,
    open: ['Outreach message'],
    field: 'Outreach message',
    typed: 'Good evening',
    list: 'outreachTemplate',
    rowsSince: [{ body: 'Good morning' }],
    save: 'Save the message',
    sent: {
      route: 'PUT /api/outreach/template',
      body: { body: 'Good evening', seen: { body: 'Hello' } },
    },
  },
];

function getForm(name: string): OpenForm {
  const found = FORMS.find(({ form }) => form === name);
  if (found === undefined) throw new Error(`no form ${name}`);
  return found;
}

async function press(name: string | RegExp): Promise<void> {
  const findOffered = (): HTMLElement | undefined =>
    [
      ...screen.queryAllByRole('button', { name }),
      ...screen.queryAllByRole('menuitem', { name }),
      ...screen.queryAllByText(name),
    ].at(0);
  await waitFor(() => expect(findOffered()).toBeDefined());
  fireEvent.click(findOffered() ?? document.body);
}

function readSaveButton(name: string): HTMLElement {
  const sheet = screen.queryByRole('dialog');
  const buttons = (sheet === null ? screen : within(sheet)).getAllByRole('button', { name });
  return buttons.at(0) ?? document.body;
}

function pressSave(name: string): void {
  fireEvent.click(readSaveButton(name));
}

function readField(label: string): HTMLElement {
  const isTextField = (element: HTMLElement) => element.matches('input, textarea');
  const field = screen.queryAllByLabelText(label).find(isTextField);
  if (field === undefined) throw new Error(`no field ${label}`);
  return field;
}

async function openForm({
  path,
  address,
  page,
  open,
}: Pick<OpenForm, 'path' | 'address' | 'page' | 'open'>) {
  const client = createIsolatedQueryClient();
  render(
    <BandProvider client={client} isSendingChanges>
      <MemoryRouter initialEntries={[address]}>
        <Routes>
          <Route path={path} element={page} />
          <Route path="*" element={null} />
        </Routes>
      </MemoryRouter>
    </BandProvider>,
  );
  await whenBandIsRead(client);
  for (const name of open) await press(name);
  return client;
}

function buildSharedSetlist(id: string): object {
  const sessionIds = ['concert-1', 'practice-1'];
  const sessionPlaces = sessionIds.map((sessionId) => ({ sessionId, position: 0 }));
  return { ...SETLIST, id, sessionIds, sessionPlaces };
}

function listWritten(stub: FetchStub | null): readonly Request[] {
  return stub?.calls.filter(({ method }) => method !== 'GET') ?? [];
}

async function readWrites(stub: FetchStub | null, count: number) {
  await waitFor(() => expect(listWritten(stub)).toHaveLength(count));
  return await Promise.all(
    listWritten(stub).map(async (written) => {
      const body: unknown = await written.clone().json();
      return { route: `${written.method} ${new URL(written.url).pathname}`, body };
    }),
  );
}

// @FollowsBlueprint test-component-render
describe('a form left open while another member saves the same thing', () => {
  let stub: FetchStub | null = null;

  afterEach(() => {
    cleanup();
    stub?.restore();
  });

  it.each(FORMS)(
    'sends of $form what its author typed and what they saw, and nothing else',
    async ({ field, typed, list, rowsSince, save, sent, ...form }) => {
      stub = stubBand(LISTS);
      const client = await openForm(form);
      await waitFor(() => readField(field));
      fireEvent.change(readField(field), { target: { value: typed } });
      act(() => seedBandList(client, list, rowsSince));
      pressSave(save);
      expect(await readWrites(stub, 1)).toEqual([sent]);
    },
  );

  it('names, at the second save of an announcement, what the first one wrote', async () => {
    stub = stubBand(LISTS);
    await openForm({
      path: '/sessions/:sessionId',
      address: '/sessions/concert-1?view=public',
      page: <SessionDetailPage />,
      open: ['Prize and message'],
    });
    await waitFor(() => readField('Public message'));
    for (const message of ['Come early', 'Come late']) {
      fireEvent.change(readField('Public message'), { target: { value: message } });
      pressSave('Save');
      await waitFor(() => expect(stub?.calls.some(({ method }) => method === 'PATCH')).toBe(true));
    }
    expect((await readWrites(stub, 2)).map(({ body }) => body)).toEqual([
      { message: 'Come early', seen: { message: 'Free entry' } },
      { message: 'Come late', seen: { message: 'Come early' } },
    ]);
  });

  it.each([
    ['the contact details', '+333', { phone: '+333', seen: { phone: '+331' } }],
    [
      'the message to the bars',
      'Good night',
      { body: 'Good night', seen: { body: 'Good evening' } },
    ],
  ])('names, at the second save of %s, what the first one wrote', async (name, later, body) => {
    const { field, typed, save, sent, ...form } = getForm(name);
    stub = stubBand(LISTS);
    await openForm(form);
    await waitFor(() => readField(field));
    fireEvent.change(readField(field), { target: { value: typed } });
    pressSave(save);
    await readWrites(stub, 1);
    fireEvent.change(readField(field), { target: { value: later } });
    pressSave(save);
    expect((await readWrites(stub, 2)).map((write) => write.body)).toEqual([sent.body, body]);
  });

  it.each([
    ['a bar', '/api/bars', { bars: [{ ...BAR, name: 'Zinc' }] }, 'Zinc'],
    ['the contact details', '/api/me', { ...SIGNED_IN, phone: '+332' }, '+332'],
    ['a task', '/api/tasks', { tasks: [{ ...TASK, title: 'Picks' }] }, 'Picks'],
    ['a member', '/api/members', { members: [{ ...MEMBER, firstName: 'Adah' }] }, 'Adah'],
    [
      'the details of a concert',
      '/api/sessions',
      { sessions: [{ ...CONCERT, venue: 'La Boule' }] },
      'La Boule',
    ],
    ['the message to the bars', '/api/outreach/template', { body: 'Good morning' }, 'Good morning'],
  ])(
    'is refused again at a second press on %s, which names what its author opened it on',
    async (name, address, rowSince, valueSince) => {
      const { field, typed, save, sent, list, ...form } = getForm(name);
      const lists: Record<string, object> = { ...LISTS };
      stub = stubBand(lists, async () => {
        lists[address] = rowSince;
        return jsonResponse({ error: 'change-conflict' }, 409);
      });
      const client = await openForm(form);
      await waitFor(() => readField(field));
      fireEvent.change(readField(field), { target: { value: typed } });
      pressSave(save);
      await readWrites(stub, 1);
      await waitFor(() =>
        expect(JSON.stringify(client.getQueryData(bandListKey(list)))).toContain(valueSince),
      );
      await waitFor(() => expect(client.isFetching()).toBe(0));
      expect(readField(field)).toHaveProperty('value', typed);
      pressSave(save);
      expect(await readWrites(stub, 2)).toEqual([sent, sent]);
    },
  );

  it('keeps the name of a break being typed, and names the one its author typed over', async () => {
    stub = stubBand({ ...LISTS, '/api/setlists/breaks': { breaks: [PAUSE] } });
    const client = await openForm({
      path: '/setlists/:setlistId',
      address: '/setlists/set-1',
      page: <SetlistEditorPage />,
      open: [],
    });
    const field = await screen.findByDisplayValue('Bar');
    fireEvent.change(field, { target: { value: 'Raf' } });
    act(() => seedBandList(client, 'setlistBreaks', [{ ...PAUSE, label: 'Tuning' }]));
    expect(field).toHaveProperty('value', 'Raf');
    fireEvent.change(field, { target: { value: 'Raffle' } });
    fireEvent.blur(field);
    expect(await readWrites(stub, 1)).toEqual([
      {
        route: 'PUT /api/setlists/set-1/breaks/break-1',
        body: { label: 'Raffle', seen: { label: 'Bar' } },
      },
    ]);
  });

  it.each(['Gold', 'Nickel'])(
    'sends of a task resumed twice the title alone, whatever notes came last: %s',
    async (notesSince) => {
      const lists: Record<string, object> = { ...LISTS };
      stub = stubBand(lists);
      const client = await openForm({
        path: '/tasks',
        address: '/tasks',
        page: <TasksPage />,
        open: [/Strings/],
      });
      const typeTitleThenClose = async (title: string, notes: string): Promise<void> => {
        fireEvent.change(readField('Title'), { target: { value: title } });
        fireEvent.keyDown(readField('Title'), { key: 'Escape' });
        await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
        act(() => seedBandList(client, 'tasks', [{ ...TASK, notes }]));
        await press(/Strings/);
        await waitFor(() => readField('Title'));
      };
      await typeTitleThenClose('New', 'Steel');
      await typeTitleThenClose('New strings', notesSince);
      expect(readField('Notes')).toHaveProperty('value', notesSince);
      pressSave('Save');
      expect(await readWrites(stub, 1)).toEqual([
        {
          route: 'PUT /api/tasks/task-1',
          body: { title: 'New strings', seen: { title: 'Strings' } },
        },
      ]);
    },
  );

  it.each([
    'a task',
    'a bar',
    'an improvement',
    'an inspiration',
    'an instrument',
    'a member',
    'a gear item',
    'the details of a concert',
    'the announcement of a concert',
    'the note between two songs',
    'the contact details',
    'the message to the bars',
  ])('names, for what is typed on %s during its save, what that save wrote', async (name) => {
    const { field, typed, save, sent, ...form } = getForm(name);
    const answer = deferred<Response>();
    stub = stubBand(LISTS, async () => (await answer.promise).clone());
    await openForm(form);
    await waitFor(() => readField(field));
    fireEvent.change(readField(field), { target: { value: typed } });
    pressSave(save);
    await readWrites(stub, 1);
    fireEvent.input(readField(field), { target: { value: `${typed} 2` } });
    answer.resolve(jsonResponse({}));
    await waitFor(() => expect(readSaveButton(save)).toHaveProperty('disabled', false));
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
    expect(readField(field)).toHaveProperty('value', `${typed} 2`);
    pressSave(save);
    const [, second] = await readWrites(stub, 2);
    const [written] = Object.keys(sent.body);
    expect(second?.body).toEqual({
      [String(written)]: `${typed} 2`,
      seen: { [String(written)]: typed },
    });
  });

  it('names what the save wrote when a task is closed during it, then typed on', async () => {
    const answer = deferred<Response>();
    stub = stubBand(LISTS, async () => (await answer.promise).clone());
    const task = getForm('a task');
    await openForm(task);
    await waitFor(() => readField('Title'));
    fireEvent.change(readField('Title'), { target: { value: 'Sent' } });
    pressSave('Save');
    await readWrites(stub, 1);
    fireEvent.change(readField('Title'), { target: { value: 'Sent, and more' } });
    fireEvent.keyDown(readField('Title'), { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    answer.resolve(jsonResponse({}));
    await press(/Sent/);
    await waitFor(() => expect(readField('Title')).toHaveProperty('value', 'Sent, and more'));
    pressSave('Save');
    const [, second] = await readWrites(stub, 2);
    expect(second?.body).toEqual({ title: 'Sent, and more', seen: { title: 'Sent' } });
  });

  it('keeps what is typed on a task while its save is being refused', async () => {
    const answer = deferred<Response>();
    const lists: Record<string, object> = { ...LISTS };
    stub = stubBand(lists, async () => {
      const refusal = (await answer.promise).clone();
      lists['/api/tasks'] = { tasks: [{ ...TASK, title: 'Picks' }] };
      return refusal;
    });
    await openForm(getForm('a task'));
    await waitFor(() => readField('Title'));
    fireEvent.change(readField('Title'), { target: { value: 'Sent' } });
    pressSave('Save');
    await readWrites(stub, 1);
    fireEvent.change(readField('Title'), { target: { value: 'Sent, and more' } });
    fireEvent.keyDown(readField('Title'), { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    answer.resolve(jsonResponse({ error: 'change-conflict' }, 409));
    await press(/Picks/);
    await waitFor(() => expect(readField('Title')).toHaveProperty('value', 'Sent, and more'));
    pressSave('Save');
    const [, second] = await readWrites(stub, 2);
    expect(second?.body).toEqual({ title: 'Sent, and more', seen: { title: 'Picks' } });
  });

  it('names the stored name of a break when its rename is refused while it is typed on', async () => {
    const answer = deferred<Response>();
    const breaks = { '/api/setlists/breaks': { breaks: [PAUSE] } };
    stub = stubBand({ ...LISTS, ...breaks }, async () => (await answer.promise).clone());
    await openForm({
      path: '/setlists/:setlistId',
      address: '/setlists/set-1',
      page: <SetlistEditorPage />,
      open: [],
    });
    const field = await screen.findByDisplayValue('Bar');
    fireEvent.change(field, { target: { value: 'Raf' } });
    fireEvent.blur(field);
    await readWrites(stub, 1);
    fireEvent.change(field, { target: { value: 'Raffle' } });
    answer.resolve(jsonResponse({ error: 'change-conflict' }, 409));
    await waitFor(() => expect(readBandRefusals()).toHaveLength(1));
    fireEvent.blur(field);
    const [, second] = await readWrites(stub, 2);
    expect(second?.body).toEqual({ label: 'Raffle', seen: { label: 'Bar' } });
  });

  it('keeps ticked, and in the practice, a song added while its songs are chosen', async () => {
    stub = stubBand({
      ...LISTS,
      '/api/sessions': { sessions: [PRACTICE] },
      '/api/setlists': {
        setlists: [
          {
            ...SETLIST,
            sessionIds: ['practice-1'],
            sessionPlaces: [{ sessionId: 'practice-1', position: 0 }],
          },
        ],
      },
      '/api/setlists/entries': { entries: ENTRIES.slice(0, 1) },
    });
    const client = await openForm({
      path: '/sessions/:sessionId',
      address: '/sessions/practice-1',
      page: <SessionDetailPage />,
      open: ['Choose songs', 'Next'],
    });
    act(() => seedBandList(client, 'setlistEntries', ENTRIES));
    const added = await screen.findByRole('checkbox', { name: /So What/ });
    expect(added).toHaveProperty('checked', true);
    pressSave('Save');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(await readWrites(stub, 0)).toEqual([]);
  });

  it('unlinks the shared setlist its author saw, and leaves the one linked while the songs are chosen', async () => {
    const band = stubBand({
      ...LISTS,
      '/api/sessions': { sessions: [CONCERT, PRACTICE] },
      '/api/setlists': { setlists: [buildSharedSetlist('set-1')] },
    });
    stub = band;
    const client = await openForm({
      path: '/sessions/:sessionId',
      address: '/sessions/practice-1',
      page: <SessionDetailPage />,
      open: ['Choose songs', 'Next'],
    });
    act(() =>
      seedBandList(client, 'setlists', [
        buildSharedSetlist('set-1'),
        buildSharedSetlist('set-since'),
      ]),
    );
    pressSave('Save');
    await waitFor(() => expect(listWrites(band)).toContain(UNLINK_SEEN));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(listWrites(band).filter((write) => write.startsWith('DELETE'))).toEqual([UNLINK_SEEN]);
  });
});
