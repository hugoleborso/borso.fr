import type { SeatController } from '@domain/game-state.types';
import { TAKEOVER_BOT_PROFILE } from '@domain/rules/deadline.core';
import { changeSeat, makeMainPhase } from '@domain/rules/game-fixture.test-utils';
import { buildSeatView } from '@domain/views/seat-view.core';
import { describe, expect, it } from 'vitest';
import { decideBotAction } from '../bots/bot-policy.core';
import {
  chooseForcedSteal,
  decideDueBotMove,
  DRAW_RESOLUTION,
  drawWithPick,
  readBotProfile,
  resolveDueEntry,
} from './bot-driver.core';

const BEGINNER: SeatController = {
  kind: 'bot',
  profile: { level: 'beginner', style: 'merchant' },
};
const ABSENT: SeatController = {
  kind: 'taken-over',
  reason: 'absent',
  since: '2026-12-20T09:59:00.000Z',
};
const noDraw = () => 0;

// @FollowsBlueprint test-pure-unit
describe('readBotProfile', () => {
  it('reads the profile of a bot, Amateur for a taken over seat, and none for a human', () => {
    expect(readBotProfile(BEGINNER)).toStrictEqual({ level: 'beginner', style: 'merchant' });
    expect(readBotProfile(ABSENT)).toStrictEqual(TAKEOVER_BOT_PROFILE);
    expect(TAKEOVER_BOT_PROFILE.level).toBe('casual');
    expect(readBotProfile({ kind: 'human' })).toBeNull();
  });
});

describe('drawWithPick', () => {
  it('turns an index picked among a fixed resolution into a number between 0 and 1', () => {
    const sizes: number[] = [];
    const draw = drawWithPick((size) => {
      sizes.push(size);
      return size / 4;
    });
    expect(draw()).toBe(0.25);
    expect(sizes).toStrictEqual([DRAW_RESOLUTION]);
  });
});

describe('decideDueBotMove', () => {
  it('lets the bot of the seat decide from its own view, with the takeover profile for a taken seat', () => {
    const state = changeSeat(changeSeat(makeMainPhase(1), 1, { controller: BEGINNER }), 2, {
      controller: ABSENT,
    });
    const view = buildSeatView(state, { kind: 'seat', seat: 1 }, [0]);
    expect(decideDueBotMove(state, 1, [0], noDraw)).toStrictEqual(
      decideBotAction(view, { level: 'beginner', style: 'merchant' }, noDraw),
    );
    expect(decideDueBotMove(state, 1, [0], noDraw)).not.toBeNull();
    const takenOver = {
      ...state,
      turn: { seat: 2, number: 1, hasRolled: true, buildWindow: null },
    };
    expect(decideDueBotMove(takenOver, 2, [], noDraw)).toStrictEqual(
      decideBotAction(
        buildSeatView(takenOver, { kind: 'seat', seat: 2 }, []),
        TAKEOVER_BOT_PROFILE,
        noDraw,
      ),
    );
  });

  it('decides nothing for a human seat', () => {
    expect(decideDueBotMove(makeMainPhase(0), 0, [0], noDraw)).toBeNull();
  });
});

describe('resolveDueEntry', () => {
  it('writes a server event as a clock record', () => {
    expect(
      resolveDueEntry(
        makeMainPhase(),
        { kind: 'event', event: { type: 'seat-resumed', seat: 1 } },
        [],
        noDraw,
      ),
    ).toStrictEqual({ actor: { kind: 'clock' }, entry: { type: 'seat-resumed', seat: 1 } });
  });

  it('writes the move of a bot as a record of the bot, and nothing when it has none', () => {
    const state = changeSeat(makeMainPhase(1), 1, { controller: BEGINNER });
    expect(resolveDueEntry(state, { kind: 'bot', seat: 1 }, [], noDraw)).toStrictEqual({
      actor: { kind: 'bot', seat: 1 },
      entry: decideDueBotMove(state, 1, [], noDraw),
    });
    expect(resolveDueEntry(state, { kind: 'bot', seat: 0 }, [], noDraw)).toBeNull();
  });
});

function stealingAmong(victims: readonly number[]) {
  return {
    ...makeMainPhase(1),
    pending: [{ kind: 'steal' as const, seat: 1, victims }],
  };
}

describe('chooseForcedSteal', () => {
  it('steals for the seat itself, as the bot when a bot plays it, and leaves a choice among several', () => {
    const entry = { type: 'steal', victim: 2 };
    expect(resolveDueEntry(stealingAmong([2]), { kind: 'forced-steal' }, [], noDraw)).toStrictEqual(
      {
        actor: { kind: 'seat', seat: 1 },
        entry,
      },
    );
    const taken = changeSeat(stealingAmong([2]), 1, { controller: ABSENT });
    expect(chooseForcedSteal(taken)).toStrictEqual({ actor: { kind: 'bot', seat: 1 }, entry });
    expect(chooseForcedSteal(stealingAmong([0, 2]))).toBeNull();
  });
});
