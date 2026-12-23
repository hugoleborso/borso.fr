import { describe, expect, it } from 'vitest';
import { encodeNumber, encodeWholeNumber, parseArrayText } from './array-text.core';

const asText = (element: string) => JSON.stringify(element);
const asIs = (element: string) => element;

// @FollowsBlueprint test-pure-unit
describe('parseArrayText', () => {
  it('reads plain, quoted and absent elements', () => {
    expect(parseArrayText('{a,"b, c",NULL,"NULL"}', asText)).toEqual(['a', 'b, c', null, 'NULL']);
  });

  it('reads an empty array', () => {
    expect(parseArrayText('{}', asText)).toEqual([]);
  });

  it('keeps the quotes, backslashes, braces and line breaks a quoted element holds', () => {
    expect(parseArrayText('{"say \\"hi\\"","c:\\\\new","{x}","two\nlines",""}', asText)).toEqual([
      'say "hi"',
      'c:\\new',
      '{x}',
      'two\nlines',
      '',
    ]);
  });

  it('reads nested arrays', () => {
    expect(parseArrayText('{{1,2},{3,4}}', asIs)).toEqual([
      [1, 2],
      [3, 4],
    ]);
  });

  it('reads json elements as the values they hold', () => {
    expect(parseArrayText('{"{\\"a\\": \\"x\\\\ny\\"}",3}', asIs)).toEqual([{ a: 'x\ny' }, 3]);
  });

  it('reads an array with explicit bounds one level deeper, as postgres.js does', () => {
    expect(parseArrayText('[0:1]={1,2}', asIs)).toEqual([[1, 2]]);
    expect(parseArrayText('[0:1][2:3]={{1,2},{3,4}}', asIs)).toEqual([
      [
        [1, 2],
        [3, 4],
      ],
    ]);
  });

  it('keeps an element that looks like bounds', () => {
    expect(parseArrayText('{[0:1]=,"[0:1]="}', asText)).toEqual(['[0:1]=', '[0:1]=']);
  });
});

describe('the numbers of an array', () => {
  it('reads what JSON cannot write as null, as a lone number is answered', () => {
    expect(parseArrayText('{NaN,Infinity,-Infinity,1.5,1e+20}', encodeNumber)).toEqual([
      null,
      null,
      null,
      1.5,
      1e20,
    ]);
  });

  it('keeps every digit of a whole number JavaScript would round', () => {
    expect(parseArrayText('{5,9007199254740993}', encodeWholeNumber)).toEqual([
      5,
      '9007199254740993',
    ]);
  });
});
