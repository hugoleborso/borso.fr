import { describe, expect, it } from 'vitest';
import { replaceEntityById } from './optimistic.utils';

// @FollowsBlueprint test-pure-unit
describe('replaceEntityById', () => {
  const entities = [
    { id: 'first', name: 'Le Klub' },
    { id: 'second', name: 'La Cave' },
  ];

  it('rewrites the matching entity and leaves the others untouched', () => {
    const rewritten = replaceEntityById(entities, 'second', (bar) => ({ ...bar, name: 'Le Sous' }));

    expect(rewritten).toStrictEqual([
      { id: 'first', name: 'Le Klub' },
      { id: 'second', name: 'Le Sous' },
    ]);
    expect(rewritten[0]).toBe(entities[0]);
  });

  it('returns an equal list when no entity carries the id', () => {
    const rewritten = replaceEntityById(entities, 'missing', (bar) => ({
      ...bar,
      name: 'Le Sous',
    }));

    expect(rewritten).toStrictEqual(entities);
  });

  it('leaves an empty list empty', () => {
    expect(replaceEntityById([], 'first', (entity) => entity)).toStrictEqual([]);
  });
});
