import { describe, expect, it } from 'vitest';
import { BAND_COLLECTION_NAMES, READ_GROUPS } from './read-group.core';

// @FollowsBlueprint test-pure-unit
describe('READ_GROUPS', () => {
  it('names each collection of the band once', () => {
    expect(new Set(BAND_COLLECTION_NAMES).size).toBe(BAND_COLLECTION_NAMES.length);
  });

  it('says which collection holds what a route answers', () => {
    expect(READ_GROUPS['/api/setlists/:id/entries']).toStrictEqual({
      kind: 'on-the-phone',
      collection: 'setlistEntries',
    });
  });

  it('says why a route is not kept', () => {
    expect(READ_GROUPS['/api/songs/search']).toStrictEqual({
      kind: 'exception',
      reason: 'needs-the-network-now',
    });
    expect(READ_GROUPS['/api/me/passkeys']).toStrictEqual({ kind: 'exception', reason: 'account' });
  });

  it('gives every collection at least one route that fills it', () => {
    const filled = new Set(
      Object.values(READ_GROUPS).flatMap((group) =>
        group.kind === 'on-the-phone' ? [group.collection] : [],
      ),
    );
    expect(BAND_COLLECTION_NAMES.filter((name) => !filled.has(name))).toStrictEqual([]);
  });
});
