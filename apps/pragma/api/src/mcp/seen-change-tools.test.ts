import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import {
  type AssistantBand,
  callTool,
  prepareAssistantBand,
  seedInstrument,
  useAssistantToolSuite,
} from '../../../test/mcp-utils';

const CONCERT_DATE = '2099-03-01T19:00:00.000Z';
const idSchema = z.looseObject({ id: z.guid() });

interface ToolCase {
  readonly tool: string;
  readonly open: (band: AssistantBand) => Promise<Record<string, unknown>>;
  readonly seen: Record<string, unknown>;
  readonly ada: Record<string, unknown>;
  readonly bob: Record<string, unknown>;
  readonly conflicting: readonly string[];
}

async function openSetlistOfTwo({ assistant }: AssistantBand) {
  await callTool(assistant, 'save_song', { title: 'Creep', status: 'idea' });
  await callTool(assistant, 'save_song', { title: 'Karma Police', status: 'idea' });
  const songs = ['Creep', 'Karma Police'];
  const created = await callTool(assistant, 'save_setlist', { name: 'Friday', songs });
  return idSchema.parse(created.body).id;
}

const TOOL_CASES: readonly ToolCase[] = [
  {
    tool: 'save_song',
    open: async ({ assistant }) => {
      await callTool(assistant, 'save_song', { title: 'Creep', status: 'idea', artist: 'Volt' });
      return { song: 'Creep' };
    },
    seen: { artist: 'Volt' },
    ada: { artist: 'Ohm' },
    bob: { artist: 'Amp' },
    conflicting: ['artist'],
  },
  {
    tool: 'save_song',
    open: async (band) => {
      await seedInstrument(band.hugo, { name: 'Bass', family: 'harmonic' });
      await seedInstrument(band.hugo, { name: 'Drums', family: 'percussive' });
      await seedInstrument(band.hugo, { name: 'Keys', family: 'harmonic' });
      const song = { title: 'Creep', status: 'idea', defaultLineup: { Hugo: 'Bass' } };
      await callTool(band.assistant, 'save_song', song);
      return { song: 'Creep' };
    },
    seen: { defaultLineup: { Hugo: 'Bass' } },
    ada: { defaultLineup: { Hugo: 'Drums' } },
    bob: { defaultLineup: { Hugo: 'Keys' } },
    conflicting: ['defaultLineup'],
  },
  {
    tool: 'save_task',
    open: async ({ assistant }) => {
      await callTool(assistant, 'save_task', { title: 'Rent a van', assignee: 'me' });
      return { task: 'Rent a van' };
    },
    seen: { assignee: 'Hugo' },
    ada: { assignee: null },
    bob: { assignee: 'Léa' },
    conflicting: ['assigneeId'],
  },
  {
    tool: 'save_bar',
    open: async ({ assistant }) => {
      const bar = { name: 'Le Truskel', status: 'lead', notes: 'Call them' };
      await callTool(assistant, 'save_bar', bar);
      return { bar: 'Le Truskel' };
    },
    seen: { notes: 'Call them' },
    ada: { notes: 'Call on Monday' },
    bob: { notes: 'Call on Friday' },
    conflicting: ['notes'],
  },
  {
    tool: 'save_session',
    open: async ({ assistant }) => {
      const concert = { kind: 'concert', date: CONCERT_DATE, venue: 'Le Truskel', capacity: 80 };
      await callTool(assistant, 'save_session', concert);
      return { session: 'next-concert' };
    },
    seen: { venue: 'Le Truskel' },
    ada: { venue: 'Supersonic' },
    bob: { venue: 'Pop In' },
    conflicting: ['venue'],
  },
  {
    tool: 'save_gear_item',
    open: async ({ assistant }) => {
      const concert = { kind: 'concert', date: CONCERT_DATE, venue: 'Le Truskel', capacity: 80 };
      await callTool(assistant, 'save_session', concert);
      const cable = { session: 'next-concert', label: 'Cable', holder: 'me' };
      await callTool(assistant, 'save_gear_item', cable);
      return { session: 'next-concert', item: 'Cable' };
    },
    seen: { holder: 'Hugo' },
    ada: { holder: 'venue' },
    bob: { holder: null },
    conflicting: ['status'],
  },
  {
    tool: 'save_improvement',
    open: async ({ assistant }) => {
      await callTool(assistant, 'save_improvement', { title: 'Theme' });
      return { improvement: 'Theme' };
    },
    seen: { status: 'idea' },
    ada: { status: 'planned' },
    bob: { status: 'declined' },
    conflicting: ['status'],
  },
  {
    tool: 'save_setlist',
    open: async (band) => ({ setlist: await openSetlistOfTwo(band) }),
    seen: { name: 'Friday' },
    ada: { name: 'Saturday' },
    bob: { name: 'Sunday' },
    conflicting: ['name'],
  },
  {
    tool: 'save_setlist_break',
    open: async (band) => {
      const setlist = await openSetlistOfTwo(band);
      const pause = { setlist, after: 'Creep', label: 'Pause' };
      const added = await callTool(band.assistant, 'save_setlist_break', pause);
      return { setlist, break: z.object({ breakId: z.guid() }).parse(added.body).breakId };
    },
    seen: { label: 'Pause' },
    ada: { label: 'Intermission' },
    bob: { label: 'Tuning' },
    conflicting: ['label'],
  },
  {
    tool: 'update_setlist_entry',
    open: async (band) => ({ setlist: await openSetlistOfTwo(band), entry: 'Creep' }),
    seen: { capo: null },
    ada: { capo: 2 },
    bob: { capo: 4 },
    conflicting: ['capo'],
  },
  {
    tool: 'update_me',
    open: async () => await Promise.resolve({}),
    seen: { phone: null },
    ada: { phone: '0601' },
    bob: { phone: '0602' },
    conflicting: ['phone'],
  },
  {
    tool: 'set_song_mastery',
    open: async (band) => {
      await seedInstrument(band.hugo, { name: 'Bass', family: 'harmonic' });
      await callTool(band.assistant, 'save_song', { title: 'Creep', status: 'idea' });
      const key = { song: 'Creep', member: 'Hugo', instrument: 'Bass' };
      await callTool(band.assistant, 'set_song_mastery', { ...key, score: 3 });
      return key;
    },
    seen: { score: 3 },
    ada: { score: 7 },
    bob: { score: 9 },
    conflicting: ['score'],
  },
  {
    tool: 'reorder_setlist',
    open: async (band) => {
      const setlist = await openSetlistOfTwo(band);
      await callTool(band.assistant, 'save_song', { title: 'Lucky', status: 'idea' });
      await callTool(band.assistant, 'add_setlist_entries', { setlist, songs: ['Lucky'] });
      return { setlist, entryIdsSeen: ['Creep', 'Karma Police', 'Lucky'] };
    },
    seen: {},
    ada: { order: ['Karma Police', 'Creep', 'Lucky'] },
    bob: { order: ['Lucky', 'Karma Police', 'Creep'] },
    conflicting: ['order'],
  },
];

