import { describe, expect, it } from 'vitest';
import { listTypedNumbers, listTypedTexts } from './typed-texts.core';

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

  it('never shows a password, a token or an identifier', () => {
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

  it('shows every text of a song, its links and their comments included', () => {
    const link = { url: 'https://x', provider: 'other', comment: 'live version' };
    expect(listTypedTexts({ links: [link], tags: ['jazz'], tonalityStart: 'Cm' })).toEqual([
      'https://x',
      'live version',
      'jazz',
      'Cm',
    ]);
  });

  it('shows the link of a pasted video, after the title', () => {
    expect(listTypedTexts({ youtubeVideoId: 'dQw4w9WgXcQ', title: 'T' })).toEqual([
      'T',
      'https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=0',
    ]);
    expect(listTypedTexts({ youtubeVideoId: null })).toEqual([]);
  });

  it('shows nothing of a source track, which a member picks in a search', () => {
    const picked = {
      deezerTrackId: '92719900',
      title: 'Thunderstruck',
      artist: 'AC/DC',
      isrcs: ['AUAP09000014'],
      spotifyTrackId: '57bgtoPSgt236HzfBOd8kj',
      spotifyCheckedAt: '2026-12-26T10:00:00.000Z',
    };
    const reordered = { sourceTracks: [picked, { ...picked, title: 'Highway to Hell' }] };
    expect(listTypedTexts(reordered)).toEqual([]);
    expect(listTypedTexts({ ...reordered, notes: 'Slow' })).toEqual(['Slow']);
  });

  it('shows no field it does not know as typed, whatever it holds', () => {
    const unknown = { spotifyCheckedAt: '2026-12-26T10:00:00.000Z', addedLater: { title: 'T' } };
    expect(listTypedTexts(unknown)).toEqual([]);
  });

  it.each([[null], [undefined], [3], [{ title: '  ' }], [[]]])('finds nothing in %j', (value) => {
    expect(listTypedTexts(value)).toEqual([]);
  });
});

describe('listTypedNumbers', () => {
  it('finds a number a member types, a zero included, and none that is picked', () => {
    expect(listTypedNumbers({ capo: 0, capacity: 321, energy: 4, title: 'Naima' })).toEqual([
      { name: 'capacity', values: [321] },
      { name: 'capo', values: [0] },
    ]);
  });

  it('finds the friends of each member', () => {
    expect(listTypedNumbers({ friendsCountPerMember: { ada: 2, bo: 5, cy: null } })).toEqual([
      { name: 'friendsCountPerMember', values: [2, 5] },
    ]);
  });

  it('leaves a number that was emptied', () => {
    expect(listTypedNumbers({ capo: null, friendsCountPerMember: {} })).toEqual([]);
  });
});
