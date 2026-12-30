import { describe, expect, it } from 'vitest';
import { describeServiceSearch, selectServiceQuery } from './music-service-search.core';

// @FollowsBlueprint test-pure-unit
describe('selectServiceQuery', () => {
  it('asks the music service only for a title worth searching, with the network', () => {
    expect(selectServiceQuery(true, true, 'Get Lucky')).toBe('Get Lucky');
    expect(selectServiceQuery(true, false, 'Get Lucky')).toBe('');
    expect(selectServiceQuery(false, true, 'Get Lucky')).toBe('');
  });
});

describe('describeServiceSearch', () => {
  const HIT = { deezerTrackId: '1' };

  it('lists the tracks found', () => {
    expect(describeServiceSearch({ isSearching: true, isOnline: true, hits: [HIT] })).toEqual({
      hits: [HIT],
      hasHits: true,
      isCutOff: false,
      isListed: true,
    });
  });

  it.each([undefined, []])('draws no list when nothing came back: %j', (hits) => {
    expect(describeServiceSearch({ isSearching: true, isOnline: true, hits })).toEqual({
      hits: [],
      hasHits: false,
      isCutOff: false,
      isListed: false,
    });
  });

  it('keeps the list drawn without the network, to say why it is empty', () => {
    expect(describeServiceSearch({ isSearching: true, isOnline: false, hits: undefined })).toEqual({
      hits: [],
      hasHits: false,
      isCutOff: true,
      isListed: true,
    });
  });

  it('drops the tracks of an earlier search once a track is picked', () => {
    expect(describeServiceSearch({ isSearching: false, isOnline: false, hits: [HIT] })).toEqual({
      hits: [],
      hasHits: false,
      isCutOff: false,
      isListed: false,
    });
  });
});
