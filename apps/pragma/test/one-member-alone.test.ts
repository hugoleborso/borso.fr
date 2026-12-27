// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { eq } from 'drizzle-orm';
import { createElement, type JSX } from 'react';
import { Link, MemoryRouter, Route, Routes } from 'react-router-dom';
import { setTimeout } from 'node:timers/promises';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { barUpdateSchema } from '@api/bars/bars.schema';
import { compositionRenameSchema } from '@api/compositions/compositions.schema';
import { announcementPatchSchema } from '@api/concert-registrations/concert-registrations.schema';
import { gearItemUpdateSchema } from '@api/gear-items/gear-items.schema';
import { improvementUpdateSchema } from '@api/improvements/improvements.schema';
import { inspirationUpdateSchema } from '@api/inspirations/inspirations.schema';
import { updateInstrumentSchema } from '@api/instruments/instruments.schema';
import { masteryDefaultRowSchema, masteryOverrideRowSchema } from '@api/mastery/mastery.schema';
import { memberContactSchema, memberTable, updateMemberSchema } from '@api/members/members.schema';
import { outreachTemplateSaveSchema, outreachTemplateTable } from '@api/outreach/outreach.schema';
import {
  concertUpdateSchema,
  practiceUpdateSchema,
  sessionTable,
} from '@api/sessions/sessions.schema';
import {
  setlistBreakUpdateSchema,
  setlistEntryTable,
  setlistEntryUpdateSchema,
  setlistRenameSchema,
  setlistVoteStatusSchema,
} from '@api/setlists/setlists.schema';
import { sketchClipMoveSchema, sketchLaneRenameSchema } from '@api/sketches/sketches.schema';
import { songUpdateInputSchema } from '@api/songs/songs.schema';
import { takeCommentUpdateSchema } from '@api/takes/takes.schema';
import { taskUpdateSchema } from '@api/tasks/tasks.schema';
import { transitionCommentBodySchema } from '@api/transitions/transitions.schema';
import '@borso/shared/build/jsdom-missing-apis';
import '@site/i18n/i18n.setup';
import { ContactDetailsCard } from '@site/components/organisms/ContactDetailsCard';
import { TasksPage } from '@site/routes/band/TasksPage';
import { BarsPage } from '@site/routes/bars/BarsPage';
import { SongEditPage } from '@site/routes/catalog/SongEditPage';
import { SketchPage } from '@site/routes/compos/SketchPage';
import { ImprovementsPage } from '@site/routes/improvements/ImprovementsPage';
import { InspirationsPage } from '@site/routes/inspirations/InspirationsPage';
import { InstrumentsPage } from '@site/routes/instruments/InstrumentsPage';
import { MembersPage } from '@site/routes/members/MembersPage';
import { SessionDetailPage } from '@site/routes/sessions/SessionDetailPage';
import { SessionGearPage } from '@site/routes/sessions/SessionGearPage';
import { SetlistsPage } from '@site/routes/setlists/SetlistsPage';
import { SetlistEditorPage } from '@site/routes/setlists/SetlistEditorPage';
import { SetlistVotePage } from '@site/routes/setlists/SetlistVotePage';
import { type AuthenticatedApp, buildAuthenticatedApp, jsonRequest } from './auth-utils';
import { testDatabase, truncateAllTables } from './database-utils';
import { openPhone } from './phone-utils';

