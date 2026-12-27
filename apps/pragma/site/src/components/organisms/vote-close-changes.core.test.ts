import { describe, expect, it } from 'vitest';
import { indexRows } from '../../lib/found-row.utils';
import { listChangesSince } from './vote-close-changes.core';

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
  listChangesSince(REFUSED, held, SONGS_BY_ID, 'Break');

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

  it.each([
    ['Tuning', 'Tuning'],
    ['', 'Break'],
  ])('names a break renamed to "%s" by the name it has now', (label, title) => {
    expect(listSince([NAIMA, { ...PAUSE, label }, SO_WHAT])).toEqual([
      { title, key: 'voting.changedSince.name' },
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
