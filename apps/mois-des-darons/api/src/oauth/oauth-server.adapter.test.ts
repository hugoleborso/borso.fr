/**
 * @vitest-environment node
 */

import { describe, expect, it } from 'vitest';
import { buildOAuthServerPlugin } from './oauth-server.adapter';

// @FollowsBlueprint test-node-adapter
describe('buildOAuthServerPlugin', () => {
  it('builds the plugin Better Auth expects, sending members to the consent page of the site', () => {
    const plugin = buildOAuthServerPlugin('https://mois-des-darons.example/');
    expect(plugin.id).toBe('oauth-provider');
    expect(plugin.options.scopes).toEqual(['mois-des-darons', 'offline_access']);
    expect(plugin.options.consentPage).toBe('https://mois-des-darons.example/');
  });
});
