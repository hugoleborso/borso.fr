import { SETLIST_NAME_MAX_LENGTH } from '@domain/input-limits.core';
import { getTableConfig } from 'drizzle-orm/pg-core';
import { describe, expect, it } from 'vitest';
import {
  lineupOverrideSchema,
  setlistBySessionParamSchema,
  SETLIST_BATCH_ADD_MAX,
  setlistCreateSchema,
  setlistEntryBatchCreateSchema,
  setlistEntryCreateSchema,
  setlistEntryIdParamSchema,
  setlistEntryUpdateSchema,
  setlistIdParamSchema,
  setlistLinkSchema,
  setlistRenameSchema,
  setlistReorderSchema,
  setlistSpotifyPlaylistSchema,
  setlistSessionParamSchema,
  sessionSetlistTable,
  setlistCloseSchema,
  setlistVoteTable,
  setlistVoteScoreSchema,
  setlistVoteStatusSchema,
} from './setlists.schema';

const ENERGY_FLOOR = 1;
const ENERGY_CEILING = 10;
const CAPO_FLOOR = 0;
const CAPO_CEILING = 11;
const songId = crypto.randomUUID();
const memberId = crypto.randomUUID();
const instrumentId = crypto.randomUUID();

describe('lineupOverrideSchema', () => {
  it('lifts a single instrument id into a list', () => {
    const parseOutcome = lineupOverrideSchema.safeParse({ [memberId]: instrumentId });
    expect(parseOutcome.success && parseOutcome.data[memberId]).toEqual([instrumentId]);
  });

  it('lifts null into an empty list, which is a member sitting out', () => {
    const parseOutcome = lineupOverrideSchema.safeParse({ [memberId]: null });
    expect(parseOutcome.success && parseOutcome.data[memberId]).toEqual([]);
  });

  it('keeps a list as it is', () => {
    const parseOutcome = lineupOverrideSchema.safeParse({ [memberId]: [instrumentId] });
    expect(parseOutcome.success && parseOutcome.data[memberId]).toEqual([instrumentId]);
  });

  it('refuses a value that is none of the three stored shapes', () => {
    expect(lineupOverrideSchema.safeParse({ [memberId]: 3 }).success).toBe(false);
    expect(lineupOverrideSchema.safeParse({ [memberId]: 'guitar' }).success).toBe(false);
  });
});

describe('setlistEntryCreateSchema', () => {
  it('needs only a song, and fills the rest in', () => {
    expect(setlistEntryCreateSchema.parse({ songId })).toMatchObject({
      energy: null,
      lineupOverride: null,
      keyOverride: null,
      capo: null,
      notes: '',
    });
  });

  it('refuses an energy outside the scale', () => {
    for (const energy of [ENERGY_FLOOR - 1, ENERGY_CEILING + 1, 5.5]) {
      expect(setlistEntryCreateSchema.safeParse({ songId, energy }).success).toBe(false);
    }
    expect(setlistEntryCreateSchema.safeParse({ songId, energy: ENERGY_FLOOR }).success).toBe(true);
  });

  it('refuses a capo outside the frets a capo reaches', () => {
    for (const capo of [CAPO_FLOOR - 1, CAPO_CEILING + 1]) {
      expect(setlistEntryCreateSchema.safeParse({ songId, capo }).success).toBe(false);
    }
    expect(setlistEntryCreateSchema.safeParse({ songId, capo: CAPO_CEILING }).success).toBe(true);
  });

  it('refuses a song that is not a uuid', () => {
    expect(setlistEntryCreateSchema.safeParse({ songId: 'song-1' }).success).toBe(false);
  });
});

describe('setlistEntryUpdateSchema', () => {
  it('leaves out every field the patch does not name, defaults included', () => {
    expect(setlistEntryUpdateSchema.parse({ capo: 2 })).toEqual({ capo: 2 });
  });

  it('accepts a patch with nothing in it', () => {
    expect(setlistEntryUpdateSchema.safeParse({}).success).toBe(true);
  });

  it('still applies the create rules to whichever field is present', () => {
    expect(setlistEntryUpdateSchema.safeParse({ energy: 0 }).success).toBe(false);
  });
});

describe('setlistReorderSchema', () => {
  it('needs at least one entry, since reordering nothing is not a reorder', () => {
    expect(setlistReorderSchema.safeParse({ entryIds: [] }).success).toBe(false);
    expect(setlistReorderSchema.safeParse({ entryIds: [crypto.randomUUID()] }).success).toBe(true);
  });

  it('refuses an entry that is not a uuid', () => {
    expect(setlistReorderSchema.safeParse({ entryIds: ['entry-1'] }).success).toBe(false);
  });
});

describe('setlistCreateSchema', () => {
  it('takes a setlist belonging to no session yet, with no name', () => {
    expect(setlistCreateSchema.parse({})).toEqual({ name: '', sessionId: null });
  });

  it('attaches the setlist to the session the caller named', () => {
    const sessionId = crypto.randomUUID();
    expect(setlistCreateSchema.parse({ name: '  Rappel  ', sessionId })).toEqual({
      name: 'Rappel',
      sessionId,
    });
  });

  it('refuses a session that is not a uuid', () => {
    expect(setlistCreateSchema.safeParse({ sessionId: 'session-1' }).success).toBe(false);
  });
});

describe('setlistRenameSchema', () => {
  it('trims the new name', () => {
    expect(setlistRenameSchema.parse({ name: ' Filage ' })).toEqual({ name: 'Filage' });
  });

  it('refuses a missing name, which would erase the current one by accident', () => {
    expect(setlistRenameSchema.safeParse({}).success).toBe(false);
  });
});

