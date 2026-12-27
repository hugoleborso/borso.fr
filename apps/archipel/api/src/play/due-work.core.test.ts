import type { ActionRecord } from '@domain/action.types';
import type { SeatIndex } from '@domain/game-settings.types';
import type { Deadline, GameState, SeatController, TradeOffer } from '@domain/game-state.types';
import {
  changeSeat,
  makeLobby,
  makeMainPhase,
  MOMENT,
  withHand,
} from '@domain/rules/game-fixture.test-utils';
import { makeRushGame, rollAt, secondsLater } from '@domain/rush/rush-fixture.test-utils';
import { describe, expect, it } from 'vitest';
import {
  type DueContext,
  findStall,
  isBotDriven,
  isFrozen,
  listOwingSeats,
  listScheduledDeadlines,
  type Presence,
  selectDueWork,
  selectResumption,
  StalledGameError,
  STALL_THRESHOLD_MILLISECONDS,
  withScheduledDeadlines,
} from './due-work.core';
import { BOT_REST_MILLISECONDS, findForcedSteal } from './bot-pace.core';
import { resolveDueEntry } from './bot-driver.core';
import { applyEntry } from './record-draft.core';
import { TAKEOVER_GRACE_MILLISECONDS } from '@domain/rules/deadline.core';

const NOW = new Date(MOMENT);
const EARLIER = '2026-12-20T09:59:00.000Z';
const EARLIEST = '2026-12-20T09:58:00.000Z';
const LATER = '2026-12-20T10:00:00.001Z';
const BOT: SeatController = { kind: 'bot', profile: { level: 'casual', style: 'builder' } };
const ABSENT: SeatController = { kind: 'taken-over', reason: 'absent', since: EARLIER };
const TIMED_OUT: SeatController = { kind: 'taken-over', reason: 'turn-timer', since: EARLIER };
const CONNECTED: Presence = { connectedSeats: [0], absences: [], callerSeat: null };

function shift(moment: string, milliseconds: number): string {
  return new Date(Date.parse(moment) + milliseconds).toISOString();
}

function withDeadlines(deadlines: readonly Deadline[], state = makeMainPhase()): GameState {
  return { ...state, deadlines };
}

function controlledBy(state: GameState, seat: SeatIndex, controller: SeatController): GameState {
  return changeSeat(state, seat, { controller });
}

function makeOffer(change: Partial<TradeOffer> = {}): TradeOffer {
  return {
    id: 4,
    from: 0,
    give: { wood: 1 },
    receive: { ore: 1 },
    recipients: [1, 2],
    answers: [],
    expiresAt: null,
    ...change,
  };
}

function refusedBy(seat: SeatIndex): TradeOffer['answers'][number] {
  return { seat, answer: { kind: 'refuse' } };
}

function inSetup(seat: SeatIndex): GameState {
  return {
    ...makeMainPhase(),
    phase: 'setup',
    turn: null,
    setup: { order: [seat, 0], step: 0, awaiting: 'settlement', lastBuilding: null },
  };
}

function context(change: Partial<DueContext> = {}): DueContext {
  return { presence: CONNECTED, records: [], now: NOW, ...change };
}

function playedAt(moment: string, change: Partial<ActionRecord> = {}): ActionRecord[] {
  const placed: ActionRecord = {
    revision: 1,
    actor: { kind: 'seat', seat: 0 },
    action: { type: 'place-road', edge: 0 },
    outcome: null,
    at: moment,
    revisionSeen: 0,
  };
  return [{ ...placed, ...change }];
}

const ONE_MINUTE = 60;
const WHOLE_TABLE: Presence = { connectedSeats: [0, 1, 2, 3], absences: [], callerSeat: null };

interface PlayedRecord {
  readonly second: number;
  readonly type: string;
}

