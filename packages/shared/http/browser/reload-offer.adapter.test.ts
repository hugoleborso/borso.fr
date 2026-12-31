import { afterEach, describe, expect, it, vi } from 'vitest';
import { offerReload } from './reload-offer.adapter';

const readButtons = () => [...document.querySelectorAll('button')];

// @FollowsBlueprint test-node-adapter
describe('offerReload', () => {
  afterEach(() => {
    document.body.replaceChildren();
    vi.unstubAllGlobals();
  });

  it('draws one button in the language of the moment, however many answers are refused', () => {
    let label = 'Load the new version';
    const tellNewVersion = offerReload(() => label);
    label = 'Charger la nouvelle version';
    tellNewVersion();
    tellNewVersion();
    expect(readButtons().map(({ type, textContent }) => [type, textContent])).toEqual([
      ['button', 'Charger la nouvelle version'],
    ]);
  });

  it('stays reachable over an open sheet', () => {
    offerReload(() => 'Load')();
    expect(readButtons()[0]?.getAttribute('data-react-aria-top-layer')).toBe('true');
    expect(readButtons()[0]?.hasAttribute('data-reload-offer')).toBe(true);
  });

  it('reloads the page once pressed, and never before', () => {
    const reload = vi.fn();
    vi.stubGlobal('location', { reload });
    offerReload(() => 'Load')();
    expect(reload).not.toHaveBeenCalled();
    readButtons()[0]?.click();
    expect(reload).toHaveBeenCalledOnce();
  });
});
