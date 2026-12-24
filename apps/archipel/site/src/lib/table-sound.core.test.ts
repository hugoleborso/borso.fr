import type { Action, ActionRecord, ServerEvent } from '@domain/action.types';
import type { TradeOffer } from '@domain/game-state.types';
import type { SeatView } from '@domain/views/seat-view.types';
import { describe, expect, it } from 'vitest';
import type { GameCache } from './game-cache.core';
import { makeFixtureCache, makeFixtureView } from './game-cache.test-utils';
import { selectActiveSeat } from './game-screen.core';
import { listTableSounds, scheduleStrikes, type TableSound } from './table-sound.core';

const ACTIVE = selectActiveSeat(makeFixtureView()) ?? 0;
const OTHER = ACTIVE === 0 ? 1 : 0;
const MINE = makeFixtureView({}, { kind: 'seat', seat: ACTIVE });
const BEFORE_MINE: SeatView = {
  ...MINE,
  setup: MINE.setup === null ? null : { ...MINE.setup, order: MINE.setup.order.map(() => OTHER) },
};
const WAITING = makeFixtureCache({ view: makeFixtureView({}, { kind: 'seat', seat: OTHER }) });
const SPECTATING = makeFixtureCache({ view: makeFixtureView({}, { kind: 'spectator' }) });
const FIRST_REVISION = WAITING.view.revision + 1;

function withView(cache: GameCache, change: Partial<SeatView>): GameCache {
  return { ...cache, view: { ...cache.view, ...change } };
}

function withMoves(cache: GameCache, ...actions: readonly (Action | ServerEvent)[]): GameCache {
  const log = actions.map((action, index): ActionRecord => ({
    revision: FIRST_REVISION + index,
    actor: { kind: 'bot', seat: ACTIVE },
    action,
    outcome: null,
    at: '2026-12-20T10:00:00.000Z',
    revisionSeen: 0,
  }));
  return { ...cache, log: [...cache.log, ...log] };
}

function withHandOf(cache: GameCache, wood: number): GameCache {
  const { ownHand } = cache.view;
  if (ownHand === null) throw new Error('the viewer holds no hand');
  return withView(cache, { ownHand: { ...ownHand, hand: { ...ownHand.hand, wood } } });
}

function offerTo(id: number, recipients: TradeOffer['recipients']): TradeOffer {
  return {
    id,
    from: ACTIVE,
    give: { wood: 1 },
    receive: { ore: 1 },
    recipients,
    answers: [],
    expiresAt: null,
  };
}

const ROLL: Action = { type: 'roll' };
const ROAD: Action = { type: 'place-road', edge: 0 };
const END: Action = { type: 'end-turn' };

function readStart(sounds: readonly TableSound[], from: number): number | undefined {
  return scheduleStrikes(sounds, from)[0]?.startsAt;
}