const ARRIVALS = TOOL_CASES.flatMap((toolCase) => [
  { ...toolCase, arriving: 'Ada then Bob', isAdaFirst: true },
  { ...toolCase, arriving: 'Bob then Ada', isAdaFirst: false },
]);

// @FollowsBlueprint test-back-e2e
describe('the tools that change a row an assistant read (back-e2e)', () => {
  useAssistantToolSuite();

  it.each(ARRIVALS)(
    '$tool refuses the later of two changes of $conflicting typed over what both read, $arriving',
    async ({ tool, open, seen, ada, bob, conflicting, isAdaFirst }) => {
      const [first, second] = isAdaFirst ? [ada, bob] : [bob, ada];
      const band = await prepareAssistantBand();
      const row = await open(band);
      const read = Object.keys(seen).length === 0 ? {} : { seen };

      const earlier = await callTool(band.assistant, tool, { ...row, ...first, ...read });
      const later = await callTool(band.assistant, tool, { ...row, ...second, ...read });
      const sameAsStored = await callTool(band.assistant, tool, { ...row, ...first, ...read });
      const { entryIdsSeen: _order, ...unseenRow } = row;
      const unseen = await callTool(band.assistant, tool, { ...unseenRow, ...second });

      expect(earlier).toMatchObject({ isError: false });
      expect(later).toEqual({
        isError: true,
        body: { error: 'change-conflict', fields: conflicting },
      });
      expect(sameAsStored).toMatchObject({ isError: false });
      expect(unseen).toMatchObject({ isError: false });
    },
  );

  it('keeps the instrument an assistant gave a member and the one given meanwhile', async () => {
    const band = await prepareAssistantBand();
    for (const name of ['Bass', 'Drums', 'Keys']) {
      await seedInstrument(band.hugo, { name, family: 'other' });
    }
    const assign = async (instruments: readonly string[], instrumentsSeen?: readonly string[]) =>
      await callTool(band.assistant, 'set_member_instruments', {
        member: 'Hugo',
        instruments,
        instrumentsSeen,
      });
    await assign(['Bass']);
    await assign(['Bass', 'Drums'], ['Bass']);

    const later = await assign(['Bass', 'Keys'], ['Bass']);
    const members = await callTool(band.assistant, 'list_members');

    expect(later.isError).toBe(false);
    expect(JSON.stringify(members.body)).toContain('"instruments":["Bass","Drums","Keys"]');
  });
});
