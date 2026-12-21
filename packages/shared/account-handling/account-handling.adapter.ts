import { randomUUID } from 'node:crypto';
import { oauthProvider } from '@better-auth/oauth-provider';
import { passkey } from '@better-auth/passkey';
import { type Auth, type BetterAuthPlugin, betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { anonymous } from 'better-auth/plugins/anonymous';
import { username } from 'better-auth/plugins/username';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import {
  type AccountHandlingSettings,
  type AnonymousSettings,
  type AssembledBetterAuthOptions,
  buildAnonymousOptions,
  buildBetterAuthOptions,
  buildOAuthServerOptions,
  buildPasskeyOptions,
  buildUsernameOptions,
  type OAuthServerSettings,
  type PasskeySettings,
  type UserAdditionalFields,
  type UsernameSettings,
} from './account-handling.core';
import type { AccountHandlingTables } from './account-handling.schema';
import { claimSigningSecret } from './signing-secret.repository';

export type {
  AccountEmail,
  AccountEmailKind,
  AccountHandlingSession,
  AnonymousLink,
  AnonymousSettings,
  AfterPasskeyVerification,
  EmailField,
  OAuthServerSettings,
  PasskeyRegistration,
  PasskeySettings,
  PasswordHashing,
  ResolvePasskeyUser,
  SendAccountEmail,
  UserAdditionalFields,
  UsernameSettings,
} from './account-handling.core';

export interface AccountHandlingOptions<
  Plugins extends BetterAuthPlugin[],
  Fields extends UserAdditionalFields = Record<string, never>,
> extends AccountHandlingSettings<Plugins, Fields> {
  readonly database: PostgresJsDatabase<Record<string, unknown>>;
  readonly tables: AccountHandlingTables;
}

export type AccountHandling<
  Plugins extends BetterAuthPlugin[],
  Fields extends UserAdditionalFields = Record<string, never>,
> = Auth<AssembledBetterAuthOptions<Plugins, Fields>>;

export type ReadSigningSecret = (
  database: PostgresJsDatabase<Record<string, unknown>>,
) => Promise<string>;

// @FollowsBlueprint adapter-external-service
export function createAccountHandling<
  Plugins extends BetterAuthPlugin[],
  Fields extends UserAdditionalFields = Record<string, never>,
>(
  options: AccountHandlingOptions<Plugins, Fields>,
  readSigningSecret: ReadSigningSecret = claimSigningSecret,
): () => Promise<AccountHandling<Plugins, Fields>> {
  let pending: Promise<AccountHandling<Plugins, Fields>> | null = null;
  const build = async (): Promise<AccountHandling<Plugins, Fields>> => {
    const secret = await readSigningSecret(options.database);
    const database = drizzleAdapter(options.database, {
      provider: 'pg',
      schema: { ...options.tables },
    });
    return betterAuth<AssembledBetterAuthOptions<Plugins, Fields>>(
      buildBetterAuthOptions(options, { secret, database, generateId: randomUUID }),
    );
  };
  return async () => {
    pending ??= build().catch((error: unknown) => {
      pending = null;
      throw error;
    });
    return await pending;
  };
}

export type PasskeyPlugin = ReturnType<typeof passkey>;

export function buildPasskeyPlugin(settings: PasskeySettings): PasskeyPlugin {
  return passkey(buildPasskeyOptions(settings));
}

export type AnonymousPlugin = ReturnType<typeof anonymous>;

export function buildAnonymousPlugin(settings: AnonymousSettings): AnonymousPlugin {
  return anonymous(buildAnonymousOptions(settings));
}

export type UsernamePlugin = ReturnType<typeof username>;

export function buildUsernamePlugin(settings: UsernameSettings): UsernamePlugin {
  return username(buildUsernameOptions(settings));
}

export type OAuthServerPlugin = ReturnType<
  typeof oauthProvider<ReturnType<typeof buildOAuthServerOptions>>
>;

export function buildOAuthServerPlugin(settings: OAuthServerSettings): OAuthServerPlugin {
  return oauthProvider(buildOAuthServerOptions(settings));
}
