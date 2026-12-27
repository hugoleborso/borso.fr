import { describe, expect, it } from 'vitest';
import { mergeFields, mergeSettings, type SettingsParts } from './edition-merge.core';

const SEEN = { name: 'Lépin', startsAt: new Date('2027-05-15T05:00:00Z'), seats: 50 };
const RENAMED = { ...SEEN, name: 'Renamed' };
const LATER = { ...SEEN, startsAt: new Date('2027-05-15T06:00:00Z') };

const COL = { id: 'col', name: 'Col', distanceMeters: 2_100 };
const LAC = { id: 'lac', name: 'Lac', distanceMeters: 900 };
const MOVED_COL = { ...COL, distanceMeters: 2_500 };

function settings(change: Partial<SettingsParts<{ seats: number }>> = {}) {
  return { fields: { seats: 50 }, stations: [COL], organiserEmails: ['a@x.fr'], ...change };
}

interface Opening {
  readonly opensAt: Date | null;
}

const buildEmail = (index: number) => `o${index}@x.fr`;
const buildStation = (index: number) => ({
  id: `s${index}`,
  name: `S${index}`,
  distanceMeters: index,
});

const listOf = <Entry>(length: number, build: (index: number) => Entry) =>
  Array.from({ length }, (_, index) => build(index));

// @FollowsBlueprint test-pure-unit
describe('mergeFields', () => {
  it('keeps the field each of two authors changed, in both orders of arrival', () => {
    const both = { ...SEEN, name: 'Renamed', startsAt: LATER.startsAt };
    expect(mergeFields({ seen: SEEN, wanted: RENAMED, saved: LATER })).toEqual({
      merged: both,
      conflicts: [],
    });
    expect(mergeFields({ seen: SEEN, wanted: LATER, saved: RENAMED })).toEqual({
      merged: both,
      conflicts: [],
    });
  });

  it('names each field both changed, and holds what the author wanted beside what was saved', () => {
    const saved = { ...LATER, name: 'Other', seats: 60 };
    const wanted = { ...RENAMED, startsAt: new Date('2027-05-15T07:00:00Z') };
    expect(mergeFields({ seen: SEEN, wanted, saved })).toEqual({
      merged: { ...wanted, seats: 60 },
      conflicts: ['name', 'startsAt'],
    });
  });

  it('reads an instant equal to the one seen as untouched', () => {
    const wanted = { ...SEEN, startsAt: new Date(SEEN.startsAt) };
    expect(mergeFields({ seen: SEEN, wanted, saved: LATER })).toEqual({
      merged: LATER,
      conflicts: [],
    });
  });

  it('reads the same change made twice as no conflict', () => {
    expect(mergeFields({ seen: SEEN, wanted: LATER, saved: { ...LATER } }).conflicts).toEqual([]);
  });

  it('takes a saved instant whose seconds a form cannot show as the one its author saw', () => {
    const saved = { ...SEEN, startsAt: new Date('2027-05-15T05:00:42Z') };
    expect(mergeFields({ seen: SEEN, wanted: LATER, saved })).toEqual({
      merged: LATER,
      conflicts: [],
    });
    expect(mergeFields({ seen: SEEN, wanted: RENAMED, saved }).merged.startsAt).toBe(
      saved.startsAt,
    );
  });

  it('tells an instant set from none', () => {
    const none = { opensAt: null };
    const set = { opensAt: new Date('2027-01-17T11:00:00Z') };
    const other = { opensAt: new Date('2027-01-18T11:00:00Z') };
    expect(mergeFields<Opening>({ seen: none, wanted: set, saved: none })).toEqual({
      merged: set,
      conflicts: [],
    });
    expect(mergeFields<Opening>({ seen: none, wanted: set, saved: other }).conflicts).toEqual([
      'opensAt',
    ]);
  });
});

describe('mergeSettings', () => {
  it('keeps the stations two authors added, in the order of the track', () => {
    const { merged, conflicts } = mergeSettings({
      seen: settings({ stations: [] }),
      wanted: settings({ stations: [COL] }),
      saved: settings({ stations: [LAC] }),
    });
    expect(merged.stations).toEqual([LAC, COL]);
    expect(conflicts).toEqual([]);
  });

  it('keeps a removal beside a change of another station', () => {
    const { merged, conflicts } = mergeSettings({
      seen: settings({ stations: [LAC, COL] }),
      wanted: settings({ stations: [COL] }),
      saved: settings({ stations: [LAC, MOVED_COL] }),
    });
    expect(merged.stations).toEqual([MOVED_COL]);
    expect(conflicts).toEqual([]);
  });

  it.each([
    ['moved by both', [{ ...COL, distanceMeters: 3_000 }], [MOVED_COL]],
    ['renamed by one and moved by the other', [{ ...COL, name: 'Le col' }], [MOVED_COL]],
    ['removed by one and moved by the other', [], [MOVED_COL]],
    ['moved by one and removed by the other', [MOVED_COL], []],
  ])('names a station %s, and holds what the author wanted', (_what, wanted, saved) => {
    const { merged, conflicts } = mergeSettings({
      seen: settings(),
      wanted: settings({ stations: wanted }),
      saved: settings({ stations: saved }),
    });
    expect(merged.stations).toEqual(wanted);
    expect(conflicts).toEqual([{ part: 'stations', stationName: wanted[0]?.name ?? 'Col' }]);
  });

  it('reads one station removed or moved alike by both as no conflict', () => {
    for (const stations of [[], [MOVED_COL]]) {
      const same = settings({ stations });
      expect(mergeSettings({ seen: settings(), wanted: same, saved: same })).toEqual({
        merged: same,
        conflicts: [],
      });
    }
  });

  it('keeps each organiser added or removed by either author, once', () => {
    const { merged, conflicts } = mergeSettings({
      seen: settings({ organiserEmails: ['a@x.fr', 'b@x.fr', 'c@x.fr'] }),
      wanted: settings({ organiserEmails: ['b@x.fr', 'c@x.fr', 'd@x.fr', 'e@x.fr'] }),
      saved: settings({ organiserEmails: ['a@x.fr', 'c@x.fr', 'e@x.fr', 'f@x.fr'] }),
    });
    expect(merged.organiserEmails).toEqual(['c@x.fr', 'e@x.fr', 'f@x.fr', 'd@x.fr']);
    expect(conflicts).toEqual([]);
  });

  it('names the field both changed', () => {
    expect(
      mergeSettings({
        seen: settings(),
        wanted: settings({ fields: { seats: 40 } }),
        saved: settings({ fields: { seats: 60 } }),
      }).conflicts,
    ).toEqual([{ part: 'seats', stationName: null }]);
  });

  it('refuses the list that two additions together push past thirty', () => {
    const full = settings({
      organiserEmails: listOf(30, buildEmail),
      stations: listOf(30, buildStation),
    });
    const seen = settings({
      organiserEmails: listOf(29, buildEmail),
      stations: listOf(29, buildStation),
    });
    expect(mergeSettings({ seen, wanted: full, saved: seen }).conflicts).toEqual([]);
    const wanted = {
      ...seen,
      organiserEmails: [...seen.organiserEmails, 'new@x.fr'],
      stations: [...seen.stations, COL],
    };
    expect(mergeSettings({ seen, wanted, saved: full }).conflicts).toEqual([
      { part: 'stations', stationName: null },
      { part: 'organiserEmails', stationName: null },
    ]);
  });
});
