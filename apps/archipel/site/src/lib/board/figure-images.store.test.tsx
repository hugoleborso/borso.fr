// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean;
}
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

function stubDecoding(decode: (() => Promise<void>) | undefined): string[] {
  const sources: string[] = [];
  class StubImage {
    set src(source: string) {
      sources.push(source);
    }
  }
  if (decode !== undefined) Object.assign(StubImage.prototype, { decode });
  vi.stubGlobal('Image', StubImage);
  vi.stubGlobal('HTMLImageElement', StubImage);
  return sources;
}

async function mountProbe() {
  const { useAreFigureImagesReady, prepareBoardImages, FIGURE_SHEETS, TILE_SHEET_SOURCE } =
    await import('./figure-images.store');
  function Probe() {
    return <output>{useAreFigureImagesReady() ? 'ready' : 'waiting'}</output>;
  }
  const container = document.createElement('div');
  const root = createRoot(container);
  act(() => root.render(<Probe />));
  return {
    read: () => container.textContent,
    prepareBoardImages,
    FIGURE_SHEETS,
    TILE_SHEET_SOURCE,
    root,
  };
}

// @FollowsBlueprint test-hook-probe
describe('useAreFigureImagesReady', () => {
  beforeEach(() => vi.resetModules());
  afterEach(() => vi.unstubAllGlobals());

  it('waits until both sheets are decoded, then says so to the board already on screen', async () => {
    const sources = stubDecoding(() => Promise.resolve());
    const probe = await mountProbe();
    expect(probe.read()).toBe('waiting');
    await act(() => probe.prepareBoardImages());
    expect(sources).toEqual([
      probe.FIGURE_SHEETS.bodies,
      probe.FIGURE_SHEETS.shadows,
      probe.TILE_SHEET_SOURCE,
    ]);
    expect(probe.read()).toBe('ready');
    act(() => probe.root.unmount());
  });

  it('shows the board without waiting for the pictures of the tiles', async () => {
    let decoded = 0;
    stubDecoding(() => {
      decoded += 1;
      return decoded > 2 ? new Promise(() => undefined) : Promise.resolve();
    });
    const probe = await mountProbe();
    await act(async () => {
      void probe.prepareBoardImages();
      await Promise.resolve();
    });
    await vi.waitFor(() => expect(probe.read()).toBe('ready'));
  });

  it('still shows the board when a sheet cannot be decoded', async () => {
    stubDecoding(() => Promise.reject(new Error('broken image')));
    const probe = await mountProbe();
    await act(() => probe.prepareBoardImages());
    expect(probe.read()).toBe('ready');
  });

  it('never waits in a browser that cannot decode ahead', async () => {
    stubDecoding(undefined);
    const probe = await mountProbe();
    expect(probe.read()).toBe('ready');
  });
});