describe('setlistSpotifyPlaylistSchema', () => {
  it('takes the name the member sees, trimmed and bounded as a setlist name', () => {
    const longest = 'x'.repeat(SETLIST_NAME_MAX_LENGTH);
    expect(setlistSpotifyPlaylistSchema.parse({ name: ` ${longest} ` })).toEqual({ name: longest });
    expect(setlistSpotifyPlaylistSchema.safeParse({ name: `${longest}x` }).success).toBe(false);
  });

  it('refuses a blank name, which Spotify could not show', () => {
    expect(setlistSpotifyPlaylistSchema.safeParse({ name: '  ' }).success).toBe(false);
  });
});

describe('the identifier schemas', () => {
  it('each accept a uuid and refuse anything else', () => {
    const id = crypto.randomUUID();
    expect(setlistIdParamSchema.safeParse({ id }).success).toBe(true);
    expect(setlistEntryIdParamSchema.safeParse({ id, entryId: id }).success).toBe(true);
    expect(setlistBySessionParamSchema.safeParse({ sessionId: id }).success).toBe(true);
    expect(setlistSessionParamSchema.safeParse({ id, sessionId: id }).success).toBe(true);
    expect(setlistLinkSchema.safeParse({ sessionId: id }).success).toBe(true);
    expect(setlistIdParamSchema.safeParse({ id: 'setlist-1' }).success).toBe(false);
    expect(setlistEntryIdParamSchema.safeParse({ id }).success).toBe(false);
    expect(setlistLinkSchema.safeParse({ sessionId: 'session-1' }).success).toBe(false);
  });
});

describe('the session-setlist link table', () => {
  it('identifies a link by the session and the setlist, so one pair is stored once', () => {
    const [primary] = getTableConfig(sessionSetlistTable).primaryKeys;
    expect(primary?.columns.map((column) => column.name)).toEqual(['session_id', 'setlist_id']);
  });
});

describe('setlist voting schemas', () => {
  it('keys a vote on the setlist, the member and the song', () => {
    const [primary] = getTableConfig(setlistVoteTable).primaryKeys;
    expect(primary?.columns.map((column) => column.name)).toEqual([
      'setlist_id',
      'member_id',
      'song_id',
    ]);
  });

  it('defaults the target song count to null', () => {
    expect(setlistVoteStatusSchema.parse({ status: 'voting' })).toEqual({
      status: 'voting',
      targetSongCount: null,
    });
  });

  it('takes a target song count alone, and refuses a change of nothing', () => {
    expect(setlistVoteStatusSchema.parse({ targetSongCount: 12 })).toEqual({ targetSongCount: 12 });
    expect(setlistVoteStatusSchema.safeParse({}).success).toBe(false);
    expect(setlistVoteStatusSchema.safeParse({ targetSongCount: null }).success).toBe(false);
  });

  it('refuses a status the application does not know', () => {
    expect(setlistVoteStatusSchema.safeParse({ status: 'counting' }).success).toBe(false);
  });

  it('refuses a target song count outside the accepted range', () => {
    expect(
      setlistVoteStatusSchema.safeParse({ status: 'voting', targetSongCount: 0 }).success,
    ).toBe(false);
    expect(
      setlistVoteStatusSchema.safeParse({ status: 'voting', targetSongCount: 61 }).success,
    ).toBe(false);
  });

  it('caps a score at three points and refuses a negative one', () => {
    expect(setlistVoteScoreSchema.safeParse({ points: 3 }).success).toBe(true);
    expect(setlistVoteScoreSchema.safeParse({ points: 4 }).success).toBe(false);
    expect(setlistVoteScoreSchema.safeParse({ points: -1 }).success).toBe(false);
  });

  it('requires at least one song to close a vote', () => {
    expect(setlistCloseSchema.safeParse({ songIds: [] }).success).toBe(false);
    expect(
      setlistCloseSchema.safeParse({ songIds: ['11111111-2222-3333-4444-555555555555'] }).success,
    ).toBe(true);
  });

  it('keeps what a close says its author saw, and refuses an item with no identifier', () => {
    const songIds = ['11111111-2222-3333-4444-555555555555'];
    const itemsSeen = [{ id: songIds[0], notes: 'Slow' }];
    expect(setlistCloseSchema.parse({ songIds, itemsSeen })).toStrictEqual({ songIds, itemsSeen });
    expect(setlistCloseSchema.safeParse({ songIds, itemsSeen: [{ notes: '' }] }).success).toBe(
      false,
    );
  });
});

describe('setlistEntryBatchCreateSchema', () => {
  const pickedSongIds = Array.from({ length: SETLIST_BATCH_ADD_MAX + 1 }, () =>
    crypto.randomUUID(),
  );

  it('takes between one and the batch limit of distinct songs', () => {
    expect(setlistEntryBatchCreateSchema.safeParse({ songIds: [songId] }).success).toBe(true);
    expect(
      setlistEntryBatchCreateSchema.safeParse({
        songIds: pickedSongIds.slice(0, SETLIST_BATCH_ADD_MAX),
      }).success,
    ).toBe(true);
    expect(setlistEntryBatchCreateSchema.safeParse({ songIds: [] }).success).toBe(false);
    expect(setlistEntryBatchCreateSchema.safeParse({ songIds: pickedSongIds }).success).toBe(false);
  });

  it('refuses a list naming one song twice', () => {
    expect(setlistEntryBatchCreateSchema.safeParse({ songIds: [songId, songId] }).success).toBe(
      false,
    );
  });
});
