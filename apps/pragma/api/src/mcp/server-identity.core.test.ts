import { describe, expect, it } from 'vitest';
import { describeServerIdentity } from './server-identity.core';

// @FollowsBlueprint test-pure-unit
describe('describeServerIdentity', () => {
  it('points the website and both logo sizes at the site origin it is given', () => {
    expect(describeServerIdentity('https://pragma-pr-7.preview.borso.fr')).toEqual({
      name: 'pragma',
      title: 'pragma',
      version: '1.0.0',
      websiteUrl: 'https://pragma-pr-7.preview.borso.fr/',
      icons: [
        {
          src: 'https://pragma-pr-7.preview.borso.fr/icons/icon-192.png',
          mimeType: 'image/png',
          sizes: ['192x192'],
        },
        {
          src: 'https://pragma-pr-7.preview.borso.fr/icons/icon-512.png',
          mimeType: 'image/png',
          sizes: ['512x512'],
        },
      ],
    });
  });
});
