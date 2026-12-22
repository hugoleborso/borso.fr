import { oauthProvider } from '@better-auth/oauth-provider';
import { buildOAuthServerOptions, type OAuthServerSettings } from './oauth-server.core';

export type OAuthServerPlugin = ReturnType<
  typeof oauthProvider<ReturnType<typeof buildOAuthServerOptions>>
>;

// @FollowsBlueprint adapter-external-service
export function buildOAuthServerPlugin(settings: OAuthServerSettings): OAuthServerPlugin {
  return oauthProvider(buildOAuthServerOptions(settings));
}
