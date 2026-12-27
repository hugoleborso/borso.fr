import type { ActionRecord } from '@domain/action.types';
import type { DicePair, DieFace } from '@domain/dice.types';
import { listHarvest } from '@domain/rules/production.core';
import { readNumberToken } from '@domain/board/coast.core';
import type { AbsenceSummary } from '@domain/views/live-message.types';
import { describe, expect, it } from 'vitest';
import type { GameAnswer } from './api.client';
import {
  appendRecords,
  measureRollHarvest,
  parseLiveMessage,
  receiveAnswer,
  receiveLiveMessage,
  selectViewerColour,
} from './game-cache.core';
import { FIXTURE_TABLE, makeFixtureCache, makeFixtureView } from './game-cache.test-utils';

const ABSENCE: AbsenceSummary = {
  reason: 'absent',
  turns: 1,
  dice: [4, 5],
  received: { wood: 1 },
  stolen: {},
  built: [],
  points: { before: 3, after: 3 },
};

const CACHE = makeFixtureCache({ absences: [{ seat: 1, since: '2026-12-20T10:00:00.000Z' }] });

function makeAnswer(revision: number): GameAnswer {
  return {
    code: CACHE.code,
    status: 'live',
    hostSeat: 0,
    rematchCode: null,
    groupId: null,
    table: FIXTURE_TABLE,
    view: makeFixtureView({ revision, connectedSeats: [0, 3] }),
    log: [],
    absence: null,
  };
}

// @FollowsBlueprint test-pure-unit
describe('receiveAnswer', () => {
  it('fills an empty cache from the answer, the group of the game included', () => {
    expect(receiveAnswer(undefined, { ...makeAnswer(1), groupId: 'g1' }).groupId).toBe('g1');
    expect(receiveAnswer(undefined, makeAnswer(1))).toMatchObject({
      connectedSeats: [0, 3],
      absences: [],
      reactions: [],
    });
  });

  it('takes a newer answer and keeps the absences it does not carry', () => {
    const next = receiveAnswer(CACHE, makeAnswer(CACHE.view.revision + 1));
    expect(next.view.revision).toBe(CACHE.view.revision + 1);
    expect(next.absences).toBe(CACHE.absences);
  });

  it('keeps the cache when the answer is older', () => {
    expect(receiveAnswer(CACHE, makeAnswer(CACHE.view.revision - 1))).toBe(CACHE);
  });

  it('keeps the spectator count and the reactions heard, which the answer does not carry', () => {
    const reactions = [{ id: 1, from: 2, reaction: 'cheer', target: null }] as const;
    const watched = { ...CACHE, spectatorCount: 3, reactions };
    const next = receiveAnswer(watched, makeAnswer(CACHE.view.revision + 1));
    expect(next.spectatorCount).toBe(3);
    expect(next.reactions).toBe(reactions);
  });
});

