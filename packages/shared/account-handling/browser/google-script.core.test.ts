import { describe, expect, it } from 'vitest';
import { canReuseLoadedScript, composeGoogleScriptUrl } from './google-script.core';

const PLAIN_URL = 'https://accounts.google.com/gsi/client';

// @FollowsBlueprint test-pure-unit
describe('composeGoogleScriptUrl', () => {
  it('keeps the plain address when the app asks for no language', () => {
    expect(composeGoogleScriptUrl(undefined)).toBe(PLAIN_URL);
  });

  it('asks for the language of the app, escaped', () => {
    expect(composeGoogleScriptUrl('fr')).toBe(`${PLAIN_URL}?hl=fr`);
    expect(composeGoogleScriptUrl('a&b')).toBe(`${PLAIN_URL}?hl=a%26b`);
  });
});

describe('canReuseLoadedScript', () => {
  it('reuses a library this module did not load', () => {
    expect(canReuseLoadedScript(`${PLAIN_URL}?hl=fr`, null)).toBe(true);
  });

  it('reuses the script of the same language, and any script when no language is asked', () => {
    expect(canReuseLoadedScript(`${PLAIN_URL}?hl=fr`, `${PLAIN_URL}?hl=fr`)).toBe(true);
    expect(canReuseLoadedScript(PLAIN_URL, `${PLAIN_URL}?hl=fr`)).toBe(true);
  });

  it('refuses the script of another language', () => {
    expect(canReuseLoadedScript(`${PLAIN_URL}?hl=en`, `${PLAIN_URL}?hl=fr`)).toBe(false);
  });
});
