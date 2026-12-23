import { describe, expect, it } from 'vitest';
import {
  composeAssistantAddress,
  composePortraitAddress,
  composeProofAddress,
  selectApiBase,
} from './api-address.core';

const PREVIEW_API = 'https://mois-des-darons-pr-7-api.preview.borso.fr';

// @FollowsBlueprint test-pure-unit
describe('selectApiBase', () => {
  it.each([undefined, '', 42])('stays on the origin of the page when set to %j', (configured) => {
    expect(selectApiBase(configured)).toBe('/');
  });

  it('takes the API host of a preview, without its trailing slashes', () => {
    expect(selectApiBase(`${PREVIEW_API}//`)).toBe(PREVIEW_API);
  });
});

describe('composePortraitAddress', () => {
  it('gives no address to a member with no photo', () => {
    expect(composePortraitAddress('/', { id: 'm1', photoVersion: null })).toBeNull();
  });

  it('names the version, so a new photo replaces the one the browser kept', () => {
    expect(composePortraitAddress('/', { id: 'm/1', photoVersion: 'a&b' })).toBe(
      '/api/members/m%2F1/photo?v=a%26b',
    );
  });

  it('points at the API host of a preview', () => {
    expect(composePortraitAddress(PREVIEW_API, { id: 'm1', photoVersion: 'v2' })).toBe(
      `${PREVIEW_API}/api/members/m1/photo?v=v2`,
    );
  });
});

describe('composeAssistantAddress', () => {
  it('gives the address of the site, and the API host on a preview', () => {
    const site = 'https://mois-des-darons.borso.fr';
    expect(composeAssistantAddress('/', site)).toBe(`${site}/mcp`);
    expect(composeAssistantAddress(PREVIEW_API, site)).toBe(`${PREVIEW_API}/mcp`);
  });
});

describe('composeProofAddress', () => {
  it('points at the proof of one success, here and on a preview', () => {
    expect(composeProofAddress('/', 's/1')).toBe('/api/successes/s%2F1/proof');
    expect(composeProofAddress(PREVIEW_API, 's1')).toBe(`${PREVIEW_API}/api/successes/s1/proof`);
  });
});