describe('receiveLiveMessage', () => {
  it('takes a newer view and reads the status from its phase', () => {
    const revision = CACHE.view.revision + 1;
    expect(
      receiveLiveMessage(CACHE, {
        kind: 'view',
        view: makeFixtureView({ revision, phase: 'lobby' }),
        records: [],
        absence: null,
      }).status,
    ).toBe('lobby');
    expect(
      receiveLiveMessage(CACHE, {
        kind: 'view',
        view: makeFixtureView({ revision, phase: 'finished' }),
        records: [],
        absence: null,
      }).status,
    ).toBe('finished');
    expect(
      receiveLiveMessage(CACHE, {
        kind: 'view',
        view: makeFixtureView({ revision, phase: 'main', setup: null }),
        records: [],
        absence: null,
      }).status,
    ).toBe('live');
  });

  it('ignores an older view', () => {
    expect(
      receiveLiveMessage(CACHE, {
        kind: 'view',
        view: makeFixtureView({ revision: -1 }),
        records: [],
        absence: null,
      }),
    ).toBe(CACHE);
  });

  it('takes the table and the presence, and leaves a reaction to the screen', () => {
    expect(receiveLiveMessage(CACHE, { kind: 'table', table: [] }).table).toEqual([]);
    expect(
      receiveLiveMessage(CACHE, {
        kind: 'presence',
        connectedSeats: [3],
        absences: [],
        hostSeat: 1,
        spectatorCount: 2,
      }),
    ).toMatchObject({
      connectedSeats: [3],
      absences: [],
      hostSeat: 1,
    });
    const rematchOpen = receiveLiveMessage(CACHE, { kind: 'rematch', code: 'QW3RT' });
    expect(rematchOpen.rematchCode).toBe('QW3RT');
    expect(receiveLiveMessage(rematchOpen, { kind: 'rematch', code: null }).rematchCode).toBeNull();
    expect(receiveLiveMessage(CACHE, { kind: 'group', groupId: 'g1' }).groupId).toBe('g1');
    const heard = receiveLiveMessage(CACHE, {
      kind: 'reaction',
      from: 1,
      reaction: 'cheer',
      target: null,
    });
    const twice = receiveLiveMessage(heard, {
      kind: 'reaction',
      from: null,
      reaction: 'wow',
      target: 2,
    });
    expect(twice.reactions).toEqual([
      { id: 2, from: null, reaction: 'wow', target: 2 },
      { id: 1, from: 1, reaction: 'cheer', target: null },
    ]);
    expect(twice.view).toBe(CACHE.view);
  });
});

describe('parseLiveMessage', () => {
  it('reads each message kind the socket sends', () => {
    expect(parseLiveMessage(JSON.stringify({ kind: 'table', table: FIXTURE_TABLE }))?.kind).toBe(
      'table',
    );
    expect(
      parseLiveMessage(JSON.stringify({ kind: 'reaction', from: null, reaction: 'wow', target: 2 }))
        ?.kind,
    ).toBe('reaction');
    expect(parseLiveMessage(JSON.stringify({ kind: 'rematch', code: 'QW3RT' }))?.kind).toBe(
      'rematch',
    );
    expect(parseLiveMessage(JSON.stringify({ kind: 'rematch', code: null }))).toStrictEqual({
      kind: 'rematch',
      code: null,
    });
    expect(parseLiveMessage(JSON.stringify({ kind: 'group', groupId: 'g1' }))).toStrictEqual({
      kind: 'group',
      groupId: 'g1',
    });
    expect(
      parseLiveMessage(
        JSON.stringify({
          kind: 'presence',
          connectedSeats: [0],
          absences: [],
          hostSeat: 0,
          spectatorCount: 0,
        }),
      )?.kind,
    ).toBe('presence');
    expect(
      parseLiveMessage(
        JSON.stringify({ kind: 'view', view: makeFixtureView(), records: [], absence: null }),
      )?.kind,
    ).toBe('view');
  });

  it('refuses a view, a table seat or a record that lacks what the screen reads', () => {
    const view = makeFixtureView();
    const malformedViews = [
      null,
      5,
      { phase: view.phase, legalActions: [] },
      { revision: '1', phase: view.phase, legalActions: [] },
      { revision: 1, legalActions: [] },
      { revision: 1, phase: view.phase },
    ];
    for (const malformed of malformedViews) {
      expect(
        parseLiveMessage(
          JSON.stringify({ kind: 'view', view: malformed, records: [], absence: null }),
        ),
      ).toBeNull();
    }
    for (const malformed of [null, 5, { colour: 'red' }, { seat: 0 }]) {
      expect(parseLiveMessage(JSON.stringify({ kind: 'table', table: [malformed] }))).toBeNull();
    }
    for (const malformed of [null, 5, { action: { type: 'roll' } }, { revision: 1 }]) {
      expect(
        parseLiveMessage(
          JSON.stringify({ kind: 'view', view, records: [malformed], absence: null }),
        ),
      ).toBeNull();
    }
  });

  it('refuses what is not a known message', () => {
    expect(parseLiveMessage('not json')).toBeNull();
    expect(parseLiveMessage(new ArrayBuffer(2))).toBeNull();
    expect(
      parseLiveMessage(
        JSON.stringify({ kind: 'reaction', from: null, reaction: 'shrug', target: null }),
      ),
    ).toBeNull();
  });
});

