import { beforeEach, describe, expect, it } from 'vitest';
import {
  buildAuthenticatedApp,
  createMemberDirectly,
  giveMemberCredentials,
  jsonRequest,
  loginAsMember,
  TEST_PASSWORD,
} from '../../../test/auth-utils';
import { testDatabase, truncateAllTables } from '../../../test/database-utils';
import { givePasskey } from '../../../test/passkey-utils';
import { findCredentialByMemberId, listPasskeysForMember } from './credentials.repository';
import { createCredentialForMember } from './credentials.service';

async function enrol(memberId: string, username: string) {
  return await createCredentialForMember({
    memberId,
    username,
    password: TEST_PASSWORD,
    now: new Date(),
  });
}

// @FollowsBlueprint test-back-e2e
describe('credentials cascade (back-e2e)', () => {
  beforeEach(async () => {
    await truncateAllTables(testDatabase());
  });

  it('deletes a member credential with the member it belongs to', async () => {
    const { app, cookieHeader, memberId } = await buildAuthenticatedApp();
    expect(await findCredentialByMemberId(memberId)).not.toBeNull();

    const removed = await jsonRequest(app, `/api/members/${memberId}`, {
      method: 'DELETE',
      cookieHeader,
    });
    expect(removed.status).toBe(200);
    expect(await findCredentialByMemberId(memberId)).toBeNull();
  });

  it('deletes the passkeys of a member with the member they belong to', async () => {
    const { app, cookieHeader, memberId } = await buildAuthenticatedApp();
    await givePasskey(memberId);
    expect(await listPasskeysForMember(memberId)).toHaveLength(1);

    const removed = await jsonRequest(app, `/api/members/${memberId}`, {
      method: 'DELETE',
      cookieHeader,
    });

    expect(removed.status).toBe(200);
    expect(await listPasskeysForMember(memberId)).toEqual([]);
  });

  it('answers username-taken or already-enrolled to the loser of two enrolments racing for one row', async () => {
    const { app } = await buildAuthenticatedApp();
    const hugoId = await createMemberDirectly(app, 'Hugo');
    const leaId = await createMemberDirectly(app, 'Léa');
    const adaId = await createMemberDirectly(app, 'Ada');

    const oneUsername = await Promise.all([enrol(hugoId, 'hugo'), enrol(leaId, 'hugo')]);
    const oneMember = await Promise.all([enrol(adaId, 'ada'), enrol(adaId, 'ada-again')]);

    expect(oneUsername.map((outcome) => outcome.kind).toSorted()).toEqual(['ok', 'username-taken']);
    expect(oneMember.map((outcome) => outcome.kind).toSorted()).toEqual(['already-enrolled', 'ok']);
  });

  it('stores a new username trimmed and lowercase, so the member signs in as typed', async () => {
    const { app } = await buildAuthenticatedApp();
    const memberId = await createMemberDirectly(app, 'Hugo');
    await giveMemberCredentials({ memberId, username: ' Hugo ' });

    expect((await findCredentialByMemberId(memberId))?.username).toBe('hugo');
    expect((await loginAsMember(app, 'Hugo ')).status).toBe(200);
  });
});
