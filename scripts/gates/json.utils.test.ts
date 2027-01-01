import { describe, expect, it } from 'vitest';
import { readObject } from './json.utils.ts';

describe('readObject', () => {
  it.each([[null], [undefined], ['text'], [1]])('reads %j as an object with no key', (value) => {
    expect(readObject(value)).toStrictEqual({});
  });

  it('gives an object back', () => {
    expect(readObject({ a: 1 })).toStrictEqual({ a: 1 });
  });
});