function leaveUnanswered(
  state: GameState,
  from: number,
  seconds: number,
  played: PlayedRecord[] = [],
): GameState {
  let current = state;
  let records = playedAt(secondsLater(from));
  for (let second = from; second <= from + seconds; second += 1) {
    const moment = secondsLater(second);
    const due = {
      presence: WHOLE_TABLE,
      records,
      now: new Date(moment),
    };
    for (const work of selectDueWork(current, due).slice(0, 1)) {
      const chosen = resolveDueEntry(current, work, WHOLE_TABLE.connectedSeats, () => 0);
      if (chosen === null) throw new Error(`Nothing to play for ${work.kind}`);
      const drafted = applyEntry(current, chosen.actor, chosen.entry, {
        records,
        revisionSeen: current.revision,
        at: moment,
        pick: () => 0,
      });
      if (drafted.kind !== 'applied') throw new Error(`Not written: ${JSON.stringify(drafted)}`);
      played.push({ second, type: chosen.entry.type });
      current = drafted.state;
      records = [...records, drafted.record];
    }
  }
  return current;
}

// @FollowsBlueprint test-pure-unit
describe('listOwingSeats', () => {
  it('owes nothing in the lobby or once the game is finished', () => {
    expect(listOwingSeats({ ...makeMainPhase(), phase: 'lobby' })).toStrictEqual([]);
    expect(listOwingSeats({ ...makeMainPhase(), phase: 'finished' })).toStrictEqual([]);
  });

  it('awaits the seat placing in setup and the seat whose turn it is', () => {
    expect(listOwingSeats(inSetup(2))).toStrictEqual([2]);
    expect(listOwingSeats(makeMainPhase(3))).toStrictEqual([3]);
    expect(listOwingSeats({ ...makeMainPhase(1), phase: 'roll' })).toStrictEqual([1]);
  });

  it('awaits every seat still free to build in a build window', () => {
    const state: GameState = {
      ...makeMainPhase(),
      phase: 'build-window',
      turn: { seat: 0, number: 1, hasRolled: true, buildWindow: { seat: 0, remaining: [2, 3] } },
    };
    expect(listOwingSeats(state)).toStrictEqual([2, 3]);
  });

  it('awaits only the seats owing a decision while the game waits for decisions', () => {
    const state: GameState = {
      ...makeMainPhase(0),
      phase: 'awaiting-decisions',
      pending: [
        { kind: 'discard', seat: 2, count: 4, cause: 'seven' },
        { kind: 'discard', seat: 1, count: 4, cause: 'seven' },
        { kind: 'discard', seat: 2, count: 4, cause: 'seven' },
      ],
    };
    expect(listOwingSeats(state)).toStrictEqual([2, 1]);
  });

  it('awaits every seat that has not voted done in a live rush, and none while it pauses', () => {
    const rush = makeRushGame();
    expect(listOwingSeats(rush)).toStrictEqual([0, 1, 2, 3]);
    expect(listOwingSeats({ ...rush, rush: { ...rush.rush, votedDone: [1, 3] } })).toStrictEqual([
      0, 2,
    ]);
    expect(listOwingSeats({ ...rush, phase: 'rush-paused' })).toStrictEqual([]);
  });

  it('awaits the recipients who have not answered an offer, then its author', () => {
    const asked = { ...makeMainPhase(0), trades: [makeOffer()] };
    expect(listOwingSeats(asked)).toStrictEqual([1, 2, 0]);
    const answered = {
      ...asked,
      trades: [
        makeOffer({
          answers: [
            { seat: 1, answer: { kind: 'accept' } },
            { seat: 2, answer: { kind: 'refuse' } },
          ],
        }),
      ],
    };
    expect(listOwingSeats(answered)).toStrictEqual([0]);
    const halfAnswered = {
      ...asked,
      trades: [makeOffer({ answers: [{ seat: 1, answer: { kind: 'refuse' } }] })],
    };
    expect(listOwingSeats(halfAnswered)).toStrictEqual([2, 0]);
    expect(listOwingSeats({ ...answered, turn: null })).toStrictEqual([0]);
    expect(listOwingSeats({ ...asked, phase: 'roll' })).toStrictEqual([0]);
  });
});

