import { describe, expect, it } from 'vitest';
import {
  listChangedFields,
  nameTextSeen,
  pickFields,
  readTypedText,
  selectTypedFields,
  replaceOpened,
} from './form-values.utils';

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

describe('selectTypedFields', () => {
  it('keeps each field typed over since the form opened, and drops the others', () => {
    const typed = selectTypedFields({ title: 'One More Time', artist: 'Daft Punk' }, VALUES);
    expect(typed).toEqual({ title: 'One More Time' });
  });

  it('takes a list or a record as untouched when it holds the same values', () => {
    const opened = { tags: ['live'], friends: { ada: 2 } };
    expect(selectTypedFields({ tags: ['live'], friends: { ada: 3 } }, opened)).toEqual({
      friends: { ada: 3 },
    });
  });

  it('keeps a field emptied since, and a field the opening did not hold', () => {
    expect(selectTypedFields({ title: null, artist: 'Air' }, { title: 'Sexy Boy' })).toEqual({
      title: null,
      artist: 'Air',
    });
  });
});

describe('pickFields', () => {
  it('keeps the values of the named fields alone', () => {
    expect(pickFields(VALUES, { title: 'any', unknown: 'any' })).toEqual({ title: 'Get Lucky' });
  });
});

describe('replaceOpened', () => {
  it('moves on from the opening it was asked for, and leaves a later one alone', () => {
    const opened = { title: 'Strings' };
    const sent = { title: 'Picks' };
    expect(replaceOpened(opened, opened, sent)).toBe(sent);
    expect(replaceOpened(null, opened, sent)).toBeNull();
    const later = { title: 'Strings' };
    expect(replaceOpened(later, opened, sent)).toBe(later);
  });
});

describe('readTypedText', () => {
  it('reads a blank text as none and drops the outer spaces of a written one', () => {
    expect(readTypedText('   ')).toBeNull();
    expect(readTypedText('  Venez nombreux\n')).toBe('Venez nombreux');
  });
});

describe('nameTextSeen', () => {
  it('names an empty field as it is stored, none or an empty text', () => {
    expect(nameTextSeen('', null)).toBeNull();
    expect(nameTextSeen('', '')).toBe('');
    expect(nameTextSeen('', 'Am')).toBeNull();
  });

  it('names a shown text as it is, whatever is stored since', () => {
    expect(nameTextSeen('Am', 'Am')).toBe('Am');
    expect(nameTextSeen('Am', 'Dm')).toBe('Am');
  });
});
