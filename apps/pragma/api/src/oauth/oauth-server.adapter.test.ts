/**
 * @vitest-environment node
 */

import { describe, expect, it } from 'vitest';
import { buildOAuthServerPlugin } from './oauth-server.adapter';

// @FollowsBlueprint test-node-adapter
describe('buildOAuthServerPlugin', () => {
  it('builds the OAuth server plugin Better Auth expects from the settings of the app', () => {
    const plugin = buildOAuthServerPlugin({
      scopes: ['pragma'],
      consentPage: 'https://pragma.example/oauth/consent',
      accessTokenLifetimeSeconds: 3600,
      refreshTokenLifetimeSeconds: 7200,
      refreshReuseIntervalSeconds: 2,
    });
    expect(plugin.id).toBe('oauth-provider');
    expect(plugin.options.scopes).toEqual(['pragma', 'offline_access']);
    expect(plugin.options.consentPage).toBe('https://pragma.example/oauth/consent');
  });
});
