import type { Action, ActionRecord, ServerEvent } from '@domain/action.types';
import { describe, expect, it } from 'vitest';
import { actionSchema, advanceSchema, playActionSchema, recordSchema } from './play.schema';

const ACTIONS: readonly Action[] = [
  { type: 'roll' },
  { type: 'end-turn' },
  { type: 'place-settlement', vertex: 12 },
  { type: 'place-road', edge: 3 },
  { type: 'buy-development-card' },
  { type: 'steal', victim: 1 },
  { type: 'play-development-card', card: { kind: 'year-of-plenty', resources: ['ore', 'wool'] } },
  { type: 'play-development-card', card: { kind: 'monopoly', resource: 'wheat' } },
  { type: 'play-progress-card', card: { kind: 'choose-dice', dice: [1, 6] } },
];

const EVENTS: readonly ServerEvent[] = [
  {
    type: 'game-started',
    roster: [{ kind: 'human' }, { kind: 'bot', profile: { level: 'solid', style: 'merchant' } }],
  },
  { type: 'seat-taken-over', seat: 1, reason: 'turn-timer' },
  { type: 'build-window-closed', seat: 0 },
];

function recordOf(action: Action | ServerEvent, outcome: ActionRecord['outcome']): ActionRecord {
  return {
    revision: 4,
    actor: { kind: 'seat', seat: 0 },
    action,
    outcome,
    at: '2026-12-20T10:00:00.000Z',
    revisionSeen: 3,
  };
}

// @FollowsBlueprint test-pure-unit
describe('actionSchema', () => {
  it.each(ACTIONS)('reads back the action $type as it was sent', (action) => {
    expect(actionSchema.parse(action)).toStrictEqual(action);
  });

  it('refuses an action type the rules do not know', () => {
    expect(actionSchema.safeParse({ type: 'flip-table' }).success).toBe(false);
  });

  it('refuses a die face no die has', () => {
    const sevenFaced = {
      type: 'play-progress-card',
      card: { kind: 'choose-dice', dice: [1, 7] },
    };
    expect(actionSchema.safeParse(sevenFaced).success).toBe(false);
  });
});

describe('recordSchema', () => {
  it.each([...ACTIONS, ...EVENTS])('reads back a stored record of $type', (entry) => {
    const record = recordOf(entry, null);
    expect(recordSchema.parse(record)).toStrictEqual(record);
  });

  it('reads back every outcome the server draws', () => {
    const record = recordOf(
      { type: 'roll' },
      {
        firstSeat: 1,
        dice: [3, 4],
        developmentCard: 'knight',
        stolenCards: [{ victim: 2, card: 'cloth' }],
        revealedTiles: [
          { tile: 5, terrain: 'brick', numberToken: 8 },
          { tile: 6, terrain: 'desert', numberToken: null },
        ],
      },
    );
    expect(recordSchema.parse(record)).toStrictEqual(record);
  });

  it('refuses a number token no tile carries and a clock record at revision zero', () => {
    const badToken = {
      ...recordOf({ type: 'roll' }, null),
      outcome: { revealedTiles: [{ tile: 5, terrain: 'brick', numberToken: 7 }] },
    };
    expect(recordSchema.safeParse(badToken).success).toBe(false);
    expect(
      recordSchema.safeParse({ ...recordOf({ type: 'roll' }, null), revision: 0 }).success,
    ).toBe(false);
  });
});

describe('the play request bodies', () => {
  it('needs the action and the revision the player saw', () => {
    expect(playActionSchema.parse({ action: { type: 'roll' }, revisionSeen: 2 })).toStrictEqual({
      action: { type: 'roll' },
      revisionSeen: 2,
    });
    expect(playActionSchema.safeParse({ action: { type: 'roll' } }).success).toBe(false);
    expect(advanceSchema.safeParse({ revisionSeen: -1 }).success).toBe(false);
  });
});
