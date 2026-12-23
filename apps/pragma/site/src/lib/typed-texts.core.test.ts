import { describe, expect, it } from 'vitest';
import { listTypedTexts } from './typed-texts.core';

// @FollowsBlueprint test-pure-unit
describe('listTypedTexts', () => {
  it.each(['title', 'name', 'firstName', 'label', 'text', 'body', 'notes', 'comment', 'message'])(
    'finds the words in the field %s',
    (field) => {
      expect(listTypedTexts({ [field]: 'Words' })).toEqual(['Words']);
    },
  );

  it('puts the title first, whatever the order of the fields', () => {
    expect(listTypedTexts({ notes: 'Slow', artist: 'Ada', title: 'Naima' })).toEqual([
      'Naima',
      'Ada',
      'Slow',
    ]);
  });

  it('finds the text of a chart inside its song', () => {
    const song = { title: 'Naima', charts: [{ kind: 'chordpro', text: '[Cm]Ah' }, { s3Key: 'k' }] };
    expect(listTypedTexts(song)).toEqual(['Naima', '[Cm]Ah']);
  });

  it('never shows a password, a token, an identifier or a field it does not know', () => {
    const secrets = {
      password: 'a',
      newPassword: 'b',
      token: 'c',
      address: 'd',
      id: 'e',
      s3Key: 'f',
    };
    expect(listTypedTexts(secrets)).toEqual([]);
  });

  it.each([[null], [undefined], [3], [{ title: '  ' }], [[]]])('finds nothing in %j', (value) => {
    expect(listTypedTexts(value)).toEqual([]);
  });
});
