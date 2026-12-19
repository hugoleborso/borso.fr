import { randomBytes, randomUUID } from 'node:crypto';
import { hashTokenHex } from '@borso/shared/account-handling/token-hash';
import { readCredentialOfMember } from '../auth/credentials.service';
import {
  MILLISECONDS_PER_DAY,
  MILLISECONDS_PER_SECOND,
  MINUTES_PER_HOUR,
  PRAGMA_SCOPE,
  SECONDS_PER_MINUTE,
} from '../oauth/oauth.core';
import { SEED_ASSISTANT_GRANT } from './test-seed-assistant-grant.core';
import { insertSeedAssistantGrant } from './test-seed.repository';

const SEED_TOKEN_BYTES = 32;
const MILLISECONDS_PER_MINUTE = SECONDS_PER_MINUTE * MILLISECONDS_PER_SECOND;
const SEED_ACCESS_TOKEN_LIFETIME_MS = MINUTES_PER_HOUR * MILLISECONDS_PER_MINUTE;
const SEED_REFRESH_TOKEN_LIFETIME_DAYS = 90;
const SEED_REFRESH_TOKEN_LIFETIME_MS = SEED_REFRESH_TOKEN_LIFETIME_DAYS * MILLISECONDS_PER_DAY;
const SEED_ASSISTANT_SCOPE = PRAGMA_SCOPE;
const OFFLINE_ACCESS_SCOPE = 'offline_access';

function mintSeedTokenHash(): string {
  return hashTokenHex(randomBytes(SEED_TOKEN_BYTES).toString('base64url'));
}

// @FollowsBlueprint service-orchestration
export async function seedAssistantGrant(
  memberIdByName: ReadonlyMap<string, string>,
  now: Date,
): Promise<string> {
  const memberId = memberIdByName.get(SEED_ASSISTANT_GRANT.memberFirstName);
  if (memberId === undefined) throw new Error('the seeded assistant grant names no seeded member');
  const credential = await readCredentialOfMember(memberId);
  if (credential === null)
    throw new Error('the seeded assistant grant names a member with no credential');
  const clientId = randomUUID();
  const refreshTokenId = randomUUID();
  const consentId = randomUUID();
  const scopes = [SEED_ASSISTANT_SCOPE, OFFLINE_ACCESS_SCOPE];
  await insertSeedAssistantGrant({
    client: {
      id: clientId,
      clientId,
      name: SEED_ASSISTANT_GRANT.clientName,
      redirectUris: [SEED_ASSISTANT_GRANT.redirectUri],
      tokenEndpointAuthMethod: 'none',
      grantTypes: ['authorization_code', 'refresh_token'],
      responseTypes: ['code'],
      scopes,
      requirePKCE: true,
      createdAt: now,
      updatedAt: now,
    },
    refreshToken: {
      id: refreshTokenId,
      token: mintSeedTokenHash(),
      clientId,
      userId: memberId,
      scopes,
      expiresAt: new Date(now.getTime() + SEED_REFRESH_TOKEN_LIFETIME_MS),
      createdAt: now,
      authTime: now,
    },
    accessToken: {
      id: randomUUID(),
      token: mintSeedTokenHash(),
      clientId,
      userId: memberId,
      refreshId: refreshTokenId,
      scopes,
      expiresAt: new Date(now.getTime() + SEED_ACCESS_TOKEN_LIFETIME_MS),
      createdAt: now,
    },
    consent: { id: consentId, clientId, userId: memberId, scopes, createdAt: now, updatedAt: now },
    use: {
      consentId,
      lastUsedAt: new Date(
        now.getTime() - SEED_ASSISTANT_GRANT.lastUsedMinutesAgo * MILLISECONDS_PER_MINUTE,
      ),
    },
  });
  return clientId;
}
