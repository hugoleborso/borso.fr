import { describe, expect, it } from 'vitest';
import { replaceEntityBySlug, rewriteEntityWithSlug } from './optimistic.utils';

// @FollowsBlueprint test-pure-unit
describe('replaceEntityBySlug', () => {
  const editions = [
    { slug: 'lepin-2025', status: 'finished' },
    { slug: 'lepin-2026', status: 'setup' },
  ];

  it('rewrites the matching entity and leaves its neighbours untouched', () => {
    expect(
      replaceEntityBySlug(editions, 'lepin-2026', (edition) => ({ ...edition, status: 'live' })),
    ).toEqual([
      { slug: 'lepin-2025', status: 'finished' },
      { slug: 'lepin-2026', status: 'live' },
    ]);
  });

  it('returns an equivalent list when no entity matches', () => {
    expect(
      replaceEntityBySlug(editions, 'lepin-2027', () => ({ slug: 'x', status: 'live' })),
    ).toEqual(editions);
  });

  it('returns an empty list for an empty list', () => {
    expect(replaceEntityBySlug([], 'lepin-2026', (edition) => edition)).toEqual([]);
  });
});

describe('rewriteEntityWithSlug', () => {
  const edition = { slug: 'lepin-2027', status: 'setup' };
  const startTheRace = (entity: typeof edition) => ({ ...entity, status: 'live' });

  it('rewrites the entity when its slug matches', () => {
    expect(rewriteEntityWithSlug(edition, 'lepin-2027', startTheRace)).toEqual({
      slug: 'lepin-2027',
      status: 'live',
    });
  });

  it('keeps an entity with another slug as it is', () => {
    expect(rewriteEntityWithSlug(edition, 'lepin-2026', startTheRace)).toBe(edition);
  });

  it('keeps an absent entity absent', () => {
    expect(rewriteEntityWithSlug(null, 'lepin-2027', startTheRace)).toBeNull();
  });
});