describe('listScheduledDeadlines', () => {
  it('keeps the deadlines of the state in time order and drops the turn timer of a bot seat', () => {
    const state = controlledBy(
      withDeadlines([
        { kind: 'build-window', seat: 0, at: LATER },
        { kind: 'turn-timer', seat: 1, at: EARLIER },
        { kind: 'turn-timer', seat: 2, at: EARLIEST },
      ]),
      1,
      BOT,
    );
    expect(listScheduledDeadlines(state, [], [])).toStrictEqual([
      { kind: 'turn-timer', seat: 2, at: EARLIEST },
      { kind: 'build-window', seat: 0, at: LATER },
    ]);
  });

  it('gives each seat a bot plays and the game awaits one think time after the last record', () => {
    const state = controlledBy(
      controlledBy({ ...makeMainPhase(1), trades: [makeOffer({ recipients: [2, 3] })] }, 1, ABSENT),
      2,
      BOT,
    );
    expect(listScheduledDeadlines(state, [], playedAt(MOMENT))).toStrictEqual([
      { kind: 'bot-due', seat: 2, at: shift(MOMENT, BOT_REST_MILLISECONDS) },
      { kind: 'bot-due', seat: 1, at: shift(MOMENT, BOT_REST_MILLISECONDS) },
    ]);
    expect(listScheduledDeadlines(state, [], [])).toStrictEqual([]);
  });

  it('takes over an absent human seat one grace delay after it left, while the game runs', () => {
    const state = controlledBy(makeMainPhase(3), 1, ABSENT);
    const absences = [
      { seat: 2, since: EARLIER },
      { seat: 1, since: EARLIEST },
    ];
    expect(listScheduledDeadlines(state, absences, [])).toStrictEqual([
      { kind: 'takeover', seat: 2, at: shift(EARLIER, TAKEOVER_GRACE_MILLISECONDS) },
    ]);
    expect(listScheduledDeadlines({ ...state, phase: 'lobby' }, absences, [])).toStrictEqual([]);
    expect(listScheduledDeadlines({ ...state, phase: 'finished' }, absences, [])).toStrictEqual([]);
  });

  it('expires an offer at the moment it carries', () => {
    const state = {
      ...makeMainPhase(),
      phase: 'roll' as const,
      trades: [makeOffer({ id: 7, expiresAt: LATER }), makeOffer({ id: 8 })],
    };
    expect(listScheduledDeadlines(state, [], [])).toStrictEqual([
      { kind: 'trade-expiry', offer: 7, at: LATER },
    ]);
  });

  it('writes the scheduled deadlines into the state a view is built from', () => {
    const state = withDeadlines([{ kind: 'rush-roll', at: LATER }]);
    expect(withScheduledDeadlines(state, [{ seat: 2, since: EARLIER }], [])).toStrictEqual({
      ...state,
      deadlines: [
        { kind: 'takeover', seat: 2, at: shift(EARLIER, TAKEOVER_GRACE_MILLISECONDS) },
        { kind: 'rush-roll', at: LATER },
      ],
    });
  });
});

