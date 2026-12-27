// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { eq } from 'drizzle-orm';
import { createElement, type JSX } from 'react';
import { Link, MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { memberTable } from '@api/members/members.schema';
import { outreachTemplateTable } from '@api/outreach/outreach.schema';
import { sessionTable } from '@api/sessions/sessions.schema';
import { setlistEntryTable } from '@api/setlists/setlists.schema';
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
  [`/api/gear-items/${ID.concert}`, { id: ID.gear, label: 'Amp' }],
  ['/api/setlists', { id: ID.setlist }],
  ['/api/songs', { id: ID.first, title: 'Naima', status: 'idea' }],
  ['/api/songs', { id: ID.second, title: 'So What', status: 'idea' }],
  [`/api/setlists/${ID.setlist}/entries`, { id: ID.entry, songId: ID.first }],
  [`/api/setlists/${ID.setlist}/entries`, { songId: ID.second }],
  ['/api/compositions', { id: ID.composition, title: 'New 7' }],
  [`/api/sketches/${ID.composition}/lanes`, { id: ID.lane, name: 'Drums', position: 0 }],
];

interface Screen {
  readonly path: string;
  readonly address: string;
  readonly page: () => JSX.Element;
  readonly open: readonly (string | RegExp)[];
  readonly save: string;
}

interface TypedField extends Screen {
  readonly form: string;
  readonly field: string;
  readonly typed: readonly [string, string, string];
}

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
  fields: Readonly<Record<string, TypedField['typed']>>,
): TypedField[] {
  return Object.entries(fields).map(([field, typed]) => {
    const form = `${what}, ${field}`;
    return { ...opened, form, field, typed };
  });
}

const SETLIST_PATH = '/setlists/:setlistId';
const SETLIST_ADDRESS = `/setlists/${ID.setlist}`;
const SESSION_PATH = '/sessions/:sessionId';
const SONG_PATH = '/catalog/:songId/edit';
const setlistEditor = () => createElement(SetlistEditorPage);
const sessionDetail = () => createElement(SessionDetailPage);
const songEdit = () => createElement(SongEditPage);

const FIELDS: readonly TypedField[] = [
  ...describeFields(
    'a task',
    screenOf('/tasks', () => createElement(TasksPage), [/^(Strings|Une )/]),
    { Title: TEXTS, Notes: TEXTS },
  ),
  ...describeFields(
    'a bar',
    screenOf('/bars', () => createElement(BarsPage), [/Le Zinc|Une /]),
    { Name: TEXTS, City: TEXTS, Capacity: NUMBERS, Notes: TEXTS, Phone: ['06', ' 07 ', '08'] },
  ),
  ...describeFields(
    'an improvement',
    screenOf('/improvements', () => createElement(ImprovementsPage), [/^(Dark mode|Une )/]),
    { Title: TEXTS, Details: TEXTS },
  ),
  ...describeFields(
    'an inspiration',
    screenOf('/inspirations', () => createElement(InspirationsPage), [/Edit/]),
    { Note: TEXTS, Title: TEXTS },
  ),
  ...describeFields(
    'an instrument',
    screenOf('/instruments', () => createElement(InstrumentsPage), [/Bass|Une /]),
    { Name: TEXTS },
  ),
  ...describeFields(
    'a member',
    screenOf('/members', () => createElement(MembersPage), [/Anna|Une /]),
    { 'First name': TEXTS },
  ),
  ...describeFields(
    'a gear item',
    screenOf('/sessions/:sessionId/gear', () => createElement(SessionGearPage), [/^Edit /], {
      address: `/sessions/${ID.concert}/gear`,
    }),
    { Item: TEXTS },
  ),
  ...describeFields(
    'the details of a concert',
    screenOf(SESSION_PATH, sessionDetail, ['Edit'], {
      address: `/sessions/${ID.concert}?view=details`,
    }),
    { Venue: TEXTS, Capacity: NUMBERS },
  ),
  ...describeFields(
    'the announcement of a concert',
    screenOf(SESSION_PATH, sessionDetail, ['Prize and message'], {
      address: `/sessions/${ID.concert}?view=public`,
    }),
    { 'Public message': TEXTS, 'Prize to win': TEXTS },
  ),
  ...describeFields(
    'a setlist',
    screenOf(SETLIST_PATH, setlistEditor, ['More actions', 'Rename'], { address: SETLIST_ADDRESS }),
    { Rename: TEXTS },
  ),
  ...describeFields(
    'a song in a setlist',
    screenOf(SETLIST_PATH, setlistEditor, ['Naima'], { address: SETLIST_ADDRESS, save: 'Close' }),
    { Notes: TEXTS, Key: KEYS, Capo: NUMBERS },
  ),
  ...describeFields(
    'two songs in a row',
    screenOf(SETLIST_PATH, setlistEditor, [/ransition/], { address: SETLIST_ADDRESS }),
    { 'Transition comment': TEXTS },
  ),
  ...describeFields(
    'a composition',
    screenOf('/compos/:compositionId/sketch', () => createElement(SketchPage), ['Rename'], {
      address: `/compos/${ID.composition}/sketch`,
    }),
    { Title: TEXTS },
  ),
  ...describeFields(
    'a lane',
    screenOf('/compos/:compositionId/sketch', () => createElement(SketchPage), [/Drums|Une /], {
      address: `/compos/${ID.composition}/sketch`,
    }),
    { 'Lane name': TEXTS },
  ),
  ...describeFields(
    'the contact details',
    screenOf('/account', () => createElement(ContactDetailsCard)),
    { Phone: ['0600 ', '0699', ' 0700'], Email: ['a@x.org', ' b@x.org ', 'c@x.org'] },
  ),
  ...describeFields(
    'the message to the bars',
    screenOf('/bars', () => createElement(BarsPage), ['Outreach message'], {
      save: 'Save the message',
    }),
    { 'Outreach message': ['Hello\n', 'Hello you ', 'Hello again'] },
  ),
  ...describeFields(
    'a song',
    screenOf(SONG_PATH, songEdit, [], {
      address: `/catalog/${ID.first}/edit?section=identity`,
    }),
    { Title: TEXTS, Artist: TEXTS },
  ),
  ...describeFields(
    'the music of a song',
    screenOf(SONG_PATH, songEdit, [], { address: `/catalog/${ID.first}/edit?section=music` }),
    { 'Key — start': KEYS },
  ),
  ...describeFields(
    'the notes of a song',
    screenOf(SONG_PATH, songEdit, [], { address: `/catalog/${ID.first}/edit?section=notes` }),
    { Structure: TEXTS },
  ),
];

