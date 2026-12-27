// @vitest-environment jsdom
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const CENTRES = [
  { x: 0, y: 0 },
  { x: 1, y: 0 },
];

function stubDecoding(decode: () => Promise<void>): void {
  class StubImage {
    src = '';
  }
  Object.assign(StubImage.prototype, { decode });
  vi.stubGlobal('Image', StubImage);
  vi.stubGlobal('HTMLImageElement', StubImage);
}

async function renderTile() {
  const [{ PaintedTile }, { SandBed }, { prepareBoardImages }] = await Promise.all([
    import('./PaintedTile'),
    import('./SandBed'),
    import('@site/lib/board/figure-images.store'),
  ]);
  render(
    <svg>
      <SandBed shoreCentres={CENTRES} />
      <PaintedTile centre={{ x: 0, y: 0 }} look="wood" />
    </svg>,
  );
  return prepareBoardImages;
}

function readTile() {
  const tile = document.querySelector('[data-tile=wood]');
  return {
    pictures: tile?.querySelectorAll('image').length,
    colour: tile?.querySelector('polygon')?.getAttribute('style') ?? null,
    sand: [...document.querySelectorAll('[data-sand]')].map((layer) => [
      layer.getAttribute('data-sand'),
      layer.querySelectorAll('image').length,
      layer.querySelectorAll('polygon').length,
    ]),
  };
}

const PLAIN = {
  pictures: 0,
  colour: 'fill: var(--color-tile-wood);',
  sand: [['plain', 0, 2]],
};

// @FollowsBlueprint test-component-render
describe('a tile and its sand', () => {
  beforeEach(() => vi.resetModules());
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('stay plain until their pictures are loaded, then show them', async () => {
    stubDecoding(() => Promise.resolve());
    const prepare = await renderTile();
    expect(readTile()).toEqual(PLAIN);
    await act(() => prepare());
    expect(readTile()).toEqual({
      pictures: 1,
      colour: null,
      sand: [
        ['beach', 2, 0],
        ['sand', 2, 0],
        ['shade', 2, 0],
      ],
    });
  });

  it('keep their plain colours when the pictures cannot be loaded', async () => {
    stubDecoding(() => Promise.reject(new Error('broken image')));
    const prepare = await renderTile();
    await act(() => prepare());
    expect(readTile()).toEqual(PLAIN);
  });
});
