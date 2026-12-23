// @vitest-environment jsdom
import '@site/i18n/i18n.setup';
import { loadProfile, saveProfile } from '@site/lib/device-profile.store';
import i18next from 'i18next';
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SettingsScreen } from './SettingsScreen';

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean;
}
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const stage: { root: Root | null; container: HTMLDivElement | null } = {
  root: null,
  container: null,
};

function mount(node: ReactNode): void {
  act(() => {
    stage.root?.render(node);
  });
}

function findLink(text: string): HTMLAnchorElement | undefined {
  return [...document.querySelectorAll<HTMLAnchorElement>('a')].find(
    (link) => link.textContent === text,
  );
}

beforeEach(async () => {
  saveProfile({ language: 'fr', isVibrating: true });
  await i18next.changeLanguage('fr');
  const container = document.createElement('div');
  document.body.append(container);
  stage.container = container;
  stage.root = createRoot(container);
});

afterEach(async () => {
  act(() => stage.root?.unmount());
  stage.container?.remove();
  await i18next.changeLanguage('fr');
});

function findSwitch(label: string): HTMLButtonElement | null {
  return document.querySelector<HTMLButtonElement>(`[role="switch"][aria-label="${label}"]`);
}

// @FollowsBlueprint test-component-render
describe('SettingsScreen', () => {
  it('credits game-icons.net under its CC BY 3.0 licence, with a link to the site', () => {
    mount(<SettingsScreen onBack={vi.fn()} onOpenAccount={vi.fn()} />);
    const credit = findLink('game-icons.net · CC BY 3.0');
    expect(credit?.href).toBe('https://game-icons.net/');
    expect(credit?.rel).toBe('noreferrer');
  });

  it('lists the sound before the vibrations, as the settings artboard does', () => {
    mount(<SettingsScreen onBack={vi.fn()} onOpenAccount={vi.fn()} />);
    const labels = [...document.querySelectorAll('[role="switch"]')].map((toggle) =>
      toggle.getAttribute('aria-label'),
    );
    expect(labels).toStrictEqual([
      i18next.t('common:settings.sound'),
      i18next.t('common:settings.vibrations'),
    ]);
  });

  it('turns vibrations off and keeps the choice on the device', () => {
    mount(<SettingsScreen onBack={vi.fn()} onOpenAccount={vi.fn()} />);
    const toggle = findSwitch(i18next.t('common:settings.vibrations'));
    expect(toggle?.getAttribute('aria-checked')).toBe('true');
    act(() => {
      toggle?.click();
    });
    expect(toggle?.getAttribute('aria-checked')).toBe('false');
    expect(loadProfile().isVibrating).toBe(false);
  });

  it('plays sounds by default, turns them off and keeps the choice on the device', () => {
    mount(<SettingsScreen onBack={vi.fn()} onOpenAccount={vi.fn()} />);
    const toggle = findSwitch(i18next.t('common:settings.sound'));
    expect(toggle?.getAttribute('aria-checked')).toBe('true');
    act(() => {
      toggle?.click();
    });
    expect(toggle?.getAttribute('aria-checked')).toBe('false');
    expect(loadProfile().isSoundOn).toBe(false);
  });

  it('opens the game rules in place', () => {
    mount(<SettingsScreen onBack={vi.fn()} onOpenAccount={vi.fn()} />);
    const rulesRow = [...document.querySelectorAll('button')].find(
      (button) => button.textContent === i18next.t('common:settings.rules.title'),
    );
    expect(document.body.textContent).not.toContain(i18next.t('common:settings.rules.goal'));
    act(() => {
      rulesRow?.click();
    });
    expect(rulesRow?.getAttribute('aria-expanded')).toBe('true');
    expect(document.body.textContent).toContain(i18next.t('common:settings.rules.goal'));
  });

  it('switches the language of the device from a row of the 6 px button radius, and keeps it in the profile', () => {
    mount(<SettingsScreen onBack={vi.fn()} onOpenAccount={vi.fn()} />);
    const languageRow = [...document.querySelectorAll('button')].find((button) =>
      button.textContent.startsWith(i18next.t('common:settings.language')),
    );
    expect(languageRow?.className.split(' ')).toContain('rounded-panel');
    act(() => {
      languageRow?.click();
    });
    expect(loadProfile().language).toBe('en');
    expect(i18next.language).toBe('en');
    expect(languageRow?.textContent).toContain('English');
  });

  it('writes the chosen language a size under its row label, as C-reglages draws Français', () => {
    mount(<SettingsScreen onBack={vi.fn()} onOpenAccount={vi.fn()} />);
    const language = [...document.querySelectorAll('span')].find(
      (span) => span.textContent === i18next.t('common:settings.languageName.fr'),
    );
    expect(language?.className.split(' ')).toContain('text-sm');
    expect(language?.closest('button')?.className.split(' ')).toContain('text-row');
  });
});
