import type { Implementation } from '@modelcontextprotocol/sdk/types.js';

const SERVER_NAME = 'talos';
const SERVER_TITLE = 'Talos';
const SERVER_VERSION = '1.0.0';
const PNG_MIME_TYPE = 'image/png';
const LARGE_ICON_PIXELS = 512;
const SMALL_ICON_PIXELS = 192;
const ICON_SIZES_IN_PIXELS = [LARGE_ICON_PIXELS, SMALL_ICON_PIXELS] as const;

// @FollowsBlueprint core-projection
export function describeServerIdentity(origin: string): Implementation {
  return {
    name: SERVER_NAME,
    title: SERVER_TITLE,
    version: SERVER_VERSION,
    websiteUrl: origin,
    icons: ICON_SIZES_IN_PIXELS.map((size) => ({
      src: `${origin}/icons/icon-${String(size)}.png`,
      mimeType: PNG_MIME_TYPE,
      sizes: [`${String(size)}x${String(size)}`],
    })),
  };
}
