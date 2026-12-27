import type { Action, ActionRecord, RandomOutcome, ServerEvent } from '@domain/action.types';
import { describe, expect, it } from 'vitest';
import {
  attachHarvest,
  filterLog,
  listShownCards,
  projectLogEntry,
  projectRefusalEntry,
} from './log-entries.core';
import { projectLog } from './log-order.core';

function makeRecord(
  action: Action | ServerEvent,
  outcome: RandomOutcome | null = null,
  revision = 3,
): ActionRecord {
  return {
    revision,
    revisionSeen: revision - 1,
    actor: { kind: 'seat', seat: 1 },
    action,
    outcome,
    at: '2026-12-20T10:00:00.000Z',
  };
}

function projectAlone(record: ActionRecord) {
  return projectLogEntry(record, [record]);
}

function describeAction(action: Action | ServerEvent, outcome: RandomOutcome | null = null) {
  const { sentence, parts, filter } = projectAlone(makeRecord(action, outcome));
  return { sentence, parts, filter };
}

// @FollowsBlueprint test-pure-unit
describe('projectLogEntry', () => {
  it('keys the line by revision and reads the actor seat', () => {
    expect(projectAlone(makeRecord({ type: 'end-turn' }))).toMatchObject({
      key: 'record-3',
      seat: 1,
      refusal: null,
    });
    const clock: ActionRecord = { ...makeRecord({ type: 'end-turn' }), actor: { kind: 'clock' } };
    expect(projectAlone(clock).seat).toBeNull();
  });

  it('shows the dice of a roll once they are known', () => {
    expect(describeAction({ type: 'roll' }, { dice: [3, 4] })).toEqual({
      sentence: 'roll',
      parts: [{ kind: 'dice', dice: [3, 4] }],
      filter: 'dice',
    });
    expect(describeAction({ type: 'roll' }).parts).toEqual([
      { kind: 'icon', concept: 'action.roll' },
    ]);
    expect(describeAction({ type: 'roll' }, { firstSeat: 0 }).parts).toEqual([
      { kind: 'icon', concept: 'action.roll' },
    ]);
  });

  it('files placements and purchases under builds', () => {
    expect(describeAction({ type: 'place-road', edge: 11 })).toEqual({
      sentence: 'place-road',
      parts: [{ kind: 'icon', concept: 'action.place-road' }],
      filter: 'builds',
    });
    expect(
      describeAction({ type: 'buy-development-card' }, { developmentCard: 'knight' }).parts,
    ).toEqual([
      { kind: 'icon', concept: 'action.buy-development-card' },
      { kind: 'icon', concept: 'development-card.knight' },
    ]);
    expect(describeAction({ type: 'buy-development-card' }).parts).toHaveLength(1);
    expect(describeAction({ type: 'place-settlement', vertex: 3 }).filter).toBe('builds');
    expect(describeAction({ type: 'place-city', vertex: 3 }).filter).toBe('builds');
  });

  it('shows the card played, the cards discarded and the blocker moved', () => {
    expect(
      describeAction({ type: 'play-development-card', card: { kind: 'monopoly', resource: 'ore' } })
        .parts,
    ).toEqual([{ kind: 'icon', concept: 'development-card.monopoly' }]);
    expect(describeAction({ type: 'discard', cards: { wood: 2 } }).parts).toEqual([
      { kind: 'icon', concept: 'action.discard' },
      { kind: 'cards', cards: { wood: 2 } },
    ]);
    expect(describeAction({ type: 'move-blocker', blocker: 'blocker', tile: 4 })).toMatchObject({
      sentence: 'move-blocker',
      parts: [{ kind: 'icon', concept: 'marker.blocker' }],
    });
    expect(describeAction({ type: 'move-blocker', blocker: 'pirate', tile: 40 })).toMatchObject({
      sentence: 'move-pirate',
      parts: [{ kind: 'icon', concept: 'marker.pirate' }],
    });
  });

  it('shows the card of two roads by a road, played or bought', () => {
    const road = { kind: 'icon', concept: 'action.place-road' };
    const played = { type: 'play-development-card', card: { kind: 'road-building' } } as const;
    expect(describeAction(played).parts).toEqual([road]);
    expect(
      describeAction({ type: 'buy-development-card' }, { developmentCard: 'road-building' }).parts,
    ).toEqual([{ kind: 'icon', concept: 'action.buy-development-card' }, road]);
  });

  it('shows the victim of a steal and the card only to who may see it', () => {
    expect(
      describeAction({ type: 'steal', victim: 2 }, { stolenCards: [{ victim: 2, card: 'wool' }] })
        .parts,
    ).toEqual([
      { kind: 'icon', concept: 'action.steal' },
      { kind: 'seat', seat: 2 },
      { kind: 'cards', cards: { wool: 1 } },
    ]);
    expect(describeAction({ type: 'steal', victim: 2 }).parts).toHaveLength(2);
  });

  it('files every trade step under trades', () => {
    const cards = { give: { wood: 1 }, receive: { ore: 1 } };
    const swap = [
      { kind: 'cards', cards: { wood: 1 } },
      { kind: 'swap' },
      { kind: 'cards', cards: { ore: 1 } },
    ];
    expect(describeAction({ type: 'offer-trade', ...cards, recipients: [2] }).parts).toEqual(swap);
    expect(describeAction({ type: 'trade-with-bank', ...cards }).parts).toEqual(swap);
    expect(
      describeAction({ type: 'answer-trade', offer: 1, answer: { kind: 'refuse' } }).parts,
    ).toEqual([{ kind: 'icon', concept: 'marker.refuse' }]);
    expect(
      describeAction({ type: 'answer-trade', offer: 1, answer: { kind: 'accept' } }).parts,
    ).toEqual([{ kind: 'icon', concept: 'marker.accept' }]);
    expect(describeAction({ type: 'confirm-trade', offer: 1, partner: 2 }).parts).toEqual([
      { kind: 'icon', concept: 'action.offer-trade' },
      { kind: 'seat', seat: 2 },
    ]);
    expect(describeAction({ type: 'withdraw-trade', offer: 1 }).filter).toBe('trades');
  });

  it('shows the turn, the start and the seats handed to a bot and back', () => {
    expect(describeAction({ type: 'pass-build-window' }).parts).toEqual([
      { kind: 'icon', concept: 'action.pass-build-window' },
    ]);
    expect(describeAction({ type: 'game-started', roster: [] }).parts).toEqual([
      { kind: 'icon', concept: 'ui.start' },
    ]);
    expect(describeAction({ type: 'seat-taken-over', seat: 2, reason: 'absent' }).parts).toEqual([
      { kind: 'seat', seat: 2 },
      { kind: 'robot', seat: 2 },
    ]);
    expect(describeAction({ type: 'seat-resumed', seat: 2 }).parts).toEqual([
      { kind: 'seat', seat: 2 },
      { kind: 'icon', concept: 'ui.connected' },
    ]);
  });

  it('writes a clock event as an other line', () => {
    expect(describeAction({ type: 'offer-expired', offer: 1 }).sentence).toBe('other');
    expect(describeAction({ type: 'build-window-closed', seat: 2 })).toEqual({
      sentence: 'other',
      parts: [{ kind: 'icon', concept: 'marker.clock' }],
      filter: null,
    });
  });

  it('names each answer to a progress card, and shows its card only where the log may', () => {
    const lines = (
      [
        [{ type: 'give-commodity', commodity: 'coin' }, ['commodity.coin']],
        [{ type: 'give-commodity', commodity: null }, []],
        [{ type: 'take-progress-card', card: 'spy' }, ['progress-card.spy']],
        [{ type: 'discard-progress-card', card: null }, []],
        [{ type: 'choose-progress-reward', track: 'trade' }, ['track.trade']],
        [{ type: 'remove-defender', vertex: 2 }, []],
        [{ type: 'place-deserted-defender', vertex: 2 }, []],
      ] as const
    ).map(([action, concepts]) => [
      describeAction(action),
      {
        sentence: action.type,
        parts: [`action.${action.type}`, ...concepts].map((concept) => ({ kind: 'icon', concept })),
        filter: null,
      },
    ]);
    for (const [line, expected] of lines) expect(line).toEqual(expected);
    expect(describeAction({ type: 'take-cards', cards: { ore: 2 } })).toEqual({
      sentence: 'take-cards',
      parts: [
        { kind: 'icon', concept: 'action.take-cards' },
        { kind: 'cards', cards: { ore: 2 } },
      ],
      filter: null,
    });
    expect(describeAction({ type: 'give-cards', cards: {} }).sentence).toBe('give-cards');
  });

  it('names the rush roll with its dice', () => {
    expect(describeAction({ type: 'rush-rolled', interval: 1 }, { dice: [2, 5] })).toEqual({
      sentence: 'rush-rolled',
      parts: [{ kind: 'dice', dice: [2, 5] }],
      filter: 'dice',
    });
  });

  it('names every sea and city build as a build', () => {
    const builds: readonly Action[] = [
      { type: 'place-ship', edge: 11 },
      { type: 'improve-city', track: 'trade' },
      { type: 'build-city-wall', vertex: 3 },
      { type: 'build-defender', vertex: 3 },
      { type: 'promote-defender', vertex: 3 },
    ];
    for (const action of builds) {
      expect(describeAction(action)).toEqual({
        sentence: action.type,
        parts: [{ kind: 'icon', concept: `action.${action.type}` }],
        filter: 'builds',
      });
    }
  });

  it('names every other move of the expansions and the rush vote', () => {
    const moves: readonly Action[] = [
      { type: 'move-ship', from: 1, to: 2 },
      { type: 'activate-defender', vertex: 3 },
      { type: 'move-defender', from: 3, to: 4 },
      { type: 'displace-defender', from: 3, to: 4 },
      { type: 'chase-blocker', defender: 3 },
      { type: 'choose-gold', resources: { ore: 1 } },
      { type: 'choose-pillaged-city', vertex: 3 },
      { type: 'relocate-defender', to: null },
      { type: 'choose-aqueduct-resource', resource: 'wool' },
      { type: 'vote-done' },
    ];
    for (const action of moves) {
      expect(describeAction(action)).toEqual({
        sentence: action.type,
        parts: [{ kind: 'icon', concept: `action.${action.type}` }],
        filter: null,
      });
    }
    expect(describeAction({ type: 'play-progress-card', card: { kind: 'double-ore' } })).toEqual({
      sentence: 'progress.double-ore',
      parts: [{ kind: 'icon', concept: 'progress-card.double-ore' }],
      filter: null,
    });
    expect(
      describeAction({ type: 'play-progress-card', card: { kind: 'spy', victim: 1 } }).sentence,
    ).toBe('progress.spy');
  });
});

