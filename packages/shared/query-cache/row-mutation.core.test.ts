import { describe, expect, it } from 'vitest';
import { isAboutRow } from './row-mutation.core';

// @FollowsBlueprint test-pure-unit
describe('isAboutRow', () => {
  it.each([
    ['the same slug beside another field', { slug: 'alice', loop: 1 }, { slug: 'alice' }, true],
    ['another slug', { slug: 'alice' }, { slug: 'bruno' }, false],
    ['one field of two', { slug: 'alice', loop: 1 }, { slug: 'alice', loop: 2 }, false],
    ['a bare identifier', 'alice', 'alice', true],
    ['another bare identifier', 'alice', 'bruno', false],
    ['nothing sent yet', undefined, { slug: 'alice' }, false],
    ['a field sent empty', null, { slug: 'alice' }, false],
    ['a bare row asked of an object', { slug: 'alice' }, 'alice', false],
    [
      'the slug of the whole row that was sent',
      { runner: { slug: 'alice', laps: 1 } },
      { runner: { slug: 'alice' } },
      true,
    ],
    [
      'the slug of another whole row',
      { runner: { slug: 'alice' } },
      { runner: { slug: 'bruno' } },
      false,
    ],
    ['no row', { slug: 'alice' }, null, false],
    ['an empty identifier asked of an object', { slug: 'alice' }, '', false],
  ])('answers for %s', (_case, variables, row, answer) => {
    expect(isAboutRow(variables, row)).toBe(answer);
  });
});
