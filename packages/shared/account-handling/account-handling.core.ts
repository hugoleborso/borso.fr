import type { PasskeyOptions } from '@better-auth/passkey';
import type { BetterAuthOptions, BetterAuthPlugin, DBFieldAttribute } from 'better-auth';
import type { AnonymousOptions } from 'better-auth/plugins/anonymous';
import type { UsernameOptions } from 'better-auth/plugins/username';
import { describeThrownValue, listKnownTexts } from '../observability/thrown-value.core';

export const ACCOUNT_HANDLING_BASE_PATH = '/';

const TEXT_FAILURE_TYPE = 'FailureLoggedAsText';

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

export type AccountEmailKind = 'password-reset';

export interface AccountEmail {
  readonly kind: AccountEmailKind;
  readonly to: string;
  readonly name: string;
  readonly token: string;
}

export type SendAccountEmail = (email: AccountEmail) => Promise<void>;

export type RecordAccountHandlingFailure = (
  fields: Readonly<Record<string, readonly string[]>>,
) => void;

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
  readonly allowsPasswordSignUp?: boolean;
  readonly sendAccountEmail?: SendAccountEmail;
  readonly recordFailure: RecordAccountHandlingFailure;
  readonly socialProviders?: { readonly google?: { readonly clientId: string } };
  readonly userAdditionalFields?: Fields;
  readonly plugins: Plugins;
}

export interface BetterAuthAssembly {
  readonly secret: string;
  readonly database: BetterAuthOptions['database'];
  readonly generateId: () => string;
  readonly printWarning: (message: string) => void;
}

export type AssembledBetterAuthOptions<
  Plugins extends BetterAuthPlugin[],
  Fields extends UserAdditionalFields,
> = BetterAuthOptions & {
  plugins: Plugins;
  user: NonNullable<BetterAuthOptions['user']> & { additionalFields?: Fields };
};

interface AccountUser {
  readonly email: string;
  readonly name: string;
}

interface AccountEmailRequest {
  readonly user: AccountUser;
  readonly token: string;
}

function sendingAccountEmail(send: SendAccountEmail, kind: AccountEmailKind) {
  return async (request: AccountEmailRequest): Promise<void> => {
    await send({ kind, to: request.user.email, name: request.user.name, token: request.token });
  };
}

function buildEmailAndPassword(
  settings: AccountHandlingSettings<BetterAuthPlugin[], UserAdditionalFields>,
): NonNullable<BetterAuthOptions['emailAndPassword']> {
  const { passwordHashing, sendAccountEmail } = settings;
  if (passwordHashing === undefined) return { enabled: false, disableSignUp: true };
  return {
    enabled: true,
    disableSignUp: settings.allowsPasswordSignUp !== true,
    minPasswordLength: passwordHashing.minLength,
    maxPasswordLength: passwordHashing.maxLength,
    password: { hash: passwordHashing.hash, verify: passwordHashing.verify },
    ...(sendAccountEmail === undefined
      ? {}
      : {
          sendResetPassword: sendingAccountEmail(sendAccountEmail, 'password-reset'),
          revokeSessionsOnPasswordReset: true,
        }),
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

function buildFailureFields(error: Error): Readonly<Record<string, readonly string[]>> {
  const failure = describeThrownValue(error);
  return {
    'account_handling.failure_types': [failure.type],
    'account_handling.failure_codes': listKnownTexts(failure.code),
    'account_handling.failed_queries': listKnownTexts(failure.failedQuery),
    'account_handling.failure_stacks': listKnownTexts(failure.stack),
  };
}

function selectLoggedError(logged: unknown): unknown {
  if (logged instanceof Error) return logged;
  return typeof logged === 'object' && logged !== null && 'error' in logged
    ? logged.error
    : undefined;
}

function buildTextFailure(): Error {
  const failure = new Error(TEXT_FAILURE_TYPE);
  failure.name = TEXT_FAILURE_TYPE;
  return failure;
}

function listLoggedFailures(level: string, logged: readonly unknown[]): readonly Error[] {
  const errors = logged.map(selectLoggedError).filter((error) => error instanceof Error);
  return errors.length === 0 && level === 'error' ? [buildTextFailure()] : errors;
}

function buildFailureReporting(
  recordFailure: RecordAccountHandlingFailure,
  printWarning: BetterAuthAssembly['printWarning'],
): Required<Pick<BetterAuthOptions, 'logger' | 'onAPIError'>> {
  return {
    logger: {
      log: (level, message, ...details: readonly unknown[]) => {
        for (const failure of listLoggedFailures(level, [message, ...details])) {
          recordFailure(buildFailureFields(failure));
        }
        if (level === 'warn') printWarning(message);
      },
    },
    onAPIError: { throw: true },
  };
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
    emailAndPassword: buildEmailAndPassword(settings),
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
    ...buildFailureReporting(settings.recordFailure, assembly.printWarning),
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

export interface AnonymousLink {
  readonly anonymousUserId: string;
  readonly newUserId: string;
}

export interface AnonymousSettings {
  readonly placeholderEmailDomain: string;
  readonly onLink: (link: AnonymousLink) => Promise<void>;
}

export interface AnonymousLinkEvent {
  readonly anonymousUser: { readonly user: { readonly id: string } };
  readonly newUser: { readonly user: { readonly id: string } };
}

export function linkAnonymousUser(settings: AnonymousSettings) {
  return async ({ anonymousUser, newUser }: AnonymousLinkEvent): Promise<void> => {
    await settings.onLink({ anonymousUserId: anonymousUser.user.id, newUserId: newUser.user.id });
  };
}

export function buildAnonymousOptions(settings: AnonymousSettings): AnonymousOptions {
  return {
    emailDomainName: settings.placeholderEmailDomain,
    onLinkAccount: linkAnonymousUser(settings),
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
