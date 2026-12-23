import { describe, expect, it } from 'vitest';
import { describeServerIdentity } from './server-identity.core';

// @FollowsBlueprint test-pure-unit
describe('describeServerIdentity', () => {
  it('names the application and points its website and both icons at the site it is given', () => {
    expect(describeServerIdentity('https://mois-du-daron.example')).toEqual({
      name: 'mois-du-daron',
      title: 'Mois du daron',
      version: '1.0.0',
      websiteUrl: 'https://mois-du-daron.example/',
      icons: [
        {
          src: 'https://mois-du-daron.example/icons/icon-192.png',
          mimeType: 'image/png',
          sizes: ['192x192'],
        },
        {
          src: 'https://mois-du-daron.example/icons/icon-512.png',
          mimeType: 'image/png',
          sizes: ['512x512'],
        },
      ],
    });
  });
});