const ANSWER_TIMEOUT_MS = 10_000;
const WAIT = { timeout: ANSWER_TIMEOUT_MS } as const;
const ID = {
  bar: '00000000-0000-4000-8000-000000000001',
  task: '00000000-0000-4000-8000-000000000002',
  improvement: '00000000-0000-4000-8000-000000000003',
  inspiration: '00000000-0000-4000-8000-000000000004',
  instrument: '00000000-0000-4000-8000-000000000005',
  concert: '00000000-0000-4000-8000-000000000006',
  gear: '00000000-0000-4000-8000-000000000007',
  setlist: '00000000-0000-4000-8000-000000000008',
  first: '00000000-0000-4000-8000-000000000009',
  second: '00000000-0000-4000-8000-00000000000a',
  entry: '00000000-0000-4000-8000-00000000000b',
  composition: '00000000-0000-4000-8000-00000000000c',
  lane: '00000000-0000-4000-8000-00000000000d',
  practice: '00000000-0000-4000-8000-00000000000e',
  organ: '00000000-0000-4000-8000-00000000000f',
  harp: '00000000-0000-4000-8000-000000000010',
  staged: '00000000-0000-4000-8000-000000000011',
  mic: '00000000-0000-4000-8000-000000000012',
  otherLane: '00000000-0000-4000-8000-000000000014',
  clip: '00000000-0000-4000-8000-000000000015',
  loading: '00000000-0000-4000-8000-000000000013',
} as const;
const listNeverFilled = (assigneeId: string): readonly (readonly [string, object])[] => [
  ['/api/bars', { id: ID.bar, name: 'Le Zinc', status: 'lead' }],
  ['/api/tasks', { id: ID.task, title: 'Strings', assigneeId }],
  ['/api/improvements', { id: ID.improvement, title: 'Dark mode' }],
  [
    '/api/inspirations',
    {
      id: ID.inspiration,
      youtubeVideoId: 'dQw4w9WgXcQ',
      title: 'Call Me Maybe',
      artist: '',
      deezerTrackId: null,
      deezerAlbumId: null,
      startSeconds: 52,
      endSeconds: 64,
      note: '',
    },
  ],
  ['/api/instruments', { id: ID.instrument, name: 'Bass', family: 'harmonic' }],
  ['/api/instruments', { id: ID.organ, name: 'Organ', family: 'other' }],
  ['/api/instruments', { id: ID.harp, name: 'Harp', family: 'other' }],
  [
    '/api/sessions',
    {
      id: ID.concert,
      kind: 'concert',
      date: '2099-12-20T20:00:00.000Z',
      venue: 'La Java',
      capacity: 80,
    },
  ],
  ['/api/sessions', { id: ID.practice, kind: 'practice', date: '2099-12-01T20:00:00.000Z' }],
  [`/api/gear-items/${ID.concert}`, { id: ID.gear, label: 'Amp' }],
  ['/api/tasks', { id: ID.loading, title: 'Load in', assigneeId, sessionId: ID.concert }],
  [
    '/api/sessions',
    {
      id: ID.staged,
      kind: 'concert',
      date: '2099-12-22T20:00:00.000Z',
      venue: 'Pop In',
      capacity: 80,
    },
  ],
  [`/api/gear-items/${ID.staged}`, { id: ID.mic, label: 'Mic', stageObject: 'guitar-amp-mic' }],
  ['/api/setlists', { id: ID.setlist }],
  [
    '/api/songs',
    {
      id: ID.first,
      title: 'Naima',
      status: 'idea',
      spotifyTrackId: 'the stored track',
      charts: [{ kind: 'chordpro', instrumentIds: [], label: null, text: '[Am]' }],
    },
  ],
  [
    '/api/songs',
    {
      id: ID.second,
      title: 'So What',
      status: 'idea',
      defaultLineup: { [assigneeId]: [ID.instrument] },
    },
  ],
  [`/api/setlists/${ID.setlist}/entries`, { id: ID.entry, songId: ID.first }],
  [`/api/setlists/${ID.setlist}/entries`, { songId: ID.second }],
  ['/api/compositions', { id: ID.composition, title: 'New 7' }],
  [`/api/sketches/${ID.composition}/lanes`, { id: ID.lane, name: 'Drums', position: 0 }],
  [`/api/sketches/${ID.composition}/lanes`, { id: ID.otherLane, name: 'Voices', position: 1 }],
  [
    `/api/sketches/${ID.composition}/clips`,
    { id: ID.clip, laneId: ID.lane, inspirationId: ID.inspiration, offsetSeconds: 0 },
  ],
];

interface Screen {
  readonly path: string;
  readonly address: string;
  readonly page: () => JSX.Element;
  readonly open: readonly (string | RegExp)[];
  readonly save: string;
}

const CHANGE_BY_FORM = {
  announcement: announcementPatchSchema,
  bar: barUpdateSchema,
  break: setlistBreakUpdateSchema,
  clip: sketchClipMoveSchema,
  composition: compositionRenameSchema,
  concert: concertUpdateSchema,
  contact: memberContactSchema,
  entry: setlistEntryUpdateSchema,
  gear: gearItemUpdateSchema,
  improvement: improvementUpdateSchema,
  inspiration: inspirationUpdateSchema,
  instrument: updateInstrumentSchema,
  lane: sketchLaneRenameSchema,
  mastery: masteryDefaultRowSchema,
  member: updateMemberSchema,
  message: outreachTemplateSaveSchema,
  practice: practiceUpdateSchema,
  setlist: setlistRenameSchema,
  song: songUpdateInputSchema,
  songMastery: masteryOverrideRowSchema,
  takeComment: takeCommentUpdateSchema,
  task: taskUpdateSchema,
  transition: transitionCommentBodySchema,
  vote: setlistVoteStatusSchema,
} as const;

type Form = keyof typeof CHANGE_BY_FORM;
type SentField = {
  [
    Name in Form
  ]: `${Name}.${Exclude<keyof (typeof CHANGE_BY_FORM)[Name]['shape'], 'seen'> & string}`;
}[Form];
type Typed = readonly [string, string, string];
type Row = readonly [sends: SentField | readonly SentField[], typed: Typed, then?: Follow];
type Follow = (typed: string) => string | RegExp;

interface TypedField extends Screen {
  readonly form: string;
  readonly field: string;
  readonly sends: readonly SentField[];
  readonly typed: Typed;
  readonly follow: Follow | undefined;
}

