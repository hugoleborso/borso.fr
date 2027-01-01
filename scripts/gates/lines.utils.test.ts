import { describe, expect, it } from 'vitest';
import { countLineAt, listFileMentions, numberLines, removeQuotedText } from './lines.utils.ts';

describe('numberLines', () => {
  it('counts from one', () => {
    expect(numberLines('a\nb')).toStrictEqual([
      { line: 1, text: 'a' },
      { line: 2, text: 'b' },
    ]);
  });
});

describe('removeQuotedText', () => {
  it('drops every code span and quotation, and keeps the rest', () => {
    expect(removeQuotedText('a `bc` d `` e "fg" h “ij” k `l` m')).toBe('a  d  e  h  k  m');
  });
});

describe('countLineAt', () => {
  it('is the line that holds the offset', () => {
    expect(countLineAt('a\nb\nc', 0)).toBe(1);
    expect(countLineAt('a\nb\nc', 4)).toBe(3);
  });
});

describe('listFileMentions', () => {
  it('names what the pattern captures, with its file and its line', () => {
    expect(listFileMentions('a.sh', 'x\nrun one, run two', /run (\w+)/gu)).toStrictEqual([
      { at: 'a.sh:2', file: 'a.sh', named: 'one' },
      { at: 'a.sh:2', file: 'a.sh', named: 'two' },
    ]);
  });

  it('names an empty text when the pattern captures nothing', () => {
    expect(listFileMentions('a.sh', 'run', /run(x)?/gu)).toStrictEqual([
      { at: 'a.sh:1', file: 'a.sh', named: '' },
    ]);
  });
});
