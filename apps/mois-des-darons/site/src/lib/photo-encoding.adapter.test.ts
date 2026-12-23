import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { encodePhoto } from './photo-encoding.adapter';
import { UnreadablePhotoError } from './photo-size.core';

const ADDRESS = 'blob:photo';
const FILE = new File(['bytes'], 'IMG_0042.HEIC', { type: 'image/heic' });
const JPEG = new Blob(['jpeg'], { type: 'image/jpeg' });

function stubBrowser({
  decode = () => Promise.resolve(),
  context = { fillStyle: '', fillRect: vi.fn(), drawImage: vi.fn() },
  encoded = JPEG,
}: {
  readonly decode?: () => Promise<void>;
  readonly context?: { fillStyle: string; fillRect: unknown; drawImage: unknown } | null;
  readonly encoded?: Blob | null;
} = {}) {
  class DecodedImage {
    src = '';
    naturalWidth = 4_000;
    naturalHeight = 3_000;
    decode = decode;
  }
  vi.stubGlobal('Image', DecodedImage);
  const canvas = document.createElement('canvas');
  const getContext = vi.fn(() => context);
  const toBlob = vi.fn((onEncoded: (blob: Blob | null) => void) => {
    onEncoded(encoded);
  });
  Object.assign(canvas, { getContext, toBlob });
  const createElement = vi.spyOn(document, 'createElement').mockReturnValue(canvas);
  return { createElement, canvas, context, getContext, toBlob };
}

const revoke = vi.fn();

beforeEach(() => {
  Object.assign(URL, { createObjectURL: vi.fn(() => ADDRESS), revokeObjectURL: revoke });
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  revoke.mockReset();
});

// @FollowsBlueprint test-jsdom-gap-stub
describe('encodePhoto', () => {
  it('draws the decoded photo at its reduced size over white, and hands over a JPEG', async () => {
    const { createElement, canvas, context, getContext, toBlob } = stubBrowser();
    expect(await encodePhoto(FILE)).toBe(JPEG);
    expect(canvas).toMatchObject({ width: 1_600, height: 1_200 });
    expect(createElement).toHaveBeenCalledWith('canvas');
    expect(getContext).toHaveBeenCalledWith('2d');
    expect(context?.fillStyle).toBe('#ffffff');
    expect(context?.fillRect).toHaveBeenCalledWith(0, 0, 1_600, 1_200);
    expect(context?.drawImage).toHaveBeenCalledWith(
      expect.objectContaining({ src: ADDRESS }),
      0,
      0,
      1_600,
      1_200,
    );
    expect(toBlob).toHaveBeenCalledWith(expect.any(Function), 'image/jpeg', 0.85);
    expect(revoke).toHaveBeenCalledWith(ADDRESS);
  });

  it.each([
    [
      'the browser cannot decode it',
      { decode: () => Promise.reject(new Error('EncodingError')) },
      'EncodingError',
    ],
    ['the browser gives no canvas', { context: null }, 'no 2d canvas context in this browser'],
    ['the canvas gives no JPEG', { encoded: null }, 'the canvas could not be encoded as a JPEG'],
  ])(
    'calls the photo unreadable, and frees its address, when %s',
    async (_case, browser, reason) => {
      stubBrowser(browser);
      const failure: unknown = await encodePhoto(FILE).catch((error: unknown) => error);
      expect(failure).toBeInstanceOf(UnreadablePhotoError);
      expect(failure).toMatchObject({
        message: 'the photo could not be read',
        cause: { message: reason },
      });
      expect(revoke).toHaveBeenCalledWith(ADDRESS);
    },
  );
});