// @FollowsBlueprint test-pure-unit
describe('listTableSounds', () => {
  it('stays silent on the first game and on a change nothing sounds for', () => {
    expect(listTableSounds(undefined, withMoves(WAITING, ROLL))).toStrictEqual([]);
    expect(listTableSounds(WAITING, undefined)).toStrictEqual([]);
    expect(listTableSounds(WAITING, WAITING)).toStrictEqual([]);
    expect(listTableSounds(WAITING, withMoves(WAITING, END))).toStrictEqual([]);
  });

  it('gives each kind of move its sound, once', () => {
    const moves: readonly (readonly [Action | ServerEvent, TableSound])[] = [
      [ROLL, 'dice'],
      [{ type: 'rush-rolled', interval: 1 }, 'dice'],
      [ROAD, 'road'],
      [{ type: 'place-ship', edge: 0 }, 'ship'],
      [{ type: 'place-settlement', vertex: 0 }, 'settlement'],
      [{ type: 'place-city', vertex: 0 }, 'city'],
      [{ type: 'buy-development-card' }, 'card'],
      [{ type: 'play-development-card', card: { kind: 'knight' } }, 'card'],
      [{ type: 'confirm-trade', offer: 1, partner: 1 }, 'trade'],
      [{ type: 'trade-with-bank', give: { wood: 4 }, receive: { ore: 1 } }, 'trade'],
      [{ type: 'move-blocker', blocker: 'blocker', tile: 0 }, 'blocker'],
    ];
    for (const [action, sound] of moves) {
      const after = withMoves(WAITING, action);
      expect(listTableSounds(WAITING, after)).toStrictEqual([sound]);
      expect(listTableSounds(after, after)).toStrictEqual([]);
    }
  });

  it('sounds only the last move of a change that brings several, never a melody', () => {
    expect(listTableSounds(WAITING, withMoves(WAITING, ROLL, ROAD, END))).toStrictEqual(['road']);
    const heard = withMoves(WAITING, ROLL);
    const next = { ...heard, log: [...heard.log, ...withMoves(WAITING, ROAD, ROAD).log.slice(1)] };
    expect(listTableSounds(heard, next)).toStrictEqual(['road']);
  });

  it('sounds the cards the viewer receives after the move, but not those of a trade', () => {
    const received = withHandOf(WAITING, 2);
    expect(listTableSounds(WAITING, received)).toStrictEqual(['cards']);
    expect(listTableSounds(received, WAITING)).toStrictEqual([]);
    expect(listTableSounds(WAITING, withMoves(received, ROLL))).toStrictEqual(['dice', 'cards']);
    const trade: Action = { type: 'confirm-trade', offer: 1, partner: OTHER };
    expect(listTableSounds(WAITING, withMoves(received, trade))).toStrictEqual(['trade']);
  });

  it('sounds an offer once, when it reaches the viewer for the first time', () => {
    const offered = withView(WAITING, { trades: [offerTo(4, [ACTIVE, OTHER])] });
    expect(listTableSounds(WAITING, offered)).toStrictEqual(['offer']);
    expect(listTableSounds(offered, offered)).toStrictEqual([]);
    expect(
      listTableSounds(WAITING, withView(WAITING, { trades: [offerTo(5, [ACTIVE])] })),
    ).toStrictEqual([]);
    expect(
      listTableSounds(
        offered,
        withView(WAITING, { trades: [offerTo(4, [OTHER]), offerTo(6, [OTHER])] }),
      ),
    ).toStrictEqual(['offer']);
  });

  it('sounds the win of the viewer once, and not a win of another seat or for a spectator', () => {
    const won = withView(WAITING, { winner: OTHER });
    expect(listTableSounds(WAITING, won)).toStrictEqual(['win']);
    expect(listTableSounds(won, won)).toStrictEqual([]);
    expect(listTableSounds(WAITING, withView(WAITING, { winner: ACTIVE }))).toStrictEqual([]);
    expect(listTableSounds(SPECTATING, SPECTATING)).toStrictEqual([]);
  });

  it('follows the move with one notice at most, a win before a turn before an offer before cards', () => {
    const before = makeFixtureCache({ view: BEFORE_MINE });
    const offered = withHandOf(
      makeFixtureCache({ view: { ...MINE, trades: [offerTo(7, [ACTIVE])] } }),
      3,
    );
    expect(listTableSounds(before, withMoves(offered, ROLL))).toStrictEqual(['dice', 'turn']);
    expect(
      listTableSounds(before, withMoves(withView(offered, { winner: ACTIVE }), ROLL)),
    ).toStrictEqual(['dice', 'win']);
    const stillWaiting = withHandOf(withView(WAITING, { trades: [offerTo(7, [OTHER])] }), 3);
    expect(listTableSounds(WAITING, stillWaiting)).toStrictEqual(['offer']);
  });
});

describe('scheduleStrikes', () => {
  it('starts a sound at the given time, and the second once the first has been heard', () => {
    expect(readStart(['road'], 2)).toBe(2);
    expect(scheduleStrikes([], 3)).toStrictEqual([]);
    const own = scheduleStrikes(['road'], 2).length;
    expect(scheduleStrikes(['road', 'turn'], 2)[own]?.startsAt).toBeCloseTo(2.35);
    const dice = scheduleStrikes(['dice'], 2);
    expect(scheduleStrikes(['dice', 'cards'], 2)[dice.length]?.startsAt).toBeCloseTo(3);
    expect(Math.max(...dice.map((strike) => strike.startsAt))).toBeLessThan(3);
  });

  it('gives every sound its own strikes', () => {
    const sounds: readonly TableSound[] = [
      'dice',
      'road',
      'ship',
      'settlement',
      'city',
      'card',
      'cards',
      'trade',
      'blocker',
      'refused',
      'offer',
      'turn',
      'win',
    ];
    const heard = sounds.map((sound) => JSON.stringify(scheduleStrikes([sound], 0)));
    expect(new Set(heard).size).toBe(sounds.length);
    const knocks = scheduleStrikes(['road'], 0);
    expect(knocks.map((strike) => strike.source)).toStrictEqual(['tone', 'noise']);
  });
});