describe('selectDueWork', () => {
  it('turns every due deadline into its record, earliest first, including one due this moment', () => {
    const rush = makeRushGame();
    const state = withDeadlines(
      [
        { kind: 'build-window', seat: 2, at: MOMENT },
        { kind: 'turn-timer', seat: 1, at: EARLIER },
        { kind: 'trade-expiry', offer: 3, at: EARLIEST },
        { kind: 'rush-roll', at: EARLIER },
      ],
      { ...rush, rush: { ...rush.rush, interval: 5 }, phase: 'rush-paused' },
    );
    expect(selectDueWork(state, context())).toStrictEqual([
      { kind: 'event', event: { type: 'offer-expired', offer: 3 } },
      { kind: 'event', event: { type: 'seat-taken-over', seat: 1, reason: 'turn-timer' } },
      { kind: 'event', event: { type: 'rush-rolled', interval: 5 } },
      { kind: 'event', event: { type: 'build-window-closed', seat: 2 } },
    ]);
  });

  it('rolls interval zero for a clock deadline left on a game with no rush', () => {
    expect(
      selectDueWork(withDeadlines([{ kind: 'rush-roll', at: EARLIER }]), context()),
    ).toStrictEqual([{ kind: 'event', event: { type: 'rush-rolled', interval: 0 } }]);
  });

  it('leaves the deadlines still to come alone', () => {
    expect(
      selectDueWork(withDeadlines([{ kind: 'build-window', seat: 0, at: LATER }]), context()),
    ).toStrictEqual([]);
  });

  it('takes over an absent seat once its grace delay has run', () => {
    const presence: Presence = { ...CONNECTED, absences: [{ seat: 2, since: EARLIER }] };
    expect(selectDueWork(makeMainPhase(), context({ presence }))).toStrictEqual([
      { kind: 'event', event: { type: 'seat-taken-over', seat: 2, reason: 'absent' } },
    ]);
    const recent: Presence = { ...CONNECTED, absences: [{ seat: 2, since: MOMENT }] };
    expect(selectDueWork(makeMainPhase(), context({ presence: recent }))).toStrictEqual([]);
  });

  it('lets a bot play once it has rested after the last move, and never in the same moment', () => {
    const state = controlledBy(makeMainPhase(1), 1, BOT);
    const rested = shift(MOMENT, -BOT_REST_MILLISECONDS);
    expect(selectDueWork(state, context({ records: playedAt(rested) }))).toStrictEqual([
      { kind: 'bot', seat: 1 },
    ]);
    const tooSoon = playedAt(shift(rested, 1), { actor: { kind: 'bot', seat: 1 } });
    expect(selectDueWork(state, context({ records: tooSoon }))).toStrictEqual([]);
  });

  it('asks a bot at once for the answer another bot just gave, and dates its next move a rest later', () => {
    const table = controlledBy(controlledBy(makeMainPhase(0), 1, BOT), 2, BOT);
    const state = { ...table, trades: [makeOffer({ answers: [refusedBy(1)] })] };
    const records = playedAt(MOMENT, {
      actor: { kind: 'bot', seat: 1 },
      action: { type: 'answer-trade', offer: 4, answer: { kind: 'refuse' } },
    });
    expect(selectDueWork(state, context({ records }))).toStrictEqual([{ kind: 'bot', seat: 2 }]);
    const seatTakenBack = playedAt(MOMENT, {
      actor: { kind: 'clock' },
      action: { type: 'seat-resumed', seat: 1 },
    });
    expect(
      selectDueWork(state, context({ records: [...records, ...seatTakenBack] })),
    ).toStrictEqual([{ kind: 'bot', seat: 2 }]);
    expect(listScheduledDeadlines(state, [], records)).toStrictEqual([
      { kind: 'bot-due', seat: 2, at: shift(MOMENT, BOT_REST_MILLISECONDS) },
    ]);
    const timed = withDeadlines([{ kind: 'build-window', seat: 2, at: LATER }], state);
    expect(selectDueWork(timed, context({ records }))).toStrictEqual([{ kind: 'bot', seat: 2 }]);
  });

  it('holds a bot whose offer a player has not answered, until the offer expires', () => {
    const botTurn = controlledBy(controlledBy(makeMainPhase(1), 1, BOT), 3, BOT);
    const withBotOffer = (change: Partial<TradeOffer> = {}): GameState => ({
      ...botTurn,
      trades: [makeOffer({ from: 1, recipients: [2, 3], expiresAt: LATER, ...change })],
    });
    const rested = context({ records: playedAt(EARLIER) });
    const botPlays = [{ kind: 'bot', seat: 1 }];

    expect(selectDueWork(withBotOffer(), rested)).toStrictEqual([{ kind: 'bot', seat: 3 }]);
    const waiting = withBotOffer({ answers: [refusedBy(3)] });
    expect(selectDueWork(waiting, rested)).toStrictEqual([]);
    expect(listScheduledDeadlines(waiting, [], playedAt(EARLIER))).toStrictEqual([
      { kind: 'bot-due', seat: 1, at: LATER },
      { kind: 'trade-expiry', offer: 4, at: LATER },
    ]);
    expect(selectDueWork(waiting, { ...rested, now: new Date(LATER) })).toStrictEqual([
      { kind: 'bot', seat: 1 },
      { kind: 'event', event: { type: 'offer-expired', offer: 4 } },
    ]);
    const answered = withBotOffer({ answers: [refusedBy(3), refusedBy(2)] });
    expect(selectDueWork(answered, rested)).toStrictEqual(botPlays);
    const justLeft: Presence = { ...CONNECTED, absences: [{ seat: 2, since: MOMENT }] };
    expect(selectDueWork(waiting, { ...rested, presence: justLeft })).toStrictEqual([]);
    const takenOver = controlledBy(waiting, 2, ABSENT);
    expect(selectDueWork(takenOver, rested)).toStrictEqual([{ kind: 'bot', seat: 2 }, ...botPlays]);
    const untimed = withBotOffer({ answers: [refusedBy(3)], expiresAt: null });
    expect(selectDueWork(untimed, rested)).toStrictEqual(botPlays);
  });

  it('leaves a bot free once its offer is answered, whatever another seat or an untimed offer waits for', () => {
    const table = controlledBy(controlledBy(makeMainPhase(1), 1, BOT), 3, BOT);
    const thoughtAt = shift(MOMENT, BOT_REST_MILLISECONDS);
    const rested = context({ records: playedAt(MOMENT), now: new Date(thoughtAt) });
    const waitingElsewhere = makeOffer({
      id: 5,
      from: 3,
      recipients: [2],
      expiresAt: shift(thoughtAt, 1),
    });
    const answered = makeOffer({
      from: 1,
      recipients: [2],
      answers: [refusedBy(2)],
      expiresAt: shift(thoughtAt, 1),
    });
    const untimed = makeOffer({ from: 1, recipients: [2] });
    for (const trades of [
      [waitingElsewhere],
      [waitingElsewhere, answered],
      [waitingElsewhere, untimed],
    ]) {
      const state = { ...table, trades };
      expect(selectDueWork(state, rested)).toStrictEqual([{ kind: 'bot', seat: 1 }]);
      expect(listScheduledDeadlines(state, [], playedAt(MOMENT))).toContainEqual({
        kind: 'bot-due',
        seat: 1,
        at: thoughtAt,
      });
    }
  });

  it('holds a bot until its own offer expires, whatever the expiry of an older offer', () => {
    const table = controlledBy(controlledBy(makeMainPhase(1), 1, BOT), 3, BOT);
    const older = makeOffer({ from: 3, recipients: [2], expiresAt: LATER });
    const own = makeOffer({ id: 5, from: 1, recipients: [2], expiresAt: shift(LATER, 1) });
    const state = { ...table, trades: [older, own] };
    expect(listScheduledDeadlines(state, [], playedAt(EARLIER))).toContainEqual({
      kind: 'bot-due',
      seat: 1,
      at: shift(LATER, 1),
    });
  });

  it('lets a bot trade with the seat that accepted, before its offer expires on a silent player', () => {
    const table = withHand(withHand(makeMainPhase(1), 1, { wood: 1 }), 2, { ore: 1 });
    const accepted = { seat: 2, answer: { kind: 'accept' } } as const;
    const offer = makeOffer({ from: 1, recipients: [0, 2], answers: [accepted], expiresAt: LATER });
    const state = { ...controlledBy(table, 1, BOT), trades: [offer] };
    const expired = context({ records: playedAt(EARLIER), now: new Date(LATER) });

    expect(selectDueWork(state, context({ records: playedAt(EARLIER) }))).toStrictEqual([]);
    const [first] = selectDueWork(state, expired);
    if (first === undefined) throw new RangeError('nothing is due once the offer expired');
    expect(resolveDueEntry(state, first, [0, 2], () => 0)).toMatchObject({
      entry: { type: 'confirm-trade', partner: 2 },
    });
    const late = { ...expired, records: playedAt(MOMENT) };
    const bothAnswered = {
      ...state,
      trades: [{ ...offer, answers: [accepted, refusedBy(0)] }],
    };
    expect(selectDueWork(bothAnswered, late)[0]).toStrictEqual({ kind: 'bot', seat: 1 });
  });

  it('steals at once from the only victim, before any rest, and waits for a choice among several', () => {
    const stealing = (victims: readonly SeatIndex[]): GameState => ({
      ...makeMainPhase(0),
      phase: 'awaiting-decisions',
      pending: [{ kind: 'steal', seat: 0, victims }],
    });
    const records = playedAt(MOMENT);
    expect(selectDueWork(stealing([2]), context({ records }))).toStrictEqual([
      { kind: 'forced-steal' },
    ]);
    expect(listScheduledDeadlines(stealing([2]), [], records)).toStrictEqual([
      { kind: 'forced-steal', seat: 0, at: MOMENT },
    ]);
    expect(listScheduledDeadlines(stealing([2]), [], [])).toStrictEqual([]);
    expect(selectDueWork(stealing([1, 2]), context({ records }))).toStrictEqual([]);
    expect(findForcedSteal(stealing([]))).toBeNull();
    expect(findForcedSteal(makeMainPhase(0))).toBeNull();
  });

  it('plays the rush bot that moved least recently first, so no bot keeps the table', () => {
    const rush = [1, 2, 3].reduce<GameState>(
      (state, seat) => controlledBy(state, seat, BOT),
      makeRushGame(),
    );
    const records = [1, 2].flatMap((seat) =>
      playedAt(EARLIER, { revision: seat, actor: { kind: 'bot', seat } }),
    );
    const due = selectDueWork(withDeadlines([], rush), context({ records }));
    expect(due.map((work) => work.kind === 'bot' && work.seat)).toStrictEqual([3, 1, 2]);
    const classic: GameState = {
      ...rush,
      rush: null,
      phase: 'build-window',
      turn: { seat: 0, number: 1, hasRolled: true, buildWindow: { seat: 0, remaining: [1, 3] } },
    };
    const inTurnOrder = selectDueWork(withDeadlines([], classic), context({ records }));
    expect(inTurnOrder.map((work) => work.kind === 'bot' && work.seat)).toStrictEqual([1, 3]);
  });

  it('does nothing when no human is connected and nobody seated asks', () => {
    const state = withDeadlines([{ kind: 'build-window', seat: 2, at: EARLIER }]);
    const nobody: Presence = { connectedSeats: [], absences: [], callerSeat: null };
    expect(selectDueWork(state, context({ presence: nobody }))).toStrictEqual([]);
    expect(selectDueWork(state, context({ presence: { ...nobody, callerSeat: 0 } }))).toStrictEqual(
      [{ kind: 'event', event: { type: 'build-window-closed', seat: 2 } }],
    );
  });

  it('has a bot settle the decision a rush seat left without an answer, then gives the seat back', () => {
    const owed = { kind: 'choose-aqueduct-resource', seat: 1 } as const;
    const rush: GameState = { ...makeRushGame(), pending: [owed] };
    const delayed = withDeadlines([{ kind: 'turn-timer', seat: 1, at: EARLIER }], rush);
    expect(selectDueWork(delayed, context())).toStrictEqual([
      { kind: 'event', event: { type: 'seat-taken-over', seat: 1, reason: 'turn-timer' } },
    ]);
    const taken = controlledBy(delayed, 1, TIMED_OUT);
    expect(selectDueWork(taken, context({ records: playedAt(EARLIER) }))).toStrictEqual([
      { kind: 'bot', seat: 1 },
    ]);
    const settled = controlledBy(withDeadlines([], { ...rush, pending: [] }), 1, TIMED_OUT);
    expect(selectDueWork(settled, context())).toStrictEqual([
      { kind: 'event', event: { type: 'seat-resumed', seat: 1 } },
    ]);
    const unrelated: Deadline[] = [
      { kind: 'bot-due', seat: 1, at: LATER },
      { kind: 'turn-timer', seat: 0, at: LATER },
    ];
    const classic = controlledBy({ ...makeMainPhase(0), pending: [owed] }, 1, TIMED_OUT);
    expect(selectDueWork(withDeadlines(unrelated, classic), context())).toStrictEqual([]);
    const other = { ...settled, pending: [{ ...owed, seat: 0 }] };
    expect(selectDueWork(other, context())).toStrictEqual([
      { kind: 'event', event: { type: 'seat-resumed', seat: 1 } },
    ]);
  });

  it('has bots settle a seven connected rush players ignore, one delay per step, then ends the pause', () => {
    const crowded = changeSeat(makeRushGame({ rushClockSeconds: 45 }), 1, { hand: { wood: 8 } });
    const seven = rollAt(crowded, [3, 4], secondsLater(10));
    const discarded = leaveUnanswered(seven, 10, ONE_MINUTE - 20);
    expect([discarded.phase, discarded.seats[1]?.hand, discarded.pending]).toStrictEqual([
      'rush-paused',
      { wood: 4 },
      [{ kind: 'move-blocker', seat: 0, blockers: ['blocker'] }],
    ]);
    const settled = leaveUnanswered(seven, 10, ONE_MINUTE + 10);
    expect([settled.phase, settled.pending]).toStrictEqual(['rush-live', []]);
    expect(settled.seats.map((current) => current.controller.kind)).toStrictEqual(
      settled.seats.map(() => 'human'),
    );
  });

  it('gives a seat that owes the discard and the blocker of a seven a whole delay for each', () => {
    const crowded = changeSeat(makeRushGame({ rushClockSeconds: 45 }), 0, { hand: { wood: 8 } });
    const played: PlayedRecord[] = [];
    leaveUnanswered(rollAt(crowded, [3, 4], secondsLater(0)), 0, ONE_MINUTE + 10, played);
    expect(played).toStrictEqual([
      { second: 30, type: 'seat-taken-over' },
      { second: 32, type: 'discard' },
      { second: 33, type: 'seat-resumed' },
      { second: 62, type: 'seat-taken-over' },
      { second: 64, type: 'move-blocker' },
      { second: 65, type: 'seat-resumed' },
    ]);
  });

  it('gives each step of a decision no seven raised a whole delay too', () => {
    const rich = withHand(withHand(makeRushGame({ pointTarget: 99 }), 1, { wood: 1 }), 2, {
      wood: 1,
    });
    const owing: GameState = {
      ...rich,
      buildings: rich.board.vertices.flatMap(({ id }) =>
        [1, 2].map((seat) => ({ vertex: id, seat, kind: 'settlement' as const })),
      ),
      pending: [{ kind: 'move-blocker', seat: 3, blockers: ['blocker'] }],
    };
    const delayed = withDeadlines([{ kind: 'turn-timer', seat: 3, at: secondsLater(30) }], owing);
    const played: PlayedRecord[] = [];
    leaveUnanswered(delayed, 0, ONE_MINUTE + 10, played);
    expect(played).toStrictEqual([
      { second: 30, type: 'seat-taken-over' },
      { second: 32, type: 'move-blocker' },
      { second: 33, type: 'seat-resumed' },
      { second: 62, type: 'seat-taken-over' },
      { second: 64, type: 'steal' },
      { second: 65, type: 'seat-resumed' },
    ]);
  });

  it('leaves a timed out classic turn to the bot to its end, even while others owe a discard', () => {
    const started = changeSeat(
      { ...makeMainPhase(0), deadlines: [{ kind: 'turn-timer', seat: 0, at: secondsLater(5) }] },
      1,
      { hand: { wood: 8 } },
    );
    const seven: GameState = {
      ...started,
      phase: 'awaiting-decisions',
      pending: [{ kind: 'discard', seat: 1, count: 4, cause: 'seven' }],
    };
    const played: PlayedRecord[] = [];
    const waiting = leaveUnanswered(seven, 0, ONE_MINUTE, played);
    expect(played).toStrictEqual([{ second: 5, type: 'seat-taken-over' }]);
    expect(waiting.seats[0]?.controller.kind).toBe('taken-over');
  });

  it('gives a seat that places twice in a row in setup a whole timer for the second placement', () => {
    const lobby = makeLobby({ turnTimerSeconds: 10 });
    const placing: GameState = {
      ...lobby,
      phase: 'setup',
      setup: { order: [1, 1, 0], step: 0, awaiting: 'settlement', lastBuilding: null },
      deadlines: [{ kind: 'turn-timer', seat: 1, at: secondsLater(10) }],
    };
    const played: PlayedRecord[] = [];
    leaveUnanswered(placing, 0, 27, played);
    expect(played).toStrictEqual([
      { second: 10, type: 'seat-taken-over' },
      { second: 12, type: 'place-settlement' },
      { second: 14, type: 'place-road' },
      { second: 15, type: 'seat-resumed' },
      { second: 24, type: 'seat-taken-over' },
      { second: 26, type: 'place-settlement' },
    ]);
  });

  it('gives back a seat its turn timer took once the game no longer awaits it', () => {
    const timedOut = controlledBy(makeMainPhase(0), 1, TIMED_OUT);
    expect(selectDueWork(timedOut, context())).toStrictEqual([
      { kind: 'event', event: { type: 'seat-resumed', seat: 1 } },
    ]);
    expect(selectDueWork(controlledBy(makeMainPhase(1), 1, TIMED_OUT), context())).toStrictEqual(
      [],
    );
    expect(selectDueWork({ ...timedOut, phase: 'finished' }, context())).toStrictEqual([]);
  });

  it('keeps a bot on an absent seat whose phone is connected again, until its player taps', () => {
    const absent = controlledBy(controlledBy(makeMainPhase(3), 0, ABSENT), 2, ABSENT);
    expect(selectDueWork(absent, context())).toStrictEqual([]);
  });
});

