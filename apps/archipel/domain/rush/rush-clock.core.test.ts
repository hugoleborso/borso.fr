import { describe, expect, it } from 'vitest';
import type { GameState, SeatController } from '../game-state.types';
import { prepareRushRoll } from '../combinations/rush-roll.core';
import { IllegalStateError } from '../illegal-state.core';
import { reduceRecord } from '../reduce.core';
import {
  happen,
  makeLobby,
  makeMainPhase,
  MOMENT,
  withBuilding,
  withHand,
} from '../rules/game-fixture.test-utils';
import { listLegalActions } from '../rules/legal-actions.core';
import { selectSetupSeat } from '../rules/setup.core';
import {
  dropDecisionDelay,
  isRushClockAllowed,
  RUSH_CLOCK_MAXIMUM_SECONDS,
  RUSH_CLOCK_MINIMUM_SECONDS,
  scheduleDecisionDelays,
} from './rush-clock.core';
import {
  actAt,
  makeRecordAt,
  makeRushGame,
  RUSH_CLOCK,
  rollAt,
  secondsLater,
} from './rush-fixture.test-utils';

const HUMANS: SeatController[] = [{ kind: 'human' }, { kind: 'human' }, { kind: 'human' }];
const BRICK_CORNER_OF_SEAT_0 = 0;
const BRICK_CORNER_OF_SEAT_1 = 3;

function playRushSetup() {
  let state = happen(
    makeLobby({ mode: 'rush', seatCount: 3, rushClockSeconds: RUSH_CLOCK, turnTimerSeconds: 60 }),
    { type: 'game-started', roster: HUMANS },
    { firstSeat: 1 },
  );
  let second = 0;
  while (state.phase === 'setup') {
    const seat = selectSetupSeat(state);
    const [action] = listLegalActions(state, seat);
    if (action === undefined) throw new Error('No legal setup action');
    second += 1;
    state = actAt(state, seat, action, secondsLater(second));
  }
  return { state, lastAt: secondsLater(second) };
}

// @FollowsBlueprint test-pure-unit
describe('isRushClockAllowed', () => {
  it('lets the host set a whole number of seconds from 20 to 45 only', () => {
    expect(
      [
        RUSH_CLOCK_MINIMUM_SECONDS - 1,
        RUSH_CLOCK_MINIMUM_SECONDS,
        RUSH_CLOCK_MAXIMUM_SECONDS,
        RUSH_CLOCK_MAXIMUM_SECONDS + 1,
        30.5,
      ].map(isRushClockAllowed),
    ).toEqual([false, true, true, false, false]);
  });
});

describe('starting a rush', () => {
  it('leaves setup live, without a turn, with the roll one clock after the last road', () => {
    const { state, lastAt } = playRushSetup();
    const rollAt = new Date(Date.parse(lastAt) + RUSH_CLOCK * 1000).toISOString();
    expect([state.phase, state.turn, state.rush, state.deadlines]).toEqual([
      'rush-live',
      null,
      {
        interval: 0,
        clock: { kind: 'running', nextRollAt: rollAt },
        votedDone: [],
        nextBlockerMover: 1,
      },
      [{ kind: 'rush-roll', at: rollAt }],
    ]);
  });

  it('keeps a classic game on turns once setup ends', () => {
    const classic = happen(
      makeLobby({ seatCount: 2 }),
      { type: 'game-started', roster: [{ kind: 'human' }, { kind: 'human' }] },
      { firstSeat: 0 },
    );
    let state = classic;
    while (state.phase === 'setup') {
      const seat = selectSetupSeat(state);
      const [action] = listLegalActions(state, seat);
      if (action === undefined) throw new Error('No legal setup action');
      state = actAt(state, seat, action);
    }
    expect([state.phase, state.rush, state.turn?.seat]).toEqual(['roll', null, 0]);
  });
});

