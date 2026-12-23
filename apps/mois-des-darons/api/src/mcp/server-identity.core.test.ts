import { describe, expect, it } from 'vitest';
import { describeServerIdentity } from './server-identity.core';

// @FollowsBlueprint test-pure-unit
describe('describeServerIdentity', () => {
  it('names the application and points its website and both icons at the site it is given', () => {
    expect(describeServerIdentity('https://mois-des-darons.example')).toEqual({
      name: 'mois-des-darons',
      title: 'Mois des darons',
      version: '1.0.0',
      websiteUrl: 'https://mois-des-darons.example/',
      icons: [
        {
          src: 'https://mois-des-darons.example/icons/icon-192.png',
          mimeType: 'image/png',
          sizes: ['192x192'],
        },
        {
          src: 'https://mois-des-darons.example/icons/icon-512.png',
          mimeType: 'image/png',
          sizes: ['512x512'],
        },
      ],
    });
  });
});
