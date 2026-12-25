import { BAND_COLLECTION_NAMES } from '@domain/read-group.core';
import { describe, expect, it } from 'vitest';
import { bandListKey, readBandListName } from './band-lists.core';

// @FollowsBlueprint test-pure-unit
describe('bandListKey', () => {
  it('files each list under the query root that live messages name', () => {
    expect(bandListKey('sketchClips')).toEqual(['sketches', 'sketchClips']);
    expect(bandListKey('transitionNotes')).toEqual(['transition-comments', 'transitionNotes']);
  });

  it('keeps the names that are on the phones, so a change waiting there is still read', () => {
    expect(BAND_COLLECTION_NAMES.map((name) => bandListKey(name).join('/'))).toMatchSnapshot();
  });
});

// @FollowsBlueprint test-pure-unit
describe('readBandListName', () => {
  it('recognises each list of the band', () => {
    const names = BAND_COLLECTION_NAMES.map((name) => readBandListName(bandListKey(name)));
    expect(names).toEqual([...BAND_COLLECTION_NAMES]);
  });

  it.each([[['songs', 'list']], [['songs']], [[]], [['bars', 'songs']]])(
    'leaves every other read alone: %j',
    (queryKey) => {
      expect(readBandListName(queryKey)).toBeNull();
    },
  );
});
