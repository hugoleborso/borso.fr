import { suggestAvatar } from '@domain/pirate-avatar.core';
import { describe, expect, it } from 'vitest';
import { refusePlayerWrite, selectPlayerChanges } from './player-write.core';

const LEA = {
  id: 'p2',
  seat: 1,
  name: 'Léa',
  icon: 'bird',
  color: 'ice',
  avatar: JSON.stringify(suggestAvatar(5)),
} as const;
const MAX = { ...LEA, id: 'p3', seat: 2, name: 'Max' } as const;
const SEATS = [MAX, LEA];
const SEEN_LEA = { name: 'Léa', icon: 'bird', color: 'ice', avatar: suggestAvatar(5) } as const;

const PLAYER_CHANGES = [
  {
    field: 'name',
    change: { name: 'Anna' },
    agreed: { name: 'Anna' },
    other: { name: 'Zoé' },
  },
  {
    field: 'icon',
    change: { icon: 'crown' },
    agreed: { icon: 'crown' },
    other: { icon: 'skull' },
  },
  {
    field: 'color',
    change: { color: 'sky' },
    agreed: { color: 'sky' },
    other: { color: 'gold' },
  },
  {
    field: 'avatar',
    change: { avatar: suggestAvatar(6) },
    agreed: { avatar: JSON.stringify(suggestAvatar(6)) },
    other: { avatar: JSON.stringify(suggestAvatar(7)) },
  },
] as const;

// @FollowsBlueprint test-pure-unit
describe('refusePlayerWrite', () => {
  it('refuses a player who is not at the table', () => {
    expect(refusePlayerWrite(SEATS, 'stranger', { name: 'Anna', seen: SEEN_LEA })).toBe(
      'player-not-found',
    );
  });

  it.each(PLAYER_CHANGES)(
    'lets the $field change from the one its author saw, and refuses it from another',
    ({ change, other }) => {
      const write = { ...change, seen: SEEN_LEA };
      expect(refusePlayerWrite(SEATS, 'p2', write)).toBeNull();
      expect(refusePlayerWrite([MAX, { ...LEA, ...other }], 'p2', write)).toBe('player-changed');
    },
  );

  it.each(PLAYER_CHANGES)('takes a $field another phone already wrote', ({ change, agreed }) => {
    const seats = [MAX, { ...LEA, ...agreed }];
    expect(refusePlayerWrite(seats, 'p2', { ...change, seen: SEEN_LEA })).toBeNull();
  });

  it.each(PLAYER_CHANGES)('refuses a $field written without the one seen', ({ change }) => {
    expect(refusePlayerWrite(SEATS, 'p2', change)).toBe('value-out-of-range');
  });

  it('looks at the fields it writes only, whatever the others became', () => {
    const seats = [MAX, { ...LEA, name: 'Zoé', avatar: null }];
    expect(refusePlayerWrite(seats, 'p2', { color: 'sky', seen: SEEN_LEA })).toBeNull();
  });

  it('refuses two fields written together when one changed, or was written without the one seen', () => {
    const changes = { name: 'Anna', color: 'sky' } as const;
    const seats = [MAX, { ...LEA, color: 'gold' } as const];
    expect(refusePlayerWrite(seats, 'p2', { ...changes, seen: SEEN_LEA })).toBe('player-changed');
    expect(refusePlayerWrite(SEATS, 'p2', { ...changes, seen: { name: 'Léa' } })).toBe(
      'value-out-of-range',
    );
  });

  it('compares a seat that stored no pirate by the one its seat suggests', () => {
    const seats = [{ ...LEA, avatar: null }];
    const avatar = suggestAvatar(6);
    const suggested = { avatar: suggestAvatar(1) };
    expect(refusePlayerWrite(seats, 'p2', { avatar, seen: suggested })).toBeNull();
    expect(refusePlayerWrite(seats, 'p2', { avatar, seen: SEEN_LEA })).toBe('player-changed');
  });
});

describe('selectPlayerChanges', () => {
  it('changes only the fields it was sent', () => {
    expect(selectPlayerChanges({})).toStrictEqual({});
    expect(selectPlayerChanges({ name: 'Anna' })).toStrictEqual({ name: 'Anna' });
    expect(selectPlayerChanges({ icon: 'crown', color: 'sky' })).toStrictEqual({
      icon: 'crown',
      color: 'sky',
    });
  });

  it('writes a new pirate as the text of the column', () => {
    expect(selectPlayerChanges({ avatar: suggestAvatar(2) })).toStrictEqual({
      avatar: JSON.stringify(suggestAvatar(2)),
    });
  });
});
