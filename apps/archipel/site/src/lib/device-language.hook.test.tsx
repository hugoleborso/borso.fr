// @vitest-environment jsdom
import '@site/i18n/i18n.setup';
import i18next from 'i18next';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PROFILE_KEY } from './device-profile.core';
import { loadProfile } from './device-profile.store';
import { useDeviceLanguage } from './device-language.hook';

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean;
}
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

function LanguageProbe() {
  const { language, switchLanguage } = useDeviceLanguage();
  return (
    <button type="button" onClick={switchLanguage}>
      {language}
    </button>
  );
}

const stage: { root: Root | null; container: HTMLDivElement | null } = {
  root: null,
  container: null,
};

function readShownLanguage(): string | null {
  return document.querySelector('button')?.textContent ?? null;
}

function tapSwitch(): void {
  act(() => {
    document.querySelector('button')?.click();
  });
}

// @FollowsBlueprint test-hook-probe
describe('useDeviceLanguage', () => {
  beforeEach(() => {
    const container = document.createElement('div');
    document.body.append(container);
    stage.container = container;
    stage.root = createRoot(container);
  });

  afterEach(async () => {
    act(() => stage.root?.unmount());
    stage.container?.remove();
    localStorage.clear();
    await i18next.changeLanguage('fr');
  });

  it('starts from the language the device profile holds', () => {
    localStorage.setItem(PROFILE_KEY, JSON.stringify({ nickname: 'Camille', language: 'en' }));
    act(() => {
      stage.root?.render(<LanguageProbe />);
    });
    expect(readShownLanguage()).toBe('en');
  });

  it('follows the device language on a first visit, before any choice', () => {
    vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['en-US', 'fr']);
    act(() => {
      stage.root?.render(<LanguageProbe />);
    });
    expect(readShownLanguage()).toBe('en');
    vi.restoreAllMocks();
  });

  it('switches to the other language, keeps it on the device and translates with it', () => {
    localStorage.setItem(PROFILE_KEY, JSON.stringify({ nickname: 'Camille', language: 'fr' }));
    act(() => {
      stage.root?.render(<LanguageProbe />);
    });
    tapSwitch();
    expect(readShownLanguage()).toBe('en');
    expect(loadProfile()).toStrictEqual({
      nickname: 'Camille',
      lastGameCode: null,
      language: 'en',
      isVibrating: true,
      isSoundOn: true,
    });
    expect(i18next.language).toBe('en');
    tapSwitch();
    expect(readShownLanguage()).toBe('fr');
    expect(loadProfile().language).toBe('fr');
  });
});
