import { suggestAvatar } from '@domain/pirate-avatar.core';
import { describe, expect, it } from 'vitest';
import type { GameView } from '../games/games.types';
import { NOTICE_THRESHOLD_BYTES, selectBroadcastMessage } from './broadcast-message.core';

const REVISION = 7;
const NOTICE = { kind: 'game-changed', joinCode: 'BRIG', revision: REVISION };

function aGameNaming(name: string): GameView {
  return {
    joinCode: 'BRIG',
    phase: 'bidding',
    currentRound: 1,
    rematchJoinCode: null,
    revision: REVISION,
    hasExpansion: true,
    players: [
      {
        id: 'p1',
        seat: 0,
        name,
        icon: 'skull',
        color: 'gold',
        avatar: suggestAvatar(0),
        accountId: null,
      },
    ],
    rounds: [],
    readAt: '2027-01-01T10:00:00.000Z',
  };
}

const bytesAroundTheName = Buffer.byteLength(
  JSON.stringify({ kind: 'game', game: aGameNaming('') }),
);
const bytesLeftForTheName = NOTICE_THRESHOLD_BYTES - bytesAroundTheName;

// @FollowsBlueprint test-pure-unit
describe('selectBroadcastMessage', () => {
  it('sends the whole view one byte under the limit', () => {
    const game = aGameNaming('a'.repeat(bytesLeftForTheName - 1));

    expect(selectBroadcastMessage(game)).toStrictEqual({ kind: 'game', game });
  });

  it('sends the notice of the change from the limit on', () => {
    expect(selectBroadcastMessage(aGameNaming('a'.repeat(bytesLeftForTheName)))).toStrictEqual(
      NOTICE,
    );
  });

  it('counts an accented letter as the two bytes it takes on the socket', () => {
    const accented = 'é'.repeat(Math.ceil(bytesLeftForTheName / 2));

    expect(accented.length).toBeLessThan(bytesLeftForTheName);
    expect(selectBroadcastMessage(aGameNaming(accented))).toStrictEqual(NOTICE);
  });
});
