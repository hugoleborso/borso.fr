import { holdWritesToTable } from '@borso/shared/persistence/database/lock-waiters';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  addGroupMember,
  Browser,
  createPasskey,
  joinAs,
  listSeatPlayers,
  readMe,
  readPlayer,
  registerPasskey,
  signInWithPasskey,
} from '../../../test/account-utils';
import {
  abortCommitsWritingTable,
  runSecondWhileFirstWaitsOnHold,
  truncateAllTables,
} from '../../../test/database-utils';
import {
  CLASSIC_SETTINGS,
  hostAGame,
  readGameView,
  readSeatToken,
  startTheGame,
} from '../../../test/game-utils';

const holdSignInAfterItsSeats = holdWritesToTable('friend_group_member');

async function makeOwner() {
  const phone = new Browser();
  await phone.request('POST', '/api/accounts/guest', { nickname: 'Ada' });
  const authenticator = createPasskey();
  const owner = await readPlayer(await registerPasskey(phone, authenticator));
  return { phone, authenticator, owner };
}

async function hostForThree() {
  return await hostAGame({ settings: { ...CLASSIC_SETTINGS, seatCount: 3 } });
}

async function seatGuest(code: string): Promise<Browser> {
  const guest = new Browser();
  await joinAs(guest, code, 'Ada');
  return guest;
}

async function listGuestSeatPlayers(code: string): Promise<readonly (string | null)[]> {
  const [, ...guests] = await listSeatPlayers(code);
  return guests;
}

async function joinAGroup(guest: Browser): Promise<void> {
  await addGroupMember('group-1', (await readMe(guest))?.id ?? '');
}

// @FollowsBlueprint test-repository-integration
describe('movePlayerRecords', () => {
  beforeEach(async () => {
    await truncateAllTables();
  });

  it('keeps one seat for an account that joins a table while its guest there signs in', async () => {
    const { phone, authenticator, owner } = await makeOwner();
    const hosted = await hostForThree();
    const laptop = await seatGuest(hosted.code);
    await joinAGroup(laptop);
    const [signedIn, joined] = await runSecondWhileFirstWaitsOnHold(
      holdSignInAfterItsSeats,
      async () => await signInWithPasskey(laptop, authenticator),
      async () => await joinAs(phone, hosted.code, 'Ada'),
    );
    expect(signedIn.status).toBe(200);
    expect(await listGuestSeatPlayers(hosted.code)).toEqual([owner.id]);
    expect(joined).toMatchObject({ view: { viewer: { kind: 'seat', seat: 1 } } });
  });

  it.each(['lobby', 'live'] as const)(
    'keeps one seat for an account two guests of one table sign in to at once, in a %s game',
    async (status) => {
      const { authenticator, owner } = await makeOwner();
      const hosted = await hostForThree();
      const [first, second] = [await seatGuest(hosted.code), await seatGuest(hosted.code)];
      await joinAGroup(first);
      if (status === 'live') await startTheGame(hosted.code, readSeatToken(hosted));
      expect((await readGameView(hosted.code)).status).toBe(status);
      const answers = await runSecondWhileFirstWaitsOnHold(
        holdSignInAfterItsSeats,
        async () => await signInWithPasskey(first, authenticator),
        async () => await signInWithPasskey(second, authenticator),
      );
      expect(answers.map((answer) => answer.status)).toEqual([200, 200]);
      expect(await listGuestSeatPlayers(hosted.code)).toEqual([owner.id, null]);
    },
  );

  it('moves the seats again when the database aborts its first commit', async () => {
    const { authenticator, owner } = await makeOwner();
    const hosted = await hostForThree();
    const laptop = await seatGuest(hosted.code);
    const removeSimulatedConflict = await abortCommitsWritingTable('game', 1);
    try {
      expect((await signInWithPasskey(laptop, authenticator)).status).toBe(200);
    } finally {
      await removeSimulatedConflict();
    }
    expect(await listGuestSeatPlayers(hosted.code)).toEqual([owner.id]);
  });
});
