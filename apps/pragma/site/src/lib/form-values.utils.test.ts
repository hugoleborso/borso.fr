import { describe, expect, it } from 'vitest';
import { listChangedFields } from './form-values.utils';

const TAGS = ['live'];
const VALUES = { title: 'Get Lucky', artist: 'Daft Punk', duration: Number.NaN, tags: TAGS };

// @FollowsBlueprint test-pure-unit
describe('listChangedFields', () => {
  it('names each field whose value is another one, in the order of the values', () => {
    expect(listChangedFields(VALUES, { ...VALUES, title: 'One More Time', tags: [] })).toEqual([
      'title',
      'tags',
    ]);
  });

  it('names no field when every value is the same one', () => {
    expect(listChangedFields(VALUES, { ...VALUES })).toEqual([]);
  });
});
