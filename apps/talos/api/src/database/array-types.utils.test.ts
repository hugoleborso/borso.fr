import { describe, expect, it } from 'vitest';
import { ARRAY_TYPES } from './array-types.utils';

// @FollowsBlueprint test-pure-unit
describe('the array types both clients read', () => {
  it.each([
    [ARRAY_TYPES.textArray, [1003, 1009, 1014, 1015, 2951], '{1,b}', ['1', 'b']],
    [ARRAY_TYPES.numberArray, [1005, 1007, 1021, 1022, 1028], '{1,NaN}', [1, null]],
    [ARRAY_TYPES.wholeNumberArray, [1016], '{1,9007199254740993}', [1, '9007199254740993']],
    [ARRAY_TYPES.booleanArray, [1000], '{t,f}', [true, false]],
    [ARRAY_TYPES.jsonArray, [199, 3807], '{"{}",1}', [{}, 1]],
  ])('reads the arrays of %o', (type, oids, text, elements) => {
    expect(type.from).toEqual(oids);
    expect(type.parse(text)).toEqual(elements);
  });
});