const SENT_BY_NO_ROW = {
  'announcement.posterS3Key': 'a file, held by the poster tests of two-members.test.ts',
  'break.label': 'held by "renames a break three times" below',
  'clip.laneId': 'held by "moves a clip three times" below',
  'clip.offsetSeconds': 'held by "moves a clip three times" below',
  'concert.date': 'no form changes the date of a session',
  'concert.kind': 'no form changes the kind of a session',
  'entry.songId': 'no form changes the song of an entry',
  'gear.model': 'no form changes the model of an item',
  'gear.note': 'no form changes the note of an item',
  'gear.placement': 'no form changes the placement of an item',
  'instrument.position': 'the order of the list, held by instruments.controller.test.ts',
  'mastery.instrumentId': 'held by "scores an instrument three times" below',
  'mastery.memberId': 'held by "scores an instrument three times" below',
  'mastery.score': 'held by "scores an instrument three times" below',
  'member.avatarS3Key': 'no form changes the picture of a member',
  'member.email': 'the form of the contact details sends it, as contact.email',
  'member.phone': 'the form of the contact details sends it, as contact.phone',
  'practice.date': 'no form changes the date of a session',
  'practice.kind': 'no form changes the kind of a session',
  'practice.origin': 'no form changes where a practice came from',
  'song.sourceTracks': 'a list merged by its own names, held by songs.controller.test.ts',
  'song.sourceTracksSeen': 'the names the list above is merged by',
  'song.tags': 'no form changes the tags of a song',
  'songMastery.instrumentId': 'no screen scores a member on one song',
  'songMastery.memberId': 'no screen scores a member on one song',
  'songMastery.score': 'no screen scores a member on one song',
  'songMastery.songId': 'no screen scores a member on one song',
  'takeComment.atSeconds': 'no screen changes a comment, it is added or deleted',
  'takeComment.body': 'no screen changes a comment, it is added or deleted',
  'vote.status': 'held by "opens a vote nobody ever opened" below',
  'vote.targetSongCount': 'held by "opens a vote nobody ever opened" below',
} as const satisfies Partial<Record<SentField, string>>;

const TEXTS = [' Une première fois ', 'Une deuxième\u00A0', 'Une troisième'] as const;
const KEYS = ['Am', ' Dm ', 'E'] as const;
const NUMBERS = ['7', '08', '9'] as const;

function screenOf(
  path: string,
  page: () => JSX.Element,
  open: readonly (string | RegExp)[] = [],
  { address = path, save = 'Save' }: { address?: string; save?: string } = {},
): Screen {
  return { path, address, page, open, save };
}

function describeFields(
  what: string,
  opened: Screen,
  fields: Readonly<Record<string, Row>>,
): TypedField[] {
  return Object.entries(fields).map(([field, [sends, typed, follow]]) => {
    const form = `${what}, ${field}`;
    return { ...opened, form, field, sends: [sends].flat(), typed, follow };
  });
}

const SETLIST_PATH = '/setlists/:setlistId';
const SETLIST_ADDRESS = `/setlists/${ID.setlist}`;
const SESSION_PATH = '/sessions/:sessionId';
const GEAR_PATH = '/sessions/:sessionId/gear';
const STAGED_ADDRESS = `/sessions/${ID.staged}/gear`;
const SONG_PATH = '/catalog/:songId/edit';
const setlistEditor = () => createElement(SetlistEditorPage);
const sessionDetail = () => createElement(SessionDetailPage);
const sessionGear = () => createElement(SessionGearPage);
const songEdit = () => createElement(SongEditPage);

const songSection = (section: string, open: Screen['open'] = []) =>
  screenOf(SONG_PATH, songEdit, open, { address: `/catalog/${ID.first}/edit?section=${section}` });
const findHit: Follow = (typed) => new RegExp(`Album of ${typed}`);

