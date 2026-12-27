import { describe, expect, it } from 'vitest';
import { CARD_IMAGES } from '../lib/card-faces.core';
import {
  isCardImagePath,
  isFingerprintedAssetPath,
  isLiveGamePath,
  isShellPath,
  isShellRequest,
  SHELL_FONTS,
  SHELL_PATHS,
} from './sw-cache.utils';

const CARD_FILES = import.meta.glob(['../../public/cards/*']);
const SERVED_CARDS = Object.keys(CARD_FILES).map((path) => path.replace('../../public', ''));
const FONT_FILES = import.meta.glob(['../../public/fonts/*.woff2']);
const SERVED_FONTS = Object.keys(FONT_FILES).map((path) => path.replace('../../public', ''));

// @FollowsBlueprint test-pure-unit
describe('isShellPath', () => {
  it('recognises every address the shell is precached under', () => {
    for (const shellPath of SHELL_PATHS) {
      expect(isShellPath(shellPath)).toBe(true);
    }
  });

  it('refuses an address the shell does not cover', () => {
    expect(isShellPath('/partie/ULUL')).toBe(false);
    expect(isShellPath('/index.htmlx')).toBe(false);
  });
});

describe('isFingerprintedAssetPath', () => {
  it('recognises the folders a build stamps a hash into', () => {
    expect(isFingerprintedAssetPath('/assets/index-a1b2c3.js')).toBe(true);
    expect(isFingerprintedAssetPath('/icons/icon-192.png')).toBe(true);
    expect(isFingerprintedAssetPath('/fonts/nunito.woff2')).toBe(true);
  });

  it('refuses anything else', () => {
    expect(isFingerprintedAssetPath('/api/games/ULUL')).toBe(false);
    expect(isFingerprintedAssetPath('/partie/ULUL')).toBe(false);
  });
});

describe('SHELL_FONTS', () => {
  it('names the served file of each lettering for the languages of the site', () => {
    const lettersOfTheSite = SERVED_FONTS.filter((path) => !path.includes('latin-ext'));
    expect(SHELL_FONTS.toSorted()).toEqual(lettersOfTheSite.toSorted());
    expect(SHELL_FONTS.every(isFingerprintedAssetPath)).toBe(true);
  });
});

describe('isCardImagePath', () => {
  it('recognises every card the site serves, so the results open offline with their cards', () => {
    expect(CARD_IMAGES.toSorted()).toEqual(SERVED_CARDS.toSorted());
    expect(CARD_IMAGES.every(isCardImagePath)).toBe(true);
  });

  it('refuses a picture that is no card', () => {
    expect(isCardImagePath('/textures/brass.webp')).toBe(false);
  });
});

describe('isLiveGamePath', () => {
  it('claims everything under the API, which may never be cached', () => {
    expect(isLiveGamePath('/api/games/ULUL')).toBe(true);
    expect(isLiveGamePath('/api/config')).toBe(true);
  });

  it('leaves the rest of the site alone', () => {
    expect(isLiveGamePath('/apiary')).toBe(false);
    expect(isLiveGamePath('/')).toBe(false);
  });
});

describe('isShellRequest', () => {
  it('claims any navigation, whatever address the router owns behind it', () => {
    expect(isShellRequest('navigate', '/partie/ULUL')).toBe(true);
    expect(isShellRequest('navigate', '/nouvelle-partie')).toBe(true);
  });

  it('claims a shell asset fetched outside a navigation', () => {
    expect(isShellRequest('cors', '/manifest.webmanifest')).toBe(true);
  });

  it('leaves everything else to the other strategies', () => {
    expect(isShellRequest('cors', '/assets/index-a1b2c3.js')).toBe(false);
    expect(isShellRequest('no-cors', '/api/config')).toBe(false);
  });
});
