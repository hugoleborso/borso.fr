import { suggestAvatar } from '@domain/pirate-avatar.core';
import { describe, expect, it } from 'vitest';
import type { CellEdit, EntryEdit, PlayerEdit } from './game-edits.core';
import { describeRefusedWrite } from './refused-write.core';
import type { GameView } from './game-view.core';

const GAME: GameView = {
  joinCode: 'BRIG',
  phase: 'scoring',
  currentRound: 1,
  players: [
    { id: 'p1', seat: 0, name: 'Hugo', icon: 'skull', color: 'gold', avatar: suggestAvatar(0) },
    { id: 'p2', seat: 1, name: 'Léa', icon: 'bird', color: 'ice', avatar: suggestAvatar(1) },
  ],
  rounds: [],
  revision: 1,
  hasExpansion: true,
  readAt: '2027-01-02T10:00:00.000Z',
};

const describeEntry = (edit: EntryEdit) =>
  describeRefusedWrite(GAME, { kind: 'entry', roundNumber: 1, playerId: 'p2', edit });

const describePlayer = (edit: PlayerEdit) =>
  describeRefusedWrite(GAME, { kind: 'player', playerId: 'p2', edit });

const describeMadeBid = (seen: CellEdit) => describeEntry({ isMissed: false, tricks: null, seen });

// @FollowsBlueprint test-pure-unit
describe('describeRefusedWrite', () => {
  it.each([
    { edit: { bid: 3 }, key: 'refused.bid', value: '3' },
    { edit: { bidAdjustment: 1 }, key: 'refused.harry', value: '+1' },
    { edit: { rascalBet: 20 }, key: 'refused.rascal', value: '20' },
    { edit: { isMissed: true, tricks: 4 }, key: 'refused.tricks', value: '4' },
    { edit: { isMissed: true }, key: 'refused.missed', value: '' },
    { edit: { bonuses: { loot: 2 } }, key: 'refused.cards.loot', value: '2' },
    { edit: { bonuses: { expansionEight: 0 } }, key: 'refused.cards.expansionEight', value: '0' },
  ] as const)('names the player and what $edit typed', ({ edit, key, value }) => {
    expect(describeEntry(edit)).toStrictEqual({ name: 'Léa', key, value });
  });

  it('counts the tricks of a made bid from the bid and the adjustment its author saw', () => {
    expect(describeMadeBid({ bid: 2, bidAdjustment: 1 })).toStrictEqual({
      name: 'Léa',
      key: 'refused.tricks',
      value: '3',
    });
    expect(describeMadeBid({ bid: null })).toStrictEqual({
      name: 'Léa',
      key: 'refused.tricks',
      value: '–',
    });
  });

  it.each([
    { edit: { name: 'Anna' }, key: 'refused.name', value: 'Anna' },
    { edit: { color: 'sky' }, key: 'refused.colors.sky', value: '' },
    { edit: { avatar: suggestAvatar(3) }, key: 'refused.pirate', value: '' },
  ] as const)('names the player its author saw and the field of $edit', ({ edit, key, value }) => {
    expect(describePlayer({ ...edit, seen: { name: 'Zoé' } })).toStrictEqual({
      name: 'Zoé',
      key,
      value,
    });
    expect(describePlayer(edit)).toStrictEqual({ name: 'Léa', key, value });
  });

  it('names nothing for a write of no player, a player gone, or a game not read yet', () => {
    const entry = { kind: 'entry', roundNumber: 1, playerId: 'p2', edit: { bid: 1 } } as const;
    expect(
      describeRefusedWrite(GAME, { kind: 'round', roundNumber: 1, edit: { isKrakenPlayed: true } }),
    ).toBeNull();
    expect(
      describeRefusedWrite(GAME, { kind: 'seat', playerId: 'p2', accountId: 'account-1' }),
    ).toBeNull();
    expect(describeRefusedWrite(GAME, { ...entry, playerId: 'gone' })).toBeNull();
    expect(describeRefusedWrite(undefined, entry)).toBeNull();
  });
});
