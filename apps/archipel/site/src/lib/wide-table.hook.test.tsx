// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useIsWideTable } from './wide-table.hook';
import { stubWindowWidth } from './wide-table.test-utils';

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean;
}
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

function WideProbe() {
  return <output>{useIsWideTable() ? 'wide' : 'phone'}</output>;
}

const stage: { root: Root | null; container: HTMLDivElement | null } = {
  root: null,
  container: null,
};

function mountProbe(): void {
  act(() => {
    stage.root?.render(<WideProbe />);
  });
}

function readProbe(): string | null | undefined {
  return document.querySelector('output')?.textContent;
}

// @FollowsBlueprint test-hook-probe
describe('useIsWideTable', () => {
  beforeEach(() => {
    const container = document.createElement('div');
    document.body.append(container);
    stage.container = container;
    stage.root = createRoot(container);
  });

  afterEach(() => {
    act(() => stage.root?.unmount());
    stage.container?.remove();
    vi.unstubAllGlobals();
  });

  it.each([
    [1023, 'phone'],
    [1024, 'wide'],
  ])('reads a window of %i px as %s on the first render', (width, layout) => {
    stubWindowWidth(width);
    mountProbe();
    expect(readProbe()).toBe(layout);
  });

  it('follows the window across 1024 px in both directions', () => {
    const stub = stubWindowWidth(1440);
    mountProbe();
    act(() => stub.resizeTo(800));
    expect(readProbe()).toBe('phone');
    act(() => stub.resizeTo(1024));
    expect(readProbe()).toBe('wide');
  });

  it('stops listening once the screen is gone', () => {
    const stub = stubWindowWidth(1440);
    mountProbe();
    expect(stub.countListeners()).toBe(1);
    act(() => stage.root?.render(null));
    expect(stub.countListeners()).toBe(0);
  });

  it('stays on the phone layout where the browser has no media query', () => {
    vi.stubGlobal('matchMedia', undefined);
    mountProbe();
    expect(readProbe()).toBe('phone');
    act(() => stage.root?.render(null));
    expect(readProbe()).toBeUndefined();
  });
});
