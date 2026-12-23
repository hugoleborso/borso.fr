import { oauthProvider } from '@better-auth/oauth-provider';
import { buildOAuthServerOptions } from './oauth-server.core';

export type OAuthServerPlugin = ReturnType<
  typeof oauthProvider<ReturnType<typeof buildOAuthServerOptions>>
>;

// @FollowsBlueprint adapter-external-service
export function buildOAuthServerPlugin(consentPage: string): OAuthServerPlugin {
  return oauthProvider(buildOAuthServerOptions(consentPage));
}
