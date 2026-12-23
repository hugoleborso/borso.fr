// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { downloadCompositionPng } from './download';
import { colorize, generateLayout } from './painting.utils';
import { CUSTOM_DEFAULTS, selectPalette } from './palettes.utils';

const EXPORT_SIZE_PX = 2000;
const SEED = 0x2a;
const PALETTE = selectPalette('classic', CUSTOM_DEFAULTS);
const RECTANGLES = colorize(generateLayout({ seed: SEED, complexity: 6 }), {
  seed: SEED,
  palette: PALETTE,
  balance: 0.5,
});

interface ExportCapture {
  blobs: Blob[];
  canvasSizes: { width: number; height: number }[];
}

const capture: ExportCapture = { blobs: [], canvasSizes: [] };

class ImageThatLoadsAtOnce {
  onload: () => void = () => undefined;

  set src(_address: string) {
    this.onload();
  }
}

// @FollowsBlueprint test-jsdom-gap-stub
function installCanvasAndImage(): void {
  Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
    configurable: true,
    value: function readCanvasSize(this: HTMLCanvasElement) {
      capture.canvasSizes.push({ width: this.width, height: this.height });
      return { drawImage: () => undefined };
    },
  });
  Object.defineProperty(HTMLCanvasElement.prototype, 'toBlob', {
    configurable: true,
    value: (deliver: (blob: Blob) => void) => {
      deliver(new Blob(['png'], { type: 'image/png' }));
    },
  });
  vi.stubGlobal('Image', ImageThatLoadsAtOnce);
  vi.spyOn(URL, 'createObjectURL').mockImplementation((blob) => {
    if (blob instanceof Blob) capture.blobs.push(blob);
    return `blob:export-${String(capture.blobs.length)}`;
  });
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
}

function readExportedRectangles(svgText: string): string[][] {
  const svg = new DOMParser().parseFromString(svgText, 'text/html');
  return [...svg.querySelectorAll('rect')]
    .slice(1)
    .map((rect) =>
      ['x', 'y', 'width', 'height', 'fill'].map((name) => rect.getAttribute(name) ?? ''),
    );
}

describe('the download of a composition', () => {
  beforeEach(() => {
    capture.blobs = [];
    capture.canvasSizes = [];
    installCanvasAndImage();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('exports a 2000 pixel square drawn from the rectangles themselves, whatever the screen shows', async () => {
    downloadCompositionPng({ rects: RECTANGLES, palette: PALETTE, lineWeight: 6, seed: SEED });

    const svgBlob = capture.blobs.find((blob) => blob.type === 'image/svg+xml');
    expect(capture.canvasSizes).toEqual([{ width: EXPORT_SIZE_PX, height: EXPORT_SIZE_PX }]);
    expect(readExportedRectangles((await svgBlob?.text()) ?? '')).toEqual(
      RECTANGLES.map((rectangle) => [
        String(rectangle.x * EXPORT_SIZE_PX),
        String(rectangle.y * EXPORT_SIZE_PX),
        String(rectangle.width * EXPORT_SIZE_PX),
        String(rectangle.height * EXPORT_SIZE_PX),
        rectangle.fill,
      ]),
    );
  });
});
