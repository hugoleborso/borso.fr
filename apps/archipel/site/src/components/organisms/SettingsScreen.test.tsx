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

const showModal = vi.fn(function showModal(this: HTMLDialogElement) {
  this.open = true;
});
const close = vi.fn(function close(this: HTMLDialogElement) {
  this.open = false;
});

// @FollowsBlueprint test-jsdom-gap-stub
beforeEach(() => {
  showModal.mockClear();
  close.mockClear();
  HTMLDialogElement.prototype.showModal = showModal;
  HTMLDialogElement.prototype.close = close;
});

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

  it('opens the seven rules in a full-screen text viewer that holds nothing else, and closes it from its button or Escape', () => {
    mount(<SettingsScreen onBack={vi.fn()} onOpenAccount={vi.fn()} />);
    const goal = i18next.t('common:settings.rules.goal');
    const openRules = () => {
      act(() => {
        [...document.querySelectorAll('button')]
          .find((button) => button.textContent === i18next.t('common:settings.rules.title'))
          ?.click();
      });
    };
    expect(document.body.textContent).not.toContain(goal);
    openRules();
    expect(showModal).toHaveBeenCalledOnce();
    const viewer = document.querySelector('dialog');
    expect(viewer?.className.split(' ')).toEqual(expect.arrayContaining(['pinned', 'inset-0']));
    expect(viewer?.querySelector('h1')?.textContent).toBe(i18next.t('common:settings.rules.title'));
    const text = viewer?.querySelector('[data-text-viewer]');
    expect(text?.querySelectorAll('li')).toHaveLength(7);
    expect(text?.className).toContain('overflow-y-auto');
    const buttons = [...(viewer?.querySelectorAll('button') ?? [])];
    expect(buttons.map((button) => button.getAttribute('aria-label'))).toStrictEqual([
      i18next.t('common:settings.rules.close'),
    ]);
    act(() => {
      buttons[0]?.click();
    });
    expect(document.querySelector('dialog')).toBeNull();
    expect(close).toHaveBeenCalledOnce();
    openRules();
    act(() => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    expect(document.querySelector('dialog')).toBeNull();
    openRules();
    act(() => {
      document.querySelector('dialog')?.dispatchEvent(new Event('close'));
    });
    expect(document.querySelector('dialog')).not.toBeNull();
    act(() => {
      document.querySelector('dialog')?.close();
      document.querySelector('dialog')?.dispatchEvent(new Event('close'));
    });
    expect(document.querySelector('dialog')).toBeNull();
  });

  it('switches the language of the device from a row with the radius of a tile, and keeps it in the profile', () => {
    mount(<SettingsScreen onBack={vi.fn()} onOpenAccount={vi.fn()} />);
    const languageRow = [...document.querySelectorAll('button')].find((button) =>
      button.textContent.startsWith(i18next.t('common:settings.language')),
    );
    expect(languageRow?.className.split(' ')).toContain('rounded-tile');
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