describe('projectRefusalEntry', () => {
  it('shows a refusal with its icon and its reason', () => {
    expect(
      projectRefusalEntry({ id: 4, seat: 0, refusal: 'not-your-turn', spot: null, revision: 2 }),
    ).toEqual({
      key: 'refusal-4',
      seat: 0,
      parts: [{ kind: 'icon', concept: 'refusal.not-your-turn' }],
      sentence: 'other',
      refusal: 'not-your-turn',
      filter: null,
    });
  });
});

describe('filterLog', () => {
  it('keeps every line or the lines of one filter', () => {
    const log = projectLog(
      [makeRecord({ type: 'roll' }, null, 1), makeRecord({ type: 'end-turn' }, null, 2)],
      [],
    );
    expect(filterLog(log, 'all')).toHaveLength(2);
    expect(filterLog(log, 'dice').map((entry) => entry.key)).toEqual(['record-1']);
  });
});

describe('listShownCards', () => {
  it('lists each held card and says when there are several', () => {
    expect(listShownCards({ cloth: 1 })).toEqual([{ card: 'cloth', count: 1, isSeveral: false }]);
    expect(listShownCards({ wood: 2, ore: 1 })).toEqual([
      { card: 'wood', count: 2, isSeveral: true },
      { card: 'ore', count: 1, isSeveral: false },
    ]);
  });
});