const NONE = { answered: [], told: [] };
const COME_BACK = 'Come back to the page';

const isTextField = (element: HTMLElement) => element.matches('input, textarea');

function findField(label: string): HTMLElement | undefined {
  const sheet = screen.queryAllByRole('dialog').at(-1);
  const shown = sheet === undefined ? screen : within(sheet);
  return shown.queryAllByLabelText(label).find(isTextField);
}

function findOffered(name: string | RegExp): HTMLElement | undefined {
  return [
    ...screen.queryAllByRole('button', { name }),
    ...screen.queryAllByRole('menuitem', { name }),
    ...screen.queryAllByText(name),
  ].at(0);
}

async function press(name: string | RegExp): Promise<void> {
  await waitFor(() => expect(findOffered(name)).toBeDefined(), WAIT);
  fireEvent.click(findOffered(name) ?? document.body);
}

function pressSave(name: string): void {
  const sheet = screen.queryAllByRole('dialog').at(-1);
  const buttons = (sheet === undefined ? screen : within(sheet)).getAllByRole('button', { name });
  fireEvent.click(buttons.at(0) ?? document.body);
}

function type(field: string, text: string): void {
  fireEvent.input(findField(field) ?? document.body, { target: { value: text } });
}

async function reach({ field, open }: TypedField): Promise<void> {
  const isLeft = screen.queryByText(COME_BACK) !== null;
  if (isLeft) await press(COME_BACK);
  if (findField(field) === undefined) for (const name of open) await press(name);
  await waitFor(() => expect(findField(field)).toBeDefined(), WAIT);
}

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

  async function show({ path, address, page }: Screen): Promise<void> {
    phone = await openPhone(anna);
    const shown = createElement(Route, { path, element: page() });
    const left = createElement(Route, {
      path: '*',
      element: createElement(Link, { to: address }, COME_BACK),
    });
    const routes = createElement(Routes, null, shown, left);
    render(createElement(MemoryRouter, { initialEntries: [address] }, routes), {
      wrapper: phone.wrapper,
    });
  }

  async function readRefusedOf(count: number) {
    await waitFor(() => expect(phone.answered).toHaveLength(count), WAIT);
    const answered = phone.answered.filter(({ status }) => status !== 200);
    return { answered, told: phone.refusals() };
  }

  it.each(FIELDS)('saves three times, each once the last is answered: $form', async (typed) => {
    await show(typed);
    for (const [index, text] of typed.typed.entries()) {
      await reach(typed);
      type(typed.field, text);
      pressSave(typed.save);
      expect(await readRefusedOf(index + 1)).toEqual(NONE);
    }
  });

  it.each(FIELDS)('saves what is typed while the last save is on its way: $form', async (typed) => {
    await show(typed);
    const [first, second, third] = typed.typed;
    await reach(typed);
    type(typed.field, first);
    const answer = phone.holdWrites();
    pressSave(typed.save);
    await waitFor(() => expect(phone.received).toHaveLength(1), WAIT);
    await reach(typed);
    type(typed.field, second);
    answer();
    expect(await readRefusedOf(1)).toEqual(NONE);
    await reach(typed);
    type(typed.field, second);
    pressSave(typed.save);
    expect(await readRefusedOf(2)).toEqual(NONE);
    await reach(typed);
    type(typed.field, third);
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
    type(opened.field, typed);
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
});
