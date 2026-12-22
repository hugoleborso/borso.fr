import type { AccountHandlingSession } from '@borso/shared/account-handling/account-handling';

export type RegistrationAccess = 'session' | 'bootstrap-code' | 'closed';

export type PasskeyRemoval = 'removable' | 'not-found' | 'last';

const DEVELOPMENT_STAGE = 'dev';
const DEVELOPMENT_SITE_ORIGIN = 'http://localhost:5180';
const SESSION_LIFETIME_DAYS = 30;
const SECONDS_PER_DAY = 24 * 60 * 60;
export const SESSION_COOKIE_NAME = 'talos_session';
const DISCOVERABLE_CREDENTIAL = 'required';

export const ACCOUNT_HANDLING_APP_NAME = 'Talos';

export const TALOS_OWNER_USER_ID = 'owner';

export const OWNER_PASSKEY_USER = {
  id: TALOS_OWNER_USER_ID,
  name: 'owner',
  displayName: 'Propriétaire',
} as const;

export const SESSION_LIFETIME_SECONDS = SESSION_LIFETIME_DAYS * SECONDS_PER_DAY;

// @FollowsBlueprint core-decision
export function decideRegistrationAccess(params: {
  readonly hasPasskey: boolean;
  readonly isSignedIn: boolean;
}): RegistrationAccess {
  if (!params.hasPasskey) return 'bootstrap-code';
  return params.isSignedIn ? 'session' : 'closed';
}

function buildProductionOrigin(relyingPartyId: string): string {
  return `https://${relyingPartyId}`;
}

export function selectSiteOrigin(relyingPartyId: string, stage: string | undefined): string {
  return stage === DEVELOPMENT_STAGE
    ? DEVELOPMENT_SITE_ORIGIN
    : buildProductionOrigin(relyingPartyId);
}

export function selectExpectedOrigins(relyingPartyId: string, stage: string | undefined): string[] {
  const productionOrigin = buildProductionOrigin(relyingPartyId);
  return stage === DEVELOPMENT_STAGE
    ? [productionOrigin, DEVELOPMENT_SITE_ORIGIN]
    : [productionOrigin];
}

export function isSecureCookieStage(stage: string | undefined): boolean {
  return stage !== DEVELOPMENT_STAGE;
}

export function selectSessionSettings(stage: string | undefined): AccountHandlingSession {
  return {
    cookieName: SESSION_COOKIE_NAME,
    lifetimeSeconds: SESSION_LIFETIME_SECONDS,
    sameSite: 'strict',
    secure: isSecureCookieStage(stage),
  };
}

export function decidePasskeyRemoval(params: {
  readonly passkeyCount: number;
  readonly isKnown: boolean;
}): PasskeyRemoval {
  if (!params.isKnown) return 'not-found';
  return params.passkeyCount > 1 ? 'removable' : 'last';
}

export interface OwnerRegistrationOptions {
  readonly user: { readonly name: string; readonly displayName: string };
  readonly authenticatorSelection?: object;
}

export function withOwnerRegistrationDefaults<Options extends OwnerRegistrationOptions>(
  options: Options,
) {
  return {
    ...options,
    user: {
      ...options.user,
      name: OWNER_PASSKEY_USER.name,
      displayName: OWNER_PASSKEY_USER.displayName,
    },
    authenticatorSelection: {
      ...options.authenticatorSelection,
      residentKey: DISCOVERABLE_CREDENTIAL,
    },
  };
}
