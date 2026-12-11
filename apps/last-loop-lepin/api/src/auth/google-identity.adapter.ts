/**
 * @DependsOnExternal google-identity
 */

import { type Certificates, OAuth2Client } from 'google-auth-library';

const GOOGLE_ISSUERS = ['accounts.google.com', 'https://accounts.google.com'];

export interface GoogleIdentity {
  readonly subject: string;
  readonly email: string;
  readonly emailVerified: boolean;
  readonly displayName: string;
}

export type GoogleCertificateSource = () => Promise<Certificates>;

export type GoogleIdentityVerifier = (
  idToken: string,
  clientId: string,
) => Promise<GoogleIdentity | null>;

let cachedClient: OAuth2Client | null = null;

function getClient(): OAuth2Client {
  // Stryker disable next-line ConditionalExpression: equivalent mutant, since a second client verifies identically and only loses the certificate cache
  if (cachedClient !== null) return cachedClient;
  cachedClient = new OAuth2Client();
  return cachedClient;
}

export async function fetchGoogleCertificates(): Promise<Certificates> {
  const response = await getClient().getFederatedSignonCertsAsync();
  return response.certs;
}

async function readVerifiedClaims(idToken: string, clientId: string, certificates: Certificates) {
  try {
    const ticket = await getClient().verifySignedJwtWithCertsAsync(
      idToken,
      certificates,
      clientId,
      GOOGLE_ISSUERS,
    );
    return ticket.getPayload();
  } catch {
    return undefined;
  }
}

// @FollowsBlueprint external-service-adapter
export async function verifyGoogleIdToken(
  idToken: string,
  clientId: string,
  readCertificates: GoogleCertificateSource = fetchGoogleCertificates,
): Promise<GoogleIdentity | null> {
  const claims = await readVerifiedClaims(idToken, clientId, await readCertificates());
  if (claims?.email === undefined) return null;
  return {
    subject: claims.sub,
    email: claims.email,
    emailVerified: claims.email_verified === true,
    displayName: claims.name ?? claims.email,
  };
}