const FIELDS: readonly TypedField[] = [
  ...describeFields(
    'a task',
    screenOf('/tasks', () => createElement(TasksPage), [/^(Strings|Une )/]),
    {
      Title: ['task.title', TEXTS],
      Notes: ['task.notes', TEXTS],
      Status: ['task.status', ['in progress', 'to do', 'in progress']],
      Song: ['task.songId', ['Naima', 'So What', 'No song']],
      Session: ['task.sessionId', ['La Java', 'No session', 'La Java']],
      'Due date': ['task.dueDate', ['2099-01-02', '2099-01-03', '2099-01-04']],
    },
  ),
  ...describeFields(
    'a task of a session',
    screenOf(SESSION_PATH, sessionDetail, ['Load in'], {
      address: `/sessions/${ID.concert}?view=tasks`,
    }),
    { Assignee: ['task.assigneeId', ['Unclaimed', 'Anna', 'Unclaimed']] },
  ),
  ...describeFields(
    'a bar',
    screenOf('/bars', () => createElement(BarsPage), [/Le Zinc|Une /]),
    {
      Name: ['bar.name', TEXTS],
      City: ['bar.city', TEXTS],
      Capacity: ['bar.capacity', NUMBERS],
      Notes: ['bar.notes', TEXTS],
      Contact: ['bar.contactName', TEXTS],
      Phone: ['bar.contactPhone', ['06', ' 07 ', '08']],
      Email: ['bar.contactEmail', ['a@x.org', 'b@x.org', 'c@x.org']],
      Status: ['bar.status', ['Contacted', 'Booked', 'Lead']],
      Owner: ['bar.ownerMemberId', ['Anna', 'Unassigned', 'Anna']],
      'Concert mood': ['bar.concertMood', ['Small, chill', 'Mid-size gig', 'Big, ticketed']],
      'Support available': ['bar.availableSupport', ['PA system', 'Lights', 'Sound engineer']],
    },
  ),
  ...describeFields(
    'an improvement',
    screenOf('/improvements', () => createElement(ImprovementsPage), [/^(Dark mode|Une )/]),
    {
      Title: ['improvement.title', TEXTS],
      Details: ['improvement.details', TEXTS],
      Kind: ['improvement.kind', ['Bug', 'Idea', 'Bug']],
      Status: ['improvement.status', ['planned', 'building', 'idea']],
    },
  ),
  ...describeFields(
    'an inspiration',
    screenOf('/inspirations', () => createElement(InspirationsPage), [/Edit/]),
    {
      Note: ['inspiration.note', TEXTS],
      Title: ['inspiration.title', TEXTS],
      Artist: ['inspiration.artist', TEXTS],
      'Start (seconds)': ['inspiration.startSeconds', ['50', '51', '49']],
      'End (seconds)': ['inspiration.endSeconds', ['65', '66', '67']],
      'YouTube link': [
        'inspiration.youtubeVideoId',
        [
          'https://youtu.be/AAAAAAAAAAA',
          'https://youtu.be/BBBBBBBBBBB',
          'https://youtu.be/CCCCCCCCCCC',
        ],
      ],
    },
  ),
  ...describeFields(
    'a picked inspiration',
    screenOf('/inspirations', () => createElement(InspirationsPage), [/Edit/]),
    {
      Title: [
        ['inspiration.deezerTrackId', 'inspiration.deezerAlbumId'],
        ['Giant', 'Spain', 'Footprints'],
        (typed) => new RegExp(`Artist of ${typed}`),
      ],
    },
  ),
  ...describeFields(
    'an instrument',
    screenOf('/instruments', () => createElement(InstrumentsPage), [/Bass|Une /]),
    {
      Name: ['instrument.name', TEXTS],
      Icon: ['instrument.icon', ['Choir', 'Brass', 'Strings']],
      Family: ['instrument.family', ['vocal', 'percussive', 'other']],
    },
  ),
  ...describeFields(
    'a member',
    screenOf('/members', () => createElement(MembersPage), [/Anna|Une /]),
    {
      'First name': ['member.firstName', TEXTS],
      Color: ['member.color', ['#112233', '#223344', '#334455']],
    },
  ),
  ...describeFields(
    'a gear item',
    screenOf(GEAR_PATH, sessionGear, [/^Edit /], {
      address: `/sessions/${ID.concert}/gear`,
    }),
    {
      Item: ['gear.label', TEXTS],
      Holder: [
        ['gear.status', 'gear.memberId'],
        ['Anna has it', 'Asked of the venue', 'To find'],
      ],
    },
  ),
  ...describeFields(
    'a gear item on the stage',
    screenOf(GEAR_PATH, sessionGear, [/^(Show Mic|Edit)$/, 'Edit'], { address: STAGED_ADDRESS }),
    { Channel: ['gear.stageObject', ['Guitar vocal mic', 'Lead vocal mic', 'Guitar amp mic']] },
  ),
  ...describeFields(
    'the details of a concert',
    screenOf(SESSION_PATH, sessionDetail, ['Edit'], {
      address: `/sessions/${ID.concert}?view=details`,
    }),
    {
      Venue: ['concert.venue', TEXTS],
      Capacity: ['concert.capacity', NUMBERS],
      'Expected friends count — Anna': ['concert.friendsCountPerMember', NUMBERS],
    },
  ),
  ...describeFields(
    'the announcement of a concert',
    screenOf(SESSION_PATH, sessionDetail, ['Prize and message'], {
      address: `/sessions/${ID.concert}?view=public`,
    }),
    {
      'Public message': ['announcement.message', TEXTS],
      'Prize to win': ['announcement.prizeLabel', TEXTS],
      'Prize icon': ['announcement.prizeIcon', ['Gift', 'Ticket', 'T-shirt']],
    },
  ),
  ...describeFields(
    'a setlist',
    screenOf(SETLIST_PATH, setlistEditor, ['More actions', 'Rename'], { address: SETLIST_ADDRESS }),
    { Rename: ['setlist.name', TEXTS] },
  ),
  ...describeFields(
    'a song in a setlist',
    screenOf(SETLIST_PATH, setlistEditor, ['Naima'], { address: SETLIST_ADDRESS, save: 'Close' }),
    {
      Notes: ['entry.notes', TEXTS],
      Key: ['entry.keyOverride', KEYS],
      Capo: ['entry.capo', NUMBERS],
    },
  ),
  ...describeFields(
    'two songs in a row',
    screenOf(SETLIST_PATH, setlistEditor, [/ransition/], { address: SETLIST_ADDRESS }),
    { 'Transition comment': ['transition.comment', TEXTS] },
  ),
  ...describeFields(
    'a composition',
    screenOf('/compos/:compositionId/sketch', () => createElement(SketchPage), ['Rename'], {
      address: `/compos/${ID.composition}/sketch`,
    }),
    { Title: ['composition.title', TEXTS] },
  ),
  ...describeFields(
    'a lane',
    screenOf('/compos/:compositionId/sketch', () => createElement(SketchPage), [/Drums|Une /], {
      address: `/compos/${ID.composition}/sketch`,
    }),
    { 'Lane name': ['lane.name', TEXTS] },
  ),
  ...describeFields(
    'the contact details',
    screenOf('/account', () => createElement(ContactDetailsCard)),
    {
      Phone: ['contact.phone', ['0600 ', '0699', ' 0700']],
      Email: ['contact.email', ['a@x.org', ' b@x.org ', 'c@x.org']],
    },
  ),
  ...describeFields(
    'the message to the bars',
    screenOf('/bars', () => createElement(BarsPage), ['Outreach message'], {
      save: 'Save the message',
    }),
    { 'Outreach message': ['message.body', ['Hello\n', 'Hello you ', 'Hello again']] },
  ),
  ...describeFields('a song', songSection('identity'), {
    Title: ['song.title', TEXTS],
    Artist: ['song.artist', TEXTS],
    Status: ['song.status', ['To play', 'Rehearsed', 'Concert ready']],
    Origin: ['song.origin', ['original', 'cover', 'original']],
    'Search a song': [
      [
        'song.album',
        'song.deezerTrackId',
        'song.deezerAlbumId',
        'song.spotifyTrackId',
        'song.durationSeconds',
        'song.isrcs',
      ],
      ['Giant', 'Spain', 'Footprints'],
      findHit,
    ],
  }),
  ...describeFields('the links of a song', songSection('links'), {
    'https://…': [
      'song.links',
      ['https://one.example', 'https://two.example', 'https://three.example'],
      () => 'Add',
    ],
  }),
  ...describeFields('the music of a song', songSection('music'), {
    'Key — start': ['song.tonalityStart', KEYS],
    'Key — end': ['song.tonalityEnd', KEYS],
    'Base energy': ['song.baseEnergy', ['ArrowRight', 'ArrowRight', 'ArrowRight']],
  }),
  ...describeFields('the chords of a song', songSection('chords'), {
    'Chords and lyrics': ['song.charts', ['[Am] One', '[Dm] Two', '[E] Three']],
  }),
  ...describeFields('the notes of a song', songSection('notes'), {
    Structure: ['song.structureNotes', TEXTS],
    Gimmicks: ['song.gimmickNotes', TEXTS],
    'Free comments': ['song.notes', TEXTS],
  }),
  ...describeFields('the line-up of a song', songSection('lineup'), {
    Instruments: ['song.defaultLineup', ['Bass', 'Organ', 'Harp']],
  }),
];

