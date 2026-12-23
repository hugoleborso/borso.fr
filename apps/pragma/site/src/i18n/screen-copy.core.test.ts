import { describe, expect, it } from 'vitest';
import { LONG_BY_DESIGN, selectLongCopy } from '../../../../../scripts/pr/copy-length.core';
import en from './en.json';
import fr from './fr.json';

const LONG_UNTIL_THE_SAVE_REWORK = {
  app: 'pragma',
  keyPrefix: 'common.offlineHint',
  because: 'the rework of how pragma saves rewrites this sentence',
} as const;
const REMOVED_KEYS = {
  auth: ['recoverIntro'],
  catalog: ['chartInstrumentsHint', 'commentsTitle'],
  setlist: ['addSongsFooterHint', 'addSongsFromSetlistsHint'],
  takes: ['title'],
  voting: ['howItRunsScore', 'howItRunsClose', 'votingNowHint'],
} as const;
const LONGEST_SHORT_TEXT = [
  { section: 'sessions', key: 'registrationsSearch', length: 22 },
  { section: 'setlist', key: 'addSongsSearch', length: 28 },
  { section: 'bars', key: 'moodChill', length: 17 },
  { section: 'bars', key: 'moodGig', length: 17 },
  { section: 'bars', key: 'moodTicketed', length: 17 },
  { section: 'bars', key: 'moodUnknown', length: 17 },
  { section: 'install', key: 'banner', length: 56 },
] as const;

// @FollowsBlueprint test-pure-unit
describe('the texts pragma ships', () => {
  it.each([
    ['fr', fr],
    ['en', en],
  ])('holds no text over 80 characters in %s', (locale, catalogue) => {
    const change = { path: `apps/pragma/${locale}.json`, before: {}, after: catalogue };
    expect(selectLongCopy(change, [...LONG_BY_DESIGN, LONG_UNTIL_THE_SAVE_REWORK])).toEqual([]);
  });

  it.each([
    ['fr', fr],
    ['en', en],
  ])('no longer carries the sentences no screen needs, in %s', (_, catalogue) => {
    for (const [section, keys] of Object.entries(REMOVED_KEYS)) {
      const texts = new Map(Object.entries(catalogue)).get(section);
      expect(Object.keys(texts ?? {})).not.toEqual([]);
      for (const key of keys) expect(Object.keys(texts ?? {})).not.toContain(key);
    }
  });

  it.each([
    ['fr', fr],
    ['en', en],
  ])(
    'keeps the texts of narrow places short enough to read whole on a phone, in %s',
    (_, catalogue) => {
      for (const { section, key, length } of LONGEST_SHORT_TEXT) {
        const texts = new Map(Object.entries(catalogue)).get(section);
        const text = new Map(Object.entries(texts ?? {})).get(key);
        expect(text).toEqual(expect.any(String));
        expect(String(text).length).toBeLessThanOrEqual(length);
      }
    },
  );
});
