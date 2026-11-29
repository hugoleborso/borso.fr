import { describe, expect, it } from 'vitest';
import { describeServerIdentity } from './server-identity.core';

// @FollowsBlueprint test-pure-unit
describe('describeServerIdentity', () => {
  it('names Talos with its site and its two PNG icons, built from the origin', () => {
    expect(describeServerIdentity('https://talos.borso.fr')).toEqual({
      name: 'talos',
      title: 'Talos',
      version: '1.0.0',
      websiteUrl: 'https://talos.borso.fr',
      icons: [
        {
          src: 'https://talos.borso.fr/icons/icon-512.png',
          mimeType: 'image/png',
          sizes: ['512x512'],
        },
        {
          src: 'https://talos.borso.fr/icons/icon-192.png',
          mimeType: 'image/png',
          sizes: ['192x192'],
        },
      ],
    });
  });
});