const FIELDS_SAVED_AT_ONCE: readonly TypedField[] = [
  ...describeFields(
    'a song in a setlist',
    screenOf(SETLIST_PATH, setlistEditor, ['So What'], { address: SETLIST_ADDRESS }),
    { Energy: ['entry.energy', ['ArrowRight', 'ArrowRight', 'ArrowRight']] },
  ),
  ...describeFields(
    'the line-up of a song in a setlist',
    screenOf(SETLIST_PATH, setlistEditor, ['So What', 'Lineup'], { address: SETLIST_ADDRESS }),
    { Instruments: ['entry.lineupOverride', ['Organ', 'Organ', 'Organ']] },
  ),
  ...describeFields(
    'a gear item',
    screenOf(GEAR_PATH, sessionGear, [], { address: STAGED_ADDRESS }),
    { Installed: ['gear.isInstalled', ['Mic: installed', 'Mic: installed', 'Mic: installed']] },
  ),
  ...describeFields(
    'a practice',
    screenOf(SESSION_PATH, sessionDetail, [], {
      address: `/sessions/${ID.practice}?view=details`,
    }),
    { 'Prepared concert': ['practice.preparedConcertId', ['La Java', '—', 'La Java']] },
  ),
];

const NONE = { answered: [], told: [] };
const COME_BACK = 'Come back to the page';

const isTextField = (element: HTMLElement) => element.matches('input, textarea, select');

function readShown() {
  const sheet = screen.queryAllByRole('dialog').at(-1);
  return sheet === undefined ? screen : within(sheet);
}

function findField(label: string): HTMLElement | undefined {
  const shown = readShown();
  return [
    ...shown.queryAllByLabelText(label),
    ...shown.queryAllByLabelText((text) => text.startsWith(label)),
    ...shown.queryAllByPlaceholderText(label),
  ].find(isTextField);
}

function findChoice(name: string): HTMLElement | undefined {
  const shown = readShown();
  return (['radio', 'checkbox', 'button'] as const)
    .flatMap((role) => shown.queryAllByRole(role, { name }))
    .at(0);
}

const findSlider = (name: string) => readShown().queryByRole('slider', { name });

const isFieldShown = ({ field, typed: [first] }: TypedField) =>
  [findField(field), findSlider(field) ?? undefined, findChoice(first)].some(
    (found) => found !== undefined,
  );

function findOffered(name: string | RegExp): HTMLElement | undefined {
  return [readShown(), screen]
    .flatMap((shown) => [
      ...shown.queryAllByRole('button', { name }),
      ...shown.queryAllByRole('menuitem', { name }),
      ...shown.queryAllByText(name),
    ])
    .at(0);
}

async function press(name: string | RegExp): Promise<void> {
  await waitFor(() => expect(findOffered(name)).toBeDefined(), WAIT);
  fireEvent.click(findOffered(name) ?? document.body);
}

