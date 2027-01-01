import { describe, expect, it } from 'vitest';
import { CARD_IMAGES } from '../lib/card-faces.core';
import { selectFetchStrategy, SHELL_FONTS, SHELL_PATHS } from './sw-cache.utils';

const SITE_ORIGIN = 'https://skull-king.test';
const CARD_FILES = import.meta.glob(['../../public/cards/*']);
const SERVED_CARDS = Object.keys(CARD_FILES).map((path) => path.replace('../../public', ''));
const FONT_FILES = import.meta.glob(['../../public/fonts/*.woff2']);
const SERVED_FONTS = Object.keys(FONT_FILES).map((path) => path.replace('../../public', ''));

function selectFor(path: string, request: { method?: string; mode?: string } = {}) {
  return selectFetchStrategy({
    method: 'GET',
    mode: 'cors',
    url: new URL(path, SITE_ORIGIN).href,
    siteOrigin: SITE_ORIGIN,
    ...request,
  });
}

// @FollowsBlueprint test-pure-unit
describe('selectFetchStrategy', () => {
  it.each(['/partie/ULUL', '/nouvelle-partie'])(
    'asks the network first for a navigation to %s, whatever the router owns there',
    (path) => {
      expect(selectFor(path, { mode: 'navigate' })).toBe('network-first');
    },
  );

  it.each(SHELL_PATHS)('asks the network first for %s outside a navigation', (path) => {
    expect(selectFor(path)).toBe('network-first');
  });

  it.each(['/assets/index-a1b2c3.js', '/icons/icon-192.png', '/fonts/nunito.woff2'])(
    'serves %s from the cache, because a build stamps its name',
    (path) => {
      expect(selectFor(path)).toBe('cache-first');
    },
  );

  it('serves every card of the site from the cache, so the results open offline', () => {
    expect(CARD_IMAGES.toSorted()).toEqual(SERVED_CARDS.toSorted());
    expect(new Set(CARD_IMAGES.map((path) => selectFor(path)))).toEqual(new Set(['cache-first']));
  });

  it.each(['/partie/ULUL', '/index.htmlx', '/textures/brass.webp', '/apiary'])(
    'leaves %s to the browser',
    (path) => {
      expect(selectFor(path)).toBe('leave-to-browser');
    },
  );

  it('never answers for the API, not even when somebody navigates to it', () => {
    expect(selectFor('/api/games/ULUL')).toBe('leave-to-browser');
    expect(selectFor('/api/config', { mode: 'navigate' })).toBe('leave-to-browser');
  });

  it('leaves a write and another site to the browser', () => {
    expect(selectFor('/index.html', { method: 'POST' })).toBe('leave-to-browser');
    expect(selectFor('https://elsewhere.test/index.html')).toBe('leave-to-browser');
  });
});

describe('SHELL_FONTS', () => {
  it('names the served file of each lettering for the languages of the site', () => {
    const lettersOfTheSite = SERVED_FONTS.filter((path) => !path.includes('latin-ext'));
    expect(SHELL_FONTS.toSorted()).toEqual(lettersOfTheSite.toSorted());
    expect(SHELL_FONTS.map((path) => selectFor(path))).toEqual(['cache-first', 'cache-first']);
  });
});
