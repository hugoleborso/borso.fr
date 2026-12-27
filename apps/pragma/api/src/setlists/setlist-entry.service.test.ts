import { beforeEach, describe, expect, it } from 'vitest';
import { createMemberDirectly } from '../../../test/auth-utils';
import { testDatabase, truncateAllTables } from '../../../test/database-utils';
import { createApp } from '../app';
import { songCreateInputSchema } from '../songs/songs.schema';
import { insertSongWithoutNotice } from '../songs/songs.service';
import { listEntries } from './setlist-entry.repository';
import {
  addEntries,
  addEntriesWithoutNotice,
  appendEntry,
  patchEntry,
  removeEntriesAndCompact,
  reorderEntries,
} from './setlist-entry.service';
import { setlistEntryCreateSchema } from './setlists.schema';
import { createSetlist } from './setlists.service';

const GONE_ID = '00000000-0000-4000-8000-000000000000';

async function seedSetlist(titles: readonly string[]) {
  const actor = { memberId: await createMemberDirectly(createApp(), 'Tester'), now: new Date() };
  const created = await createSetlist({ name: 'Set', sessionId: null }, actor);
  if (created.kind !== 'ok') throw new Error('the setlist was refused');
  const songIds: string[] = [];
  for (const title of titles) {
    const written = await insertSongWithoutNotice(
      songCreateInputSchema.parse({ title, status: 'to_play' }),
    );
    if (written.kind !== 'ok') throw new Error('the song was refused');
    songIds.push(written.song.id);
  }
  const setlistId = created.setlist.id;
  const added = await addEntriesWithoutNotice(setlistId, { songIds });
  if (added.kind !== 'ok') throw new Error('the songs were refused');
  return { actor, setlistId, songIds, entryIds: added.entries.map((entry) => entry.id) };
}

async function readOrder(setlistId: string) {
  return (await listEntries(setlistId)).map(({ id, position }) => [id, position]);
}

describe('the entries of a setlist', () => {
  beforeEach(async () => {
    await truncateAllTables(testDatabase());
  });

  it('refuses a song that is gone whichever way it comes in, and writes nothing', async () => {
    const { actor, setlistId, songIds, entryIds } = await seedSetlist(['Alpha']);
    const [entryId = ''] = entryIds;
    const oneSong = setlistEntryCreateSchema.parse({ songId: GONE_ID });
    const outcomes = [
      await appendEntry(setlistId, oneSong, actor),
      await addEntries(setlistId, { songIds: [...songIds, GONE_ID] }, actor),
      await patchEntry(setlistId, entryId, { songId: GONE_ID, notes: 'new' }, actor),
    ];
    expect(outcomes.map((outcome) => outcome.kind)).toStrictEqual([
      'song-not-found',
      'song-not-found',
      'song-not-found',
    ]);
    expect(await listEntries(setlistId)).toMatchObject([
      { id: entryId, songId: songIds[0], notes: '' },
    ]);
  });

  it('removes the entries still there in one call, and closes the gap', async () => {
    const { actor, setlistId, entryIds } = await seedSetlist(['Alpha', 'Bravo', 'Charlie']);
    const [first = '', second = '', third = ''] = entryIds;
    await expect(removeEntriesAndCompact(setlistId, [first, GONE_ID], actor)).resolves.toBe(
      'deleted',
    );
    expect(await readOrder(setlistId)).toStrictEqual([
      [second, 0],
      [third, 1],
    ]);
    await expect(removeEntriesAndCompact(setlistId, [first], actor)).resolves.toBe('not-found');
  });

  it('answers a refusal for a setlist that is gone', async () => {
    const { actor, songIds, entryIds } = await seedSetlist(['Alpha']);
    const [entryId = ''] = entryIds;
    await expect(addEntries(GONE_ID, { songIds }, actor)).resolves.toStrictEqual({
      kind: 'not-found',
    });
    await expect(removeEntriesAndCompact(GONE_ID, [entryId], actor)).resolves.toBe('not-found');
    await expect(reorderEntries(GONE_ID, { entryIds: [entryId] }, actor)).resolves.toStrictEqual({
      kind: 'not-found',
    });
    await expect(patchEntry(GONE_ID, entryId, { notes: 'x' }, actor)).resolves.toStrictEqual({
      kind: 'not-found',
    });
  });
});
