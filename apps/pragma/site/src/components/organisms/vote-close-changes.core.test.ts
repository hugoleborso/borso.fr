import { describe, expect, it } from 'vitest';
import { indexRows } from '../../lib/found-row.utils';
import { describeVoteClosing, listChangesSince } from './vote-close-changes.core';

const SETTINGS = { energy: null, keyOverride: null, capo: null, notes: '', lineupOverride: null };
const NAIMA = { id: 'entry-1', songId: 'naima', ...SETTINGS };
const SO_WHAT = { id: 'entry-2', songId: 'so-what', ...SETTINGS };
const PAUSE = { id: 'break-1', label: 'Bar' };
const REFUSED = [NAIMA, PAUSE, SO_WHAT];
const SONGS_BY_ID = indexRows([
  { id: 'naima', title: 'Naima' },
  { id: 'so-what', title: 'So What' },
]);

const listSince = (held: Parameters<typeof listChangesSince>[1]) =>
  listChangesSince(REFUSED, held, SONGS_BY_ID);

// @FollowsBlueprint test-pure-unit
describe('listChangesSince', () => {
  it.each([
    ['song', { songId: 'so-what' }, 'So What'],
    ['song', { songId: 'gone' }, ''],
    ['energy', { energy: 3 }, 'Naima'],
    ['key', { keyOverride: 'Am' }, 'Naima'],
    ['capo', { capo: 2 }, 'Naima'],
    ['note', { notes: 'Slow' }, 'Naima'],
    ['lineup', { lineupOverride: { anna: ['bass'] } }, 'Naima'],
  ])('names the song whose %s changed to %j', (kind, change, title) => {
    expect(listSince([{ ...NAIMA, ...change }, PAUSE, SO_WHAT])).toEqual([
      { title, key: `voting.changedSince.${kind}` },
    ]);
  });

  it('names a break renamed since by the name it has now', () => {
    expect(listSince([NAIMA, { ...PAUSE, label: 'Tuning' }, SO_WHAT])).toEqual([
      { title: 'Tuning', key: 'voting.changedSince.name' },
    ]);
  });

  it('leaves out what was cleared since, which refuses no close', () => {
    const filled = {
      energy: 3,
      keyOverride: 'Am',
      capo: 2,
      notes: 'Slow',
      lineupOverride: { anna: ['bass'] },
    };
    const refused = [{ ...NAIMA, ...filled }, PAUSE, SO_WHAT];
    const held = [NAIMA, { ...PAUSE, label: '' }, { ...SO_WHAT, notes: 'Loud' }];
    expect(listChangesSince(refused, held, SONGS_BY_ID)).toEqual([
      { title: 'So What', key: 'voting.changedSince.note' },
    ]);
  });

  it('lists every change in the order of the setlist, and the order itself last', () => {
    expect(listSince([{ ...SO_WHAT, notes: 'Slow' }, PAUSE, { ...NAIMA, capo: 2 }])).toEqual([
      { title: 'So What', key: 'voting.changedSince.note' },
      { title: 'Naima', key: 'voting.changedSince.capo' },
      { title: '', key: 'voting.changedSince.order' },
    ]);
  });

  it('says nothing of an item added or removed since, which a close leaves alone', () => {
    const added = { id: 'entry-3', songId: 'naima', ...SETTINGS };
    expect(listSince([added, NAIMA, SO_WHAT])).toEqual([]);
  });
});

describe('describeVoteClosing', () => {
  const CLOSING = {
    keptSongIds: ['a', 'b'],
    addableSongs: [{ id: 'b' }, { id: 'c' }],
    targetSongCount: 2,
    isClosing: false,
  };

  it('offers the songs left out, and closes at the target', () => {
    expect(describeVoteClosing(CLOSING)).toEqual({
      leftOutSongs: [{ id: 'c' }],
      isOverTarget: false,
      isCloseDisabled: false,
    });
  });

  it('says when more songs are kept than the target', () => {
    expect(describeVoteClosing({ ...CLOSING, targetSongCount: 1 }).isOverTarget).toBe(true);
  });

  it('closes on no empty set, nor twice', () => {
    expect(describeVoteClosing({ ...CLOSING, keptSongIds: [] }).isCloseDisabled).toBe(true);
    expect(describeVoteClosing({ ...CLOSING, isClosing: true }).isCloseDisabled).toBe(true);
  });
});