describe('projectLogEntry for every trade and turn move', () => {
  it('files each trade under trades with its own parts', () => {
    expect(describeAction({ type: 'buy-development-card' })).toEqual({
      sentence: 'buy-development-card',
      parts: [{ kind: 'icon', concept: 'action.buy-development-card' }],
      filter: 'builds',
    });
    expect(describeAction({ type: 'answer-trade', offer: 1, answer: { kind: 'accept' } })).toEqual({
      sentence: 'answer-trade',
      parts: [{ kind: 'icon', concept: 'marker.accept' }],
      filter: 'trades',
    });
    expect(describeAction({ type: 'confirm-trade', offer: 1, partner: 2 })).toEqual({
      sentence: 'confirm-trade',
      parts: [
        { kind: 'icon', concept: 'action.offer-trade' },
        { kind: 'seat', seat: 2 },
      ],
      filter: 'trades',
    });
    expect(describeAction({ type: 'withdraw-trade', offer: 1 })).toEqual({
      sentence: 'withdraw-trade',
      parts: [{ kind: 'icon', concept: 'action.withdraw-trade' }],
      filter: 'trades',
    });
    expect(
      describeAction({ type: 'trade-with-bank', give: { wheat: 4 }, receive: { ore: 1 } }),
    ).toEqual({
      sentence: 'trade-with-bank',
      parts: [
        { kind: 'cards', cards: { wheat: 4 } },
        { kind: 'swap' },
        { kind: 'cards', cards: { ore: 1 } },
      ],
      filter: 'trades',
    });
    expect(
      describeAction({
        type: 'offer-trade',
        give: { wool: 1 },
        receive: { wood: 1 },
        recipients: [1],
      }).filter,
    ).toBe('trades');
  });

  it('names the end of a turn and of a build window, and marks the clock moves', () => {
    expect(describeAction({ type: 'end-turn' })).toEqual({
      sentence: 'end-turn',
      parts: [{ kind: 'icon', concept: 'action.end-turn' }],
      filter: null,
    });
    expect(describeAction({ type: 'pass-build-window' })).toEqual({
      sentence: 'pass-build-window',
      parts: [{ kind: 'icon', concept: 'action.pass-build-window' }],
      filter: null,
    });
    expect(describeAction({ type: 'offer-expired', offer: 1 }).parts).toEqual([
      { kind: 'icon', concept: 'marker.clock' },
    ]);
  });
});

