// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import {
  changePaletteInUrl,
  composeNewSeed,
  INITIAL_STATE,
  mirrorResolvedStateIntoUrl,
} from './composition-url';
import { buildSearch } from './url-state.utils';

function readSearchParameter(name: string): string | null {
  return new URLSearchParams(window.location.search).get(name);
}

describe('the address of a composition', () => {
  it('writes the seed a visit with none drew into the address', () => {
    expect(window.location.search).toBe('');

    mirrorResolvedStateIntoUrl();

    expect(window.location.search).toBe(buildSearch(INITIAL_STATE));
    expect(readSearchParameter('seed')).not.toBeNull();
  });

  it('adds a history entry when composing anew, so Back returns to the previous composition', () => {
    const entriesBefore = window.history.length;
    const seedBefore = readSearchParameter('seed');

    composeNewSeed();

    expect(window.history.length).toBe(entriesBefore + 1);
    expect(readSearchParameter('seed')).not.toBe(seedBefore);
  });

  it('replaces the history entry when the palette changes, keeping the seed', () => {
    const entriesBefore = window.history.length;
    const seedBefore = readSearchParameter('seed');

    changePaletteInUrl('nocturne');

    expect(window.history.length).toBe(entriesBefore);
    expect(readSearchParameter('palette')).toBe('nocturne');
    expect(readSearchParameter('seed')).toBe(seedBefore);
  });
});
