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
});
