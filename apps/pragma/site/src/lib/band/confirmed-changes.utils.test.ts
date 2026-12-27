import { describe, expect, it } from 'vitest';
import { countConfirmedChanges, readTaggedUnlessChanged } from './confirmed-changes.utils';

// @FollowsBlueprint test-pure-unit
describe('countConfirmedChanges', () => {
  it('counts each change once', () => {
    const confirmed = countConfirmedChanges();
    expect(confirmed.count()).toBe(0);
    confirmed.add();
    confirmed.add();
    expect(confirmed.count()).toBe(2);
  });
});

// @FollowsBlueprint test-pure-unit
describe('readTaggedUnlessChanged', () => {
  const answer = { etag: 'v1', rows: ['Creep'] };

  it('keeps the tag when no change is confirmed meanwhile', async () => {
    const kept = await readTaggedUnlessChanged(countConfirmedChanges(), async () => answer);
    expect(kept).toBe(answer);
  });

  it('drops the tag of a read during which a change was confirmed', async () => {
    const confirmed = countConfirmedChanges();
    const kept = await readTaggedUnlessChanged(confirmed, async () => {
      confirmed.add();
      return answer;
    });
    expect(kept).toEqual({ etag: null, rows: ['Creep'] });
  });
});