describe('selectViewerColour', () => {
  it('reads the colour of the viewer seat', () => {
    expect(selectViewerColour(makeFixtureCache({}, 1))).toBe('blue');
    expect(selectViewerColour(makeFixtureCache({ table: [] }))).toBeNull();
    expect(
      selectViewerColour(makeFixtureCache({ view: makeFixtureView({}, { kind: 'spectator' }) })),
    ).toBeNull();
  });
});

describe('newest view wins at an equal revision', () => {
  it('takes an answer or a pushed view of the same revision', () => {
    const cache = makeFixtureCache();
    const sameRevision: GameAnswer = {
      code: cache.code,
      status: 'live',
      hostSeat: 0,
      rematchCode: null,
      groupId: null,
      table: FIXTURE_TABLE.slice(0, 2),
      view: cache.view,
      log: [],
      absence: null,
    };
    expect(receiveAnswer(cache, sameRevision).table).toHaveLength(2);
    const pushed = { ...cache.view, connectedSeats: [3] };
    expect(
      receiveLiveMessage(cache, { kind: 'view', view: pushed, records: [], absence: null })
        .connectedSeats,
    ).toEqual([3]);
  });

  it('reads only a message sent as text', () => {
    const presence = JSON.stringify({
      kind: 'presence',
      connectedSeats: [0],
      absences: [],
      hostSeat: 0,
      spectatorCount: 0,
    });
    expect(parseLiveMessage([presence])).toBeNull();
  });
});

function recordAt(revision: number): ActionRecord {
  return {
    revision,
    actor: { kind: 'clock' },
    action: { type: 'roll' },
    outcome: null,
    at: '2026-12-21T09:00:00.000Z',
    revisionSeen: revision,
  };
}

describe('appendRecords', () => {
  it('appends the records that follow the log and skips those it holds', () => {
    expect(
      appendRecords([recordAt(1)], [recordAt(1), recordAt(2)]).map((record) => record.revision),
    ).toEqual([1, 2]);
    expect(appendRecords([], [recordAt(1)]).map((record) => record.revision)).toEqual([1]);
  });

  it('keeps the log when the pushed records leave a gap', () => {
    const log = [recordAt(1)];
    expect(appendRecords(log, [recordAt(3)])).toBe(log);
    expect(appendRecords(log, [])).toBe(log);
  });

  it('appends the records a pushed view carries', () => {
    const cache = makeFixtureCache({ log: [recordAt(1)] });
    const view = makeFixtureView({ revision: cache.view.revision + 1 });
    expect(
      receiveLiveMessage(cache, { kind: 'view', view, records: [recordAt(2)], absence: null }).log,
    ).toHaveLength(2);
  });
});

function rollAt(revision: number, dice: DicePair): ActionRecord {
  return { ...recordAt(revision), actor: { kind: 'seat', seat: 1 }, outcome: { dice } };
}

const PLAIN = makeFixtureView();
const FACES: readonly DieFace[] = [1, 2, 3, 4, 5, 6];
const ROLLED_TILE = PLAIN.board.tiles.find((tile) =>
  FACES.some((face) => readNumberToken(tile.face) === face + 1),
);
const SECOND_DIE =
  FACES.find(
    (face) => ROLLED_TILE !== undefined && readNumberToken(ROLLED_TILE.face) === face + 1,
  ) ?? 1;
const CORNERS = PLAIN.board.vertices.filter((vertex) =>
  vertex.tiles.includes(ROLLED_TILE?.id ?? -1),
);
const BEFORE = makeFixtureView({
  buildings: CORNERS.slice(0, 2).map((vertex, index) => ({
    vertex: vertex.id,
    seat: index + 1,
    kind: 'settlement',
  })),
});
const PRODUCING_DICE: DicePair = [1, SECOND_DIE];