function pressSave(name: string): void {
  fireEvent.click(readShown().getAllByRole('button', { name }).at(0) ?? document.body);
}

function type(field: string, text: string): void {
  const shown = findField(field);
  if (shown instanceof HTMLSelectElement) {
    const option = [...shown.options].find((each) => each.text.includes(text));
    fireEvent.change(shown, { target: { value: option?.value } });
    return;
  }
  fireEvent.input(shown ?? document.body, { target: { value: text } });
}

const isChosen = (choice: HTMLElement) =>
  choice.getAttribute('aria-pressed') === 'true' ||
  (choice instanceof HTMLInputElement && choice.checked);

async function fill({ field, follow, typed }: TypedField, text: string): Promise<void> {
  const slider = findSlider(field);
  if (slider !== null) {
    fireEvent.keyDown(slider, { key: text });
    return;
  }
  const shown = findField(field);
  if (shown === undefined) {
    const choice = findChoice(text) ?? document.body;
    const isToggle = typed.every((each) => each === text);
    if (isToggle || !isChosen(choice)) fireEvent.click(choice);
    return;
  }
  const isTyped = isTextField(shown) && Reflect.get(shown, 'value') === text;
  if (isTyped) return;
  type(field, text);
  if (follow !== undefined) await press(follow(text));
}

async function reach(typed: TypedField): Promise<void> {
  const isLeft = screen.queryByText(COME_BACK) !== null;
  if (isLeft) await press(COME_BACK);
  if (!isFieldShown(typed)) for (const name of typed.open) await press(name);
  await waitFor(() => expect(isFieldShown(typed)).toBe(true), WAIT);
}

const SETTLING_MS = 20;
const LANE_HEIGHT = 50;
const CLIP_WIDTH = 96;
const PIXELS_PER_SECOND = 8;

function layOutSketch(): void {
  HTMLElement.prototype.scrollIntoView = vi.fn();
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
    this: HTMLElement,
  ) {
    const lane = this.closest('[data-lane-id]');
    if (lane === null) return new DOMRect(0, 0, 1000, 2 * LANE_HEIGHT);
    const top = [...document.querySelectorAll('[data-lane-id]')].indexOf(lane) * LANE_HEIGHT;
    const { offsetSeconds } = this.dataset;
    return offsetSeconds === undefined
      ? new DOMRect(0, top, 1000, LANE_HEIGHT)
      : new DOMRect(Number(offsetSeconds) * PIXELS_PER_SECOND, top, CLIP_WIDTH, LANE_HEIGHT);
  });
}

const findClip = () => document.querySelector<HTMLElement>('[data-clip-id]') ?? document.body;

async function moveClip(arrows: readonly string[]): Promise<void> {
  await waitFor(() => expect(findClip()).not.toBe(document.body), WAIT);
  findClip().focus();
  for (const code of ['Space', ...arrows, 'Space']) {
    fireEvent.keyDown(findClip(), { code });
    await act(async () => await setTimeout(SETTLING_MS));
  }
}

const listNames = ({ sends }: TypedField) => sends.map((sent) => sent.split('.').at(-1));

const buildDeezerTrack = (title: string) => ({
  id: title.length * 1000,
  title,
  duration: 200 + title.length,
  isrc: `ISRC${title}`,
  artist: { name: `Artist of ${title}` },
  album: { id: title.length, title: `Album of ${title}` },
});

function answerDeezer(): void {
  const ask = globalThis.fetch;
  globalThis.fetch = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input), 'http://phone.test');
    if (url.hostname !== 'api.deezer.com') return await ask(input, init);
    return Response.json({ data: [buildDeezerTrack(url.searchParams.get('q') ?? '')] });
  };
}

describe('the fields one member fills', () => {
  it('holds every field a form may send in a row, or says why no row sends it', () => {
    const held = [
      ...[...FIELDS, ...FIELDS_SAVED_AT_ONCE].flatMap(({ sends }) => sends),
      ...Object.keys(SENT_BY_NO_ROW),
    ];
    const accepted = Object.entries(CHANGE_BY_FORM).flatMap(([form, { shape }]) =>
      Object.keys(shape)
        .filter((field) => field !== 'seen')
        .map((field) => `${form}.${field}`),
    );
    expect(accepted.toSorted()).toEqual(held.toSorted());
  });
});

