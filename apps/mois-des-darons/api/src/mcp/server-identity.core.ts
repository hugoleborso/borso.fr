import type { Implementation } from '@modelcontextprotocol/sdk/types.js';

const SERVER_NAME = 'mois-des-darons';
const SERVER_TITLE = 'Mois des darons';
const SERVER_VERSION = '1.0.0';
const PNG_MIME_TYPE = 'image/png';
const SERVER_ICONS = [
  { path: '/icons/icon-192.png', size: '192x192' },
  { path: '/icons/icon-512.png', size: '512x512' },
] as const;

// @FollowsBlueprint core-projection
export function describeServerIdentity(siteOrigin: string): Implementation {
  return {
    name: SERVER_NAME,
    title: SERVER_TITLE,
    version: SERVER_VERSION,
    websiteUrl: new URL(siteOrigin).href,
    icons: SERVER_ICONS.map((icon) => ({
      src: new URL(icon.path, siteOrigin).href,
      mimeType: PNG_MIME_TYPE,
      sizes: [icon.size],
    })),
  };
}
