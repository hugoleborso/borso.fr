// @vitest-environment jsdom
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, describe, expect, it } from 'vitest';
import { i18next } from '../../i18n/i18n';
import { App } from './App';

const FRAME_LABEL = 'Composition. Cliquer pour recomposer.';

// @FollowsBlueprint test-jsdom-gap-stub
function installMatchMediaPreferringMotion(): void {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: (query: string) => ({
      media: query,
      matches: false,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }),
  });
}

function readSeed(): string | null {
  return new URLSearchParams(window.location.search).get('seed');
}

function readAnnouncement(): string {
  const liveRegion = document.querySelector('[aria-live="polite"]');
  if (liveRegion === null) throw new Error('the studio announces nothing');
  return liveRegion.textContent;
}

// @FollowsBlueprint test-component-render
describe('the Mondrian studio', () => {
  beforeAll(async () => {
    installMatchMediaPreferringMotion();
    await act(async () => {
      await i18next.changeLanguage('fr');
    });
  });

  it('composes anew when the reader clicks or taps the composition', async () => {
    render(<App />);
    const seedBefore = readSeed();

    await userEvent.click(screen.getByRole('button', { name: FRAME_LABEL }));

    expect(readSeed()).not.toBe(seedBefore);
  });

  it('reads the title of each new composition out to a screen reader', async () => {
    render(<App />);

    await userEvent.click(screen.getByRole('button', { name: FRAME_LABEL }));

    expect(readAnnouncement()).not.toBe('');
    expect(screen.getAllByText(readAnnouncement(), { selector: 'i' })).toHaveLength(1);
  });
});
