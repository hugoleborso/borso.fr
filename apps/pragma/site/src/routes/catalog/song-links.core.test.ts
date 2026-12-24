import { describe, expect, it } from 'vitest';
import {
  nameSongLinks,
  selectShownLinkIndex,
  SONG_LINK_PROVIDER_LABEL_KEY,
} from './song-links.core';

describe('nameSongLinks', () => {
  it('names each link after its provider and numbers the second of the same provider', () => {
    const links = [
      { provider: 'youtube' },
      { provider: 'spotify' },
      { provider: 'youtube' },
      { provider: 'youtube' },
    ] as const;
    expect(nameSongLinks(links, (provider) => SONG_LINK_PROVIDER_LABEL_KEY[provider])).toEqual([
      'catalog.listenYoutube',
      'catalog.listenSpotify',
      'catalog.listenYoutube 2',
      'catalog.listenYoutube 3',
    ]);
  });

  it('names nothing when the song has no link', () => {
    expect(nameSongLinks([], () => 'unused')).toEqual([]);
  });
});

describe('selectShownLinkIndex', () => {
  it('keeps the picked link while the song still has it', () => {
    expect(selectShownLinkIndex(1, 2)).toBe(1);
  });

  it('falls back to the first link once the picked one is gone', () => {
    expect(selectShownLinkIndex(2, 2)).toBe(0);
  });
});
