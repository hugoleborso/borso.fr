// @vitest-environment jsdom
import { act, cleanup, render } from '@testing-library/react';
import type { ComponentProps } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PortLayout } from '@site/lib/board/port-placing.core';
import type { PortSign } from './PortSign';

const GENERIC: PortLayout = {
  tile: 1,
  trade: { kind: 'generic' },
  corners: [
    { x: -0.5, y: 0 },
    { x: 0.5, y: 0 },
  ],
  sea: { x: 0, y: 1 },
  outward: { x: 0, y: 1 },
  sign: { x: 0, y: 0.5 },
  scale: 1,
};
const WOOL: PortLayout = { ...GENERIC, trade: { kind: 'resource', resource: 'wool' } };

function stubDecoding(decode: () => Promise<void>): void {
  class StubImage {
    src = '';
  }
  Object.assign(StubImage.prototype, { decode });
  vi.stubGlobal('Image', StubImage);
  vi.stubGlobal('HTMLImageElement', StubImage);
}

async function renderPictures({ smallestFont = 0 }: Partial<ComponentProps<typeof PortSign>> = {}) {
  const [{ HiddenTile }, { NumberTokenMark }, piers, signs, { prepareBoardImages }] =
    await Promise.all([
      import('./HiddenTile'),
      import('./NumberTokenMark'),
      import('./PortPiers'),
      import('./PortSign'),
      import('@site/lib/board/figure-images.store'),
      import('@site/i18n/i18n.setup').then(async () => {
        const { default: i18next } = await import('i18next');
        await i18next.changeLanguage('en');
      }),
    ]);
  render(
    <svg>
      <HiddenTile centre={{ x: 2, y: 1 }} />
      <NumberTokenMark
        centre={{ x: 0, y: 0 }}
        token={8}
        radius={0.222}
        smallestFont={smallestFont}
      />
      <piers.PortPiers port={GENERIC} />
      <signs.PortSign port={GENERIC} smallestFont={smallestFont} />
      <signs.PortSign port={WOOL} smallestFont={smallestFont} />
    </svg>,
  );
  return prepareBoardImages;
}

function countIn(selector: string, drawn: string): number[] {
  return [...document.querySelectorAll(selector)].map(
    (element) => element.querySelectorAll(drawn).length,
  );
}

function readScaleOf(text: string): number {
  const written = [...document.querySelectorAll('text')].find((one) => one.textContent === text);
  const scale = /scale\((.+)\)/u.exec(written?.getAttribute('transform') ?? '')?.[1];
  return Number(scale) * Number(written?.getAttribute('font-size'));
}

const DRAWN = '[data-tile=hidden], [data-token], [data-testid=port-piers], [data-port]';

// @FollowsBlueprint test-component-render
describe('the pictures of the mist, the tokens and the ports', () => {
  beforeEach(() => {
    vi.resetModules();
    stubDecoding(() => Promise.resolve());
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('replace the plain shapes once they are loaded', async () => {
    const prepare = await renderPictures();
    expect(countIn(DRAWN, 'image')).toEqual([0, 0, 0, 0, 0]);
    expect(countIn(DRAWN, 'polygon, ellipse, rect')).toEqual([1, 1, 2, 1, 1]);
    await act(() => prepare());
    expect(countIn(DRAWN, 'image')).toEqual([1, 1, 2, 1, 1]);
    expect(countIn(DRAWN, 'polygon, ellipse, rect')).toEqual([0, 0, 0, 0, 0]);
  });

  it('leave a number, a rate and the colour of a resource when they cannot be loaded', async () => {
    stubDecoding(() => Promise.reject(new Error('broken image')));
    const prepare = await renderPictures();
    await act(() => prepare());
    expect(countIn(DRAWN, 'image')).toEqual([0, 0, 0, 0, 0]);
    const faces = [...document.querySelectorAll('[data-port] ellipse')];
    expect(faces.map((face) => face.getAttribute('style'))).toEqual([
      'fill: var(--color-token-face);',
      'fill: var(--color-tile-wool);',
    ]);
    const texts = [...document.querySelectorAll('text')].map((text) => text.textContent);
    expect(texts).toEqual(['8', '3:1', '2:1']);
  });

  it('name each port, and show its resource only when it has one', async () => {
    await renderPictures();
    const ports = [...document.querySelectorAll('[data-port]')];
    expect(ports.map((port) => port.getAttribute('aria-label'))).toEqual([
      'Port, 3 for 1',
      expect.stringMatching(/^Port for .+, 2 for 1$/u),
    ]);
    expect(countIn('[data-port]', 'svg')).toEqual([0, 1]);
  });

  it.each([
    { smallestFont: 0.4, texts: ['8'] },
    { smallestFont: 0.2, texts: ['3:1', '2:1'] },
  ])('write $texts no smaller than the smallest font', async ({ smallestFont, texts }) => {
    await renderPictures({ smallestFont });
    for (const text of texts) expect(readScaleOf(text)).toBeCloseTo(smallestFont, 5);
  });

  it('starts the drift of each mist at a moment of its own', async () => {
    await renderPictures();
    const mist = document.querySelector<SVGElement>('[data-tile=hidden] > g');
    expect(mist?.getAttribute('class')).toBe('motion-safe:animate-mist-drift');
    expect(Number.parseFloat(mist?.style.animationDelay ?? '')).toBeCloseTo(-6.9, 5);
  });
});
