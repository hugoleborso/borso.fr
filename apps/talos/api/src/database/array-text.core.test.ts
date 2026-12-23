import { describe, expect, it } from 'vitest';
import { parseArrayText } from './array-text.core';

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
});