describe('measureRollHarvest', () => {
  it('lists what each seat got from the roll that made the next revision', () => {
    const after = makeFixtureView({ revision: BEFORE.revision + 1 });
    const harvest = measureRollHarvest(BEFORE, after, [rollAt(after.revision, PRODUCING_DICE)]);
    const gains = listHarvest(BEFORE, PRODUCING_DICE[0] + PRODUCING_DICE[1]);
    expect(gains.length).toBeGreaterThan(1);
    expect(harvest).toEqual({ revision: after.revision, gains });
  });

  it('lists nothing after a skipped revision or a record that rolled no dice', () => {
    const later = makeFixtureView({ revision: BEFORE.revision + 2 });
    expect(measureRollHarvest(BEFORE, later, [rollAt(later.revision, PRODUCING_DICE)])).toBeNull();
    const next = makeFixtureView({ revision: BEFORE.revision + 1 });
    expect(measureRollHarvest(BEFORE, next, [recordAt(next.revision)])).toBeNull();
    expect(measureRollHarvest(BEFORE, next, [rollAt(BEFORE.revision, PRODUCING_DICE)])).toBeNull();
  });

  it('keeps the last harvest through the views that follow, and starts an empty cache with none', () => {
    const cache = makeFixtureCache();
    const rolled = makeFixtureView({ revision: cache.view.revision + 1 });
    const harvested = receiveLiveMessage(cache, {
      kind: 'view',
      view: rolled,
      records: [rollAt(rolled.revision, PRODUCING_DICE)],
      absence: null,
    });
    expect(harvested.harvest?.revision).toBe(rolled.revision);
    const built = makeFixtureView({ revision: rolled.revision + 1 });
    const later = receiveLiveMessage(harvested, {
      kind: 'view',
      view: built,
      records: [],
      absence: null,
    });
    expect(later.harvest).toBe(harvested.harvest);
    const answered = receiveAnswer(harvested, {
      code: cache.code,
      status: 'live',
      hostSeat: 0,
      rematchCode: null,
      groupId: null,
      table: FIXTURE_TABLE,
      view: rolled,
      log: [],
      absence: null,
    });
    expect(answered.harvest).toBe(harvested.harvest);
    expect(receiveAnswer(undefined, makeAnswer(1)).harvest).toBeNull();
  });
});

function parseView(carried: object) {
  return parseLiveMessage(
    JSON.stringify({ kind: 'view', view: makeFixtureView(), records: [], ...carried }),
  );
}

describe('the summary of an absence', () => {
  it('comes with an answer or a pushed view, and goes with the next one that has none', () => {
    const answered = receiveAnswer(undefined, { ...makeAnswer(1), absence: ABSENCE });
    expect(answered.absence).toBe(ABSENCE);
    const view = makeFixtureView({ revision: 2 });
    const resumed = receiveLiveMessage(answered, {
      kind: 'view',
      view,
      records: [],
      absence: null,
    });
    expect(resumed.absence).toBeNull();
    const taken = receiveLiveMessage(resumed, {
      kind: 'view',
      view,
      records: [],
      absence: ABSENCE,
    });
    expect(taken.absence).toBe(ABSENCE);
  });

  it('is read from a pushed view, and is none from an older server or in a shape nobody knows', () => {
    expect(parseView({ absence: ABSENCE })).toMatchObject({ absence: ABSENCE });
    expect(parseView({})).toMatchObject({ kind: 'view', absence: null });
    const { turns: _turns, ...withoutTurns } = ABSENCE;
    const { points: _points, ...withoutPoints } = ABSENCE;
    const { built: _built, ...withoutBuilt } = ABSENCE;
    for (const unknown of [3, withoutTurns, withoutPoints, withoutBuilt]) {
      expect(parseView({ absence: unknown })).toMatchObject({ kind: 'view', absence: null });
    }
  });
});