describe('the rush roll', () => {
  it('pays every seat at once, opens the next interval and sets the next roll', () => {
    const live = withBuilding(
      withBuilding(makeRushGame(), 0, BRICK_CORNER_OF_SEAT_0),
      1,
      BRICK_CORNER_OF_SEAT_1,
    );
    const rolled = rollAt(live, [4, 4], secondsLater(RUSH_CLOCK));
    expect([
      rolled.seats[0]?.hand,
      rolled.seats[1]?.hand,
      rolled.rush?.interval,
      rolled.rush?.clock,
      rolled.deadlines,
      rolled.diceHistory,
    ]).toEqual([
      { brick: 1 },
      { brick: 1 },
      1,
      { kind: 'running', nextRollAt: secondsLater(2 * RUSH_CLOCK) },
      [{ kind: 'rush-roll', at: secondsLater(2 * RUSH_CLOCK) }],
      [{ revision: 1, dice: [4, 4], eventDie: null, roller: 0 }],
    ]);
  });

  it('closes every open offer, clears the votes and forgets every seat interval flags', () => {
    const live = makeRushGame();
    const busy = {
      ...live,
      rush: { ...live.rush, votedDone: [1] },
      trades: [
        {
          id: 1,
          from: 0,
          give: { wood: 1 },
          receive: { ore: 1 },
          recipients: [1],
          answers: [],
          expiresAt: null,
        },
      ],
      seats: live.seats.map((current) => ({
        ...current,
        freeRoads: 2,
        thisTurn: { ...current.thisTurn, hasPlayedDevelopmentCard: true },
      })),
    };
    const rolled = rollAt(busy, [2, 3], secondsLater(RUSH_CLOCK));
    expect([
      rolled.trades,
      rolled.rush?.votedDone,
      rolled.seats[2]?.freeRoads,
      rolled.seats[2]?.thisTurn.hasPlayedDevelopmentCard,
    ]).toEqual([[], [], 0, false]);
  });

  it('keeps every other deadline through a roll and a pause', () => {
    const live = makeRushGame();
    const botDue = { kind: 'bot-due', seat: 1, at: secondsLater(31) } as const;
    const waiting = { ...live, deadlines: [...live.deadlines, botDue] };
    const rolled = rollAt(waiting, [2, 3], secondsLater(30));
    expect(rolled.deadlines).toEqual([botDue, { kind: 'rush-roll', at: secondsLater(60) }]);
    expect(rollAt(waiting, [3, 4], secondsLater(30)).deadlines).toEqual([
      botDue,
      { kind: 'turn-timer', seat: 0, at: secondsLater(60) },
    ]);
  });

  it('draws the pair from the balanced deck', () => {
    const rolled = rollAt(makeRushGame({ dice: 'balanced' }), [2, 3], secondsLater(RUSH_CLOCK));
    expect(rolled.decks.balancedDice).toHaveLength(35);
  });

  it('pauses on a seven, drops the roll deadline and asks the seats over the limit first', () => {
    const crowded = withHand(makeRushGame(), 2, { wood: 8 });
    const seven = rollAt(crowded, [3, 4], secondsLater(RUSH_CLOCK));
    expect([seven.phase, seven.rush?.clock, seven.deadlines, seven.pending]).toEqual([
      'rush-paused',
      { kind: 'paused', setAside: [] },
      [{ kind: 'turn-timer', seat: 2, at: secondsLater(60) }],
      [{ kind: 'discard', seat: 2, count: 4, cause: 'seven' }],
    ]);
  });

  it('asks the seat whose right it is to move the blocker when nobody discards', () => {
    const live = makeRushGame();
    const seven = rollAt(
      { ...live, rush: { ...live.rush, nextBlockerMover: 3 } },
      [6, 1],
      secondsLater(RUSH_CLOCK),
    );
    expect(seven.pending).toEqual([{ kind: 'move-blocker', seat: 3, blockers: ['blocker'] }]);
  });

  it('is refused in a classic game, while paused and for an interval already rolled', () => {
    const live = makeRushGame();
    const paused = rollAt(live, [3, 4], secondsLater(RUSH_CLOCK));
    expect([
      prepareRushRoll(makeMainPhase(0), 0).refusal,
      prepareRushRoll(paused, 1).refusal,
      prepareRushRoll(rollAt(live, [2, 2], secondsLater(RUSH_CLOCK)), 0).refusal,
      prepareRushRoll(live, 0).refusal,
    ]).toEqual(['wrong-phase', 'wrong-phase', 'wrong-phase', null]);
  });

  it('throws when the clock record lacks the dice the server must draw', () => {
    const live = makeRushGame();
    expect(() =>
      reduceRecord(
        live,
        makeRecordAt(live, { kind: 'clock' }, { type: 'rush-rolled', interval: 0 }, MOMENT),
      ),
    ).toThrow(new IllegalStateError('Record 1 lacks the outcome dice'));
  });
});

describe('scheduleDecisionDelays', () => {
  const owed: GameState['pending'] = [{ kind: 'choose-aqueduct-resource', seat: 3 }];
  const delay = { kind: 'turn-timer', seat: 3, at: secondsLater(30) } as const;
  const takeover = { kind: 'takeover', seat: 3, at: secondsLater(5) } as const;

  it('gives a seat its delay whatever other deadline names it, and keeps that deadline', () => {
    const away = { ...makeRushGame(), pending: owed, deadlines: [takeover] };
    const scheduled = scheduleDecisionDelays(away, MOMENT);
    expect(scheduled.deadlines).toEqual([takeover, delay]);
    expect(dropDecisionDelay(scheduled, 3).deadlines).toEqual([takeover]);
  });

  it('drops the delay of a seat that owes no decision any more', () => {
    const settled = { ...makeRushGame(), pending: [], deadlines: [takeover, delay] };
    expect(scheduleDecisionDelays(settled, MOMENT).deadlines).toEqual([takeover]);
  });
});