// @FollowsBlueprint test-back-e2e
describe('one member alone, who is never refused against their own change (back-e2e)', () => {
  const originalFetch = globalThis.fetch;
  let anna: AuthenticatedApp;
  let phone: Awaited<ReturnType<typeof openPhone>>;

  beforeEach(async () => {
    localStorage.clear();
    await truncateAllTables(testDatabase());
    anna = await buildAuthenticatedApp('Anna');
    for (const [path, body] of listNeverFilled(anna.memberId)) {
      const { app, cookieHeader } = anna;
      const created = await jsonRequest(app, path, { method: 'POST', body, cookieHeader });
      if (created.status !== 201) throw new Error(`${path} answered ${String(created.status)}`);
    }
  });

  afterEach(async () => {
    cleanup();
    await phone.whenAllAnswered();
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  async function show(
    { path, address, page }: Screen,
    then?: Pick<Screen, 'path' | 'page'>,
  ): Promise<void> {
    phone = await openPhone(anna);
    answerDeezer();
    const shown = createElement(Route, { path, element: page() });
    const left = createElement(Route, {
      path: '*',
      element: createElement(Link, { to: address }, COME_BACK),
    });
    const next = then && createElement(Route, { path: then.path, element: then.page() });
    const routes = createElement(Routes, null, shown, next, left);
    render(createElement(MemoryRouter, { initialEntries: [address] }, routes), {
      wrapper: phone.wrapper,
    });
  }

  async function readRefusedOf(count: number) {
    await waitFor(() => expect(phone.answered).toHaveLength(count), WAIT);
    const answered = phone.answered.filter(({ status }) => status !== 200);
    return { answered, told: phone.refusals() };
  }

  const listSentFields = () =>
    phone.answered.flatMap(({ body }) =>
      Object.keys(z.record(z.string(), z.unknown()).parse(JSON.parse(body))),
    );

  it.each(FIELDS_SAVED_AT_ONCE)(
    'saves at once, twice while a save is on its way: $form',
    async (typed) => {
      await show(typed);
      const [first, second, third] = typed.typed;
      await reach(typed);
      await fill(typed, first);
      expect(await readRefusedOf(1)).toEqual(NONE);
      const answer = phone.holdWrites();
      await fill(typed, second);
      await waitFor(() => expect(phone.received).toHaveLength(2), WAIT);
      await fill(typed, third);
      answer();
      expect(await readRefusedOf(3)).toEqual(NONE);
      expect(listSentFields()).toEqual(expect.arrayContaining(listNames(typed)));
    },
  );

  it.each(FIELDS)('saves three times, each once the last is answered: $form', async (typed) => {
    await show(typed);
    for (const [index, text] of typed.typed.entries()) {
      await reach(typed);
      await fill(typed, text);
      pressSave(typed.save);
      expect(await readRefusedOf(index + 1)).toEqual(NONE);
    }
    expect(listSentFields()).toEqual(expect.arrayContaining(listNames(typed)));
  });

  it.each(FIELDS)('saves what is typed while the last save is on its way: $form', async (typed) => {
    await show(typed);
    const [first, second, third] = typed.typed;
    await reach(typed);
    await fill(typed, first);
    const answer = phone.holdWrites();
    pressSave(typed.save);
    await waitFor(() => expect(phone.received).toHaveLength(1), WAIT);
    await reach(typed);
    await fill(typed, second);
    answer();
    expect(await readRefusedOf(1)).toEqual(NONE);
    await reach(typed);
    await fill(typed, second);
    pressSave(typed.save);
    expect(await readRefusedOf(2)).toEqual(NONE);
    await reach(typed);
    await fill(typed, third);
    pressSave(typed.save);
    expect(await readRefusedOf(3)).toEqual(NONE);
  });

  function buildField(form: string, typed: string): TypedField {
    const field = FIELDS.find((candidate) => candidate.form === form);
    if (field === undefined) throw new Error(`no field ${form}`);
    return { ...field, typed: [typed, `${typed} 2`, `${typed} 3`] };
  }

  const concertRow = eq(sessionTable.id, ID.concert);
  const storeConcert = async (row: Partial<typeof sessionTable.$inferInsert>) =>
    await testDatabase().update(sessionTable).set(row).where(concertRow);

  it.each([
    {
      stored: 'an empty phone',
      form: 'the contact details, Phone',
      typed: '0600',
      store: async () => await testDatabase().update(memberTable).set({ phone: '' }),
    },
    {
      stored: 'an empty key',
      form: 'a song in a setlist, Key',
      typed: 'Am',
      store: async () => await testDatabase().update(setlistEntryTable).set({ keyOverride: '' }),
    },
    {
      stored: 'an empty message to the visitors',
      form: 'the announcement of a concert, Public message',
      typed: 'Come early',
      store: async () => await storeConcert({ publicMessage: '' }),
    },
    {
      stored: 'a message to the visitors with an outer space',
      form: 'the announcement of a concert, Public message',
      typed: 'Come early',
      store: async () => await storeConcert({ publicMessage: 'Free entry\n' }),
    },
    {
      stored: 'no capacity and no friends count',
      form: 'the details of a concert, Capacity',
      typed: '9',
      store: async () => await storeConcert({ capacity: null, friendsCountPerMember: null }),
    },
    {
      stored: 'an empty message to the bars',
      form: 'the message to the bars, Outreach message',
      typed: 'Hello',
      store: async () =>
        await testDatabase().insert(outreachTemplateTable).values({ id: 1, body: '' }),
    },
  ])('saves over $stored', async ({ form, typed, store }) => {
    const opened = buildField(form, typed);
    await store();
    await show(opened);
    await reach(opened);
    await fill(opened, typed);
    pressSave(opened.save);
    expect(await readRefusedOf(1)).toEqual(NONE);
  });

  it('renames a break three times, the second time with an outer space', async () => {
    const { app, cookieHeader } = anna;
    const body = { afterEntryId: ID.entry };
    const path = `/api/setlists/${ID.setlist}/breaks`;
    await jsonRequest(app, path, { method: 'POST', body, cookieHeader });
    await show(screenOf(SETLIST_PATH, setlistEditor, [], { address: SETLIST_ADDRESS }));
    for (const [index, label] of TEXTS.entries()) {
      await waitFor(() => expect(findField('Break label')).toBeDefined(), WAIT);
      type('Break label', label);
      fireEvent.blur(findField('Break label') ?? document.body);
      expect(await readRefusedOf(index + 1)).toEqual(NONE);
    }
  });

  it('scores an instrument three times, twice while a save is on its way', async () => {
    const score = async (label: string, text: string) => {
      await waitFor(() => expect(findField(label)).toBeDefined(), WAIT);
      const field = findField(label) ?? document.body;
      act(() => field.focus());
      fireEvent.input(field, { target: { value: text } });
      act(() => field.blur());
    };
    await show(
      screenOf('/members', () => createElement(MembersPage), [], {
        address: '/members?view=mastery',
      }),
    );
    await score('Anna Bass', '5');
    expect(await readRefusedOf(1)).toEqual(NONE);
    const answer = phone.holdWrites();
    await score('Anna Bass', '6');
    await waitFor(() => expect(phone.received).toHaveLength(2), WAIT);
    await score('Anna Bass', '7');
    answer();
    expect(await readRefusedOf(3)).toEqual(NONE);
    const scored = { memberId: anna.memberId, instrumentId: ID.instrument };
    expect(phone.answered.map(({ body }): unknown => JSON.parse(body))).toMatchObject([
      { ...scored, score: 5 },
      { ...scored, score: 6 },
      { ...scored, score: 7 },
    ]);
  });

  it('moves a clip three times, twice while a save is on its way', async () => {
    layOutSketch();
    await show(
      screenOf('/compos/:compositionId/sketch', () => createElement(SketchPage), [], {
        address: `/compos/${ID.composition}/sketch`,
      }),
    );
    await moveClip(['ArrowRight', 'ArrowDown', 'ArrowDown']);
    expect(await readRefusedOf(1)).toEqual(NONE);
    const answer = phone.holdWrites();
    await moveClip(['ArrowRight']);
    await waitFor(() => expect(phone.received).toHaveLength(2), WAIT);
    await moveClip(['ArrowUp', 'ArrowUp']);
    answer();
    expect(await readRefusedOf(3)).toEqual(NONE);
    expect(phone.answered.map(({ body }): unknown => JSON.parse(body))).toMatchObject([
      { laneId: ID.otherLane, offsetSeconds: 3 },
      { offsetSeconds: 6 },
      { laneId: ID.lane },
    ]);
  });

  const votePage = screenOf('/setlists/:setlistId/vote', () => createElement(SetlistVotePage), [], {
    address: `${SETLIST_ADDRESS}/vote`,
  });

  it('opens a vote nobody ever opened, applies two numbers, then closes it', async () => {
    await show(votePage);
    await press('Open a vote');
    expect(await readRefusedOf(1)).toEqual(NONE);
    await press('Results');
    for (const [index, count] of ['12', '14'].entries()) {
      await waitFor(() => expect(findField('How many songs?')).toBeDefined(), WAIT);
      type('How many songs?', count);
      pressSave('Apply');
      expect(await readRefusedOf(index + 2)).toEqual(NONE);
    }
    pressSave('Close the vote');
    expect(await readRefusedOf(4)).toEqual(NONE);
  });

  it('closes a vote whose number of songs was never set', async () => {
    await show(votePage);
    await press('Open a vote');
    expect(await readRefusedOf(1)).toEqual(NONE);
    await press('Close the vote');
    expect(await readRefusedOf(2)).toEqual(NONE);
  });

  it('opens a vote from the page of a setlist nobody ever voted on', async () => {
    await show(screenOf(SETLIST_PATH, setlistEditor, [], { address: SETLIST_ADDRESS }));
    await press('More actions');
    await press(/vote/i);
    expect(await readRefusedOf(1)).toEqual(NONE);
  });

  it('creates a setlist, then opens its vote from the menu', async () => {
    const editor = screenOf(SETLIST_PATH, setlistEditor);
    await show(
      screenOf('/setlists', () => createElement(SetlistsPage)),
      editor,
    );
    await press('New setlist');
    await waitFor(() => expect(findField('Name')).toBeDefined(), WAIT);
    pressSave('Create');
    await waitFor(() => expect(phone.answered).toHaveLength(1), WAIT);
    await press('More actions');
    await press(/vote/i);
    await waitFor(() => expect(phone.answered).toHaveLength(2), WAIT);
    expect(phone.answered.map(({ status }) => status)).toEqual([201, 200]);
    expect(phone.refusals()).toEqual([]);
  });

  it('renames a setlist nobody ever voted on, then opens its vote from the menu', async () => {
    const renaming = buildField('a setlist, Rename', 'Saturday');
    await show(renaming);
    await reach(renaming);
    await fill(renaming, 'Saturday');
    pressSave(renaming.save);
    expect(await readRefusedOf(1)).toEqual(NONE);
    await press('More actions');
    await press(/vote/i);
    expect(await readRefusedOf(2)).toEqual(NONE);
  });
});