describe('isFrozen', () => {
  it('freezes a game with no connected seat and no seated caller', () => {
    expect(isFrozen({ connectedSeats: [], absences: [], callerSeat: null })).toBe(true);
    expect(isFrozen({ connectedSeats: [1], absences: [], callerSeat: null })).toBe(false);
    expect(isFrozen({ connectedSeats: [], absences: [], callerSeat: 0 })).toBe(false);
  });
});

describe('isBotDriven', () => {
  it('reads a bot and a taken over seat as played by a bot, and a human as not', () => {
    expect(isBotDriven(BOT)).toBe(true);
    expect(isBotDriven(ABSENT)).toBe(true);
    expect(isBotDriven({ kind: 'human' })).toBe(false);
  });
});

describe('selectResumption', () => {
  it('gives back a taken over seat during the game, whatever the reason', () => {
    expect(selectResumption(controlledBy(makeMainPhase(), 1, TIMED_OUT), 1)).toStrictEqual({
      type: 'seat-resumed',
      seat: 1,
    });
    expect(selectResumption(makeMainPhase(), 1)).toBeNull();
    expect(
      selectResumption({ ...controlledBy(makeMainPhase(), 1, ABSENT), phase: 'finished' }, 1),
    ).toBeNull();
  });
});

describe('findStall', () => {
  const timed = withDeadlines([{ kind: 'turn-timer', seat: 0, at: MOMENT }]);
  const afterMoment = (milliseconds: number) => new Date(Date.parse(MOMENT) + milliseconds);

  it('finds no stall at 60 s past a deadline, and a StalledGameError at 61 s naming it', () => {
    expect(findStall(timed, CONNECTED, [], afterMoment(STALL_THRESHOLD_MILLISECONDS))).toBeNull();
    const stall = findStall(timed, CONNECTED, [], afterMoment(STALL_THRESHOLD_MILLISECONDS + 1000));
    expect(stall).toBeInstanceOf(StalledGameError);
    expect(stall?.name).toBe('StalledGameError');
    expect(stall?.deadline).toStrictEqual({ kind: 'turn-timer', seat: 0, at: MOMENT });
    expect(stall?.message).toBe(
      `The turn-timer deadline of ${MOMENT} was still due 61000 ms later`,
    );
  });

  it('finds no stall with no connected human, nor in a game that is not running', () => {
    const late = afterMoment(STALL_THRESHOLD_MILLISECONDS + 1000);
    const nobody: Presence = { connectedSeats: [], absences: [], callerSeat: 0 };
    expect(findStall(timed, nobody, [], late)).toBeNull();
    expect(findStall(withDeadlines(timed.deadlines, makeLobby()), CONNECTED, [], late)).toBeNull();
  });
});
