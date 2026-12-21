import type { OAuthOptions, Scope } from '@better-auth/oauth-provider';
import type { PasskeyOptions } from '@better-auth/passkey';
import type { BetterAuthOptions, BetterAuthPlugin, DBFieldAttribute } from 'better-auth';
import type { UsernameOptions } from 'better-auth/plugins/username';
import { OFFLINE_ACCESS_SCOPE } from './oauth-path-alias.utils';
import { hashTokenHex } from './token-hash.utils';

export const ACCOUNT_HANDLING_BASE_PATH = '/';

const AUTHORIZATION_CODE_LIFETIME_SECONDS = 60;
const MILLISECONDS_PER_SECOND = 1000;

export const AUTHORIZATION_CODE_LIFETIME_MS =
  AUTHORIZATION_CODE_LIFETIME_SECONDS * MILLISECONDS_PER_SECOND;

export type UserAdditionalFields = Record<string, DBFieldAttribute>;

export type EmailField = 'email' | 'login' | 'username';

export interface AccountHandlingSession {
  readonly cookieName: string;
  readonly lifetimeSeconds: number;
  readonly sameSite: 'strict' | 'lax' | 'none';
  readonly secure: boolean;
}

export interface PasswordHashing {
  readonly hash: (password: string) => Promise<string>;
  readonly verify: (input: { hash: string; password: string }) => Promise<boolean>;
  readonly minLength: number;
  readonly maxLength: number;
}

export interface AccountHandlingSettings<
  Plugins extends BetterAuthPlugin[],
  Fields extends UserAdditionalFields,
> {
  readonly appName: string;
  readonly baseUrl: string;
  readonly trustedOrigins: readonly string[];
  readonly emailField: EmailField;
  readonly session: AccountHandlingSession;
  readonly passwordHashing?: PasswordHashing;
  readonly socialProviders?: { readonly google?: { readonly clientId: string } };
  readonly userAdditionalFields?: Fields;
  readonly plugins: Plugins;
}

export interface BetterAuthAssembly {
  readonly secret: string;
  readonly database: BetterAuthOptions['database'];
  readonly generateId: () => string;
}

export type AssembledBetterAuthOptions<
  Plugins extends BetterAuthPlugin[],
  Fields extends UserAdditionalFields,
> = BetterAuthOptions & {
  plugins: Plugins;
  user: NonNullable<BetterAuthOptions['user']> & { additionalFields?: Fields };
};

function buildEmailAndPassword(
  passwordHashing: PasswordHashing | undefined,
): NonNullable<BetterAuthOptions['emailAndPassword']> {
  if (passwordHashing === undefined) return { enabled: false, disableSignUp: true };
  return {
    enabled: true,
    disableSignUp: true,
    minPasswordLength: passwordHashing.minLength,
    maxPasswordLength: passwordHashing.maxLength,
    password: { hash: passwordHashing.hash, verify: passwordHashing.verify },
  };
}

function buildSocialProviders(
  socialProviders: AccountHandlingSettings<
    BetterAuthPlugin[],
    UserAdditionalFields
  >['socialProviders'],
): BetterAuthOptions['socialProviders'] {
  const google = socialProviders?.google;
  return google === undefined ? {} : { google: { clientId: google.clientId } };
}

// @FollowsBlueprint core-decision
export function buildBetterAuthOptions<
  Plugins extends BetterAuthPlugin[],
  Fields extends UserAdditionalFields,
>(
  settings: AccountHandlingSettings<Plugins, Fields>,
  assembly: BetterAuthAssembly,
): AssembledBetterAuthOptions<Plugins, Fields> {
  return {
    appName: settings.appName,
    baseURL: settings.baseUrl,
    basePath: ACCOUNT_HANDLING_BASE_PATH,
    secret: assembly.secret,
    database: assembly.database,
    trustedOrigins: [...settings.trustedOrigins],
    emailAndPassword: buildEmailAndPassword(settings.passwordHashing),
    socialProviders: buildSocialProviders(settings.socialProviders),
    user: {
      fields: { email: settings.emailField },
      additionalFields: settings.userAdditionalFields,
      deleteUser: { enabled: false },
    },
    account: { accountLinking: { enabled: false } },
    session: {
      expiresIn: settings.session.lifetimeSeconds,
      freshAge: 0,
      disableSessionRefresh: true,
    },
    rateLimit: { enabled: false },
    advanced: {
      useSecureCookies: false,
      cookies: { session_token: { name: settings.session.cookieName } },
      defaultCookieAttributes: {
        sameSite: settings.session.sameSite,
        secure: settings.session.secure,
      },
      database: { generateId: assembly.generateId },
    },
    plugins: settings.plugins,
  };
}

export type ResolvePasskeyUser = NonNullable<
  NonNullable<PasskeyOptions['registration']>['resolveUser']
>;

export type AfterPasskeyVerification = NonNullable<
  NonNullable<PasskeyOptions['registration']>['afterVerification']
>;

export type PasskeyRegistration =
  | { readonly kind: 'session' }
  | {
      readonly kind: 'resolved';
      readonly resolveUser: ResolvePasskeyUser;
      readonly afterVerification: AfterPasskeyVerification;
    };

export interface PasskeySettings {
  readonly relyingPartyId: string;
  readonly origins: readonly string[];
  readonly userVerification: 'preferred' | 'required';
  readonly registration: PasskeyRegistration;
}

function buildPasskeyRegistration(
  registration: PasskeyRegistration,
): NonNullable<PasskeyOptions['registration']> {
  if (registration.kind === 'session') return { requireSession: true };
  return {
    requireSession: false,
    resolveUser: registration.resolveUser,
    afterVerification: registration.afterVerification,
  };
}

export function buildPasskeyOptions(settings: PasskeySettings): PasskeyOptions {
  return {
    rpID: settings.relyingPartyId,
    origin: [...settings.origins],
    authenticatorSelection: { userVerification: settings.userVerification },
    registration: buildPasskeyRegistration(settings.registration),
  };
}

export interface UsernameSettings {
  readonly isValidUsername: (username: string) => boolean;
  readonly minLength: number;
  readonly maxLength: number;
}

export function buildUsernameOptions(settings: UsernameSettings): UsernameOptions {
  return {
    minUsernameLength: settings.minLength,
    maxUsernameLength: settings.maxLength,
    usernameValidator: settings.isValidUsername,
  };
}

export interface OAuthServerSettings {
  readonly scopes: readonly string[];
  readonly consentPage: string;
  readonly accessTokenLifetimeSeconds: number;
  readonly refreshTokenLifetimeSeconds: number;
  readonly refreshReuseIntervalSeconds: number;
}

export function buildOAuthServerOptions(settings: OAuthServerSettings): OAuthOptions<Scope[]> {
  const scopes: Scope[] = [...settings.scopes, OFFLINE_ACCESS_SCOPE];
  return {
    disableJwtPlugin: true,
    storeTokens: { hash: hashTokenHex },
    allowDynamicClientRegistration: true,
    allowUnauthenticatedClientRegistration: true,
    enforcePerClientResources: false,
    loginPage: settings.consentPage,
    consentPage: settings.consentPage,
    scopes,
    clientRegistrationDefaultScopes: scopes,
    accessTokenExpiresIn: settings.accessTokenLifetimeSeconds,
    refreshTokenExpiresIn: settings.refreshTokenLifetimeSeconds,
    refreshTokenReuseInterval: settings.refreshReuseIntervalSeconds,
    codeExpiresIn: AUTHORIZATION_CODE_LIFETIME_SECONDS,
  };
}