describe('attachHarvest', () => {
  const roll = projectAlone(makeRecord({ type: 'roll' }, { dice: [2, 3] }));
  const harvest = {
    revision: 3,
    gains: [
      { seat: 0, cards: { wood: 1 } },
      { seat: 1, cards: { ore: 2, paper: 1 } },
    ],
  };

  it("shows the roller's gain after the dice, then each other seat with its gain", () => {
    expect(attachHarvest(roll, harvest).parts).toEqual([
      { kind: 'dice', dice: [2, 3] },
      {
        kind: 'gain',
        seat: null,
        cards: [
          { card: 'ore', count: 2 },
          { card: 'paper', count: 1 },
        ],
      },
      { kind: 'gain', seat: 0, cards: [{ card: 'wood', count: 1 }] },
    ]);
  });

  it('leaves a line of another revision, or every line without a harvest, as it is', () => {
    const later = projectAlone(makeRecord({ type: 'end-turn' }, null, 4));
    expect(attachHarvest(later, harvest)).toBe(later);
    expect(attachHarvest(roll, null)).toBe(roll);
  });

  it('shows the gains on the roll line of the whole log', () => {
    const records = [
      makeRecord({ type: 'roll' }, { dice: [2, 3] }, 3),
      makeRecord({ type: 'end-turn' }, null, 4),
    ];
    const lines = projectLog(records, [], harvest);
    expect(lines.map((line) => line.parts.filter((part) => part.kind === 'gain').length)).toEqual([
      0, 2,
    ]);
  });
});
