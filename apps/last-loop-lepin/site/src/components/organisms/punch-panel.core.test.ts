import { describe, expect, it } from 'vitest';
import type { RankedRunnerDto } from '../../lib/race.types';
import {
  collectStationPassers,
  countPunchedTiles,
  buildUndoRequests,
  filterPunchTiles,
  describePunchPanel,
  describeRunnerForPunch,
  type PunchPanelFacts,
  listStationTiles,
  readPunchId,
  selectRunnerBibLabel,
  selectRunnerBibText,
  selectMarkFact,
  selectPunchTileTone,
  EMPTY_PUNCH_OVERLAY,
  listPunchTiles,
  projectPunchLoopClock,
  withoutPendingPunch,
  withPendingPunch,
  withPunchBack,
} from './punch-panel.core';

const RACE_START = '2026-06-13T04:00:00.000Z';
const RACE_START_MS = new Date(RACE_START).getTime();
const HOUR_MS = 60 * 60 * 1000;

function buildRunner(slug: string, overrides: Partial<RankedRunnerDto> = {}): RankedRunnerDto {
  return {
    runner: {
      editionSlug: 'lepin-2026',
      slug,
      displayName: slug,
      photoKey: null,
      photoUrl: null,
      bib: 1,
    },
    rank: 1,
    status: { kind: 'in-race', lastLoop: 0 },
    lastLoopDurationMs: null,
    lastFinishedAt: null,
    ...overrides,
  };
}

// @FollowsBlueprint test-pure-unit
describe('projectPunchLoopClock', () => {
  it('starts on loop one at the gun', () => {
    const clock = projectPunchLoopClock(RACE_START, 60, RACE_START_MS);
    expect(clock.currentLoopIndex).toBe(1);
    expect(clock.progressInLoop).toBe(0);
    expect(clock.minutesToNextTop).toBe(60);
  });

  it('clamps a time before the gun to the start', () => {
    const clock = projectPunchLoopClock(RACE_START, 60, RACE_START_MS - HOUR_MS);
    expect(clock.currentLoopIndex).toBe(1);
    expect(clock.progressInLoop).toBe(0);
  });

  it('reports the progress through the current loop', () => {
    const clock = projectPunchLoopClock(RACE_START, 60, RACE_START_MS + HOUR_MS / 2);
    expect(clock.progressInLoop).toBeCloseTo(0.5, 5);
    expect(clock.minutesToNextTop).toBe(30);
  });

  it('moves to the next loop on the top of the hour', () => {
    const clock = projectPunchLoopClock(RACE_START, 60, RACE_START_MS + HOUR_MS);
    expect(clock.currentLoopIndex).toBe(2);
  });

  it('treats an interval below one minute as one minute', () => {
    const clock = projectPunchLoopClock(RACE_START, 0, RACE_START_MS + 60_000);
    expect(clock.currentLoopIndex).toBe(2);
  });
});

describe('withPendingPunch', () => {
  it('records a runner against the loop being punched', () => {
    const overlay = withPendingPunch(EMPTY_PUNCH_OVERLAY, 3, 'alice');
    expect(overlay).toEqual({ loopIndex: 3, runnerSlugs: new Set(['alice']) });
  });

  it('keeps runners already recorded against the same loop', () => {
    const overlay = withPendingPunch(withPendingPunch(EMPTY_PUNCH_OVERLAY, 3, 'alice'), 3, 'bob');
    expect(overlay.runnerSlugs).toEqual(new Set(['alice', 'bob']));
  });

  it('drops runners recorded against an earlier loop', () => {
    const overlay = withPendingPunch(withPendingPunch(EMPTY_PUNCH_OVERLAY, 3, 'alice'), 4, 'bob');
    expect(overlay).toEqual({ loopIndex: 4, runnerSlugs: new Set(['bob']) });
  });
});

describe('withoutPendingPunch', () => {
  it('removes a runner from the current loop', () => {
    const overlay = withoutPendingPunch(
      withPendingPunch(EMPTY_PUNCH_OVERLAY, 3, 'alice'),
      3,
      'alice',
    );
    expect(overlay.runnerSlugs.size).toBe(0);
  });

  it('leaves an empty overlay for a loop that recorded nothing', () => {
    const overlay = withoutPendingPunch(EMPTY_PUNCH_OVERLAY, 3, 'alice');
    expect(overlay).toEqual({ loopIndex: 3, runnerSlugs: new Set() });
  });
});

describe('withPunchBack', () => {
  it('shows the punch again beside the others of its loop', () => {
    const overlay = withPunchBack(withPendingPunch(EMPTY_PUNCH_OVERLAY, 3, 'bob'), 3, 'alice');
    expect(overlay).toEqual({ loopIndex: 3, runnerSlugs: new Set(['bob', 'alice']) });
  });

  it('leaves the punches of a later loop alone', () => {
    const later = withPendingPunch(EMPTY_PUNCH_OVERLAY, 4, 'bob');
    expect(withPunchBack(later, 3, 'alice')).toBe(later);
  });
});

describe('listPunchTiles', () => {
  const clock = projectPunchLoopClock(RACE_START, 60, RACE_START_MS + HOUR_MS / 2);

  it('skips runners who are out of the race', () => {
    const out = buildRunner('dan', { status: { kind: 'dnf', outAtLoop: 1, reason: 'late' } });
    expect(listPunchTiles([out], clock, EMPTY_PUNCH_OVERLAY)).toEqual([]);
  });

  it('marks a runner the server already credited as punched', () => {
    const credited = buildRunner('alice', { status: { kind: 'in-race', lastLoop: 1 } });
    const tiles = listPunchTiles([credited], clock, EMPTY_PUNCH_OVERLAY);
    expect(tiles[0]?.isPunched).toBe(true);
    expect(tiles[0]?.closedLoopCount).toBe(1);
  });

  it('marks a runner whose tap is still in flight as punched', () => {
    const waiting = buildRunner('bob');
    const overlay = withPendingPunch(EMPTY_PUNCH_OVERLAY, 1, 'bob');
    expect(listPunchTiles([waiting], clock, overlay)[0]?.isPunched).toBe(true);
  });

  it('ignores an overlay entry recorded against another loop', () => {
    const waiting = buildRunner('bob');
    const overlay = withPendingPunch(EMPTY_PUNCH_OVERLAY, 9, 'bob');
    expect(listPunchTiles([waiting], clock, overlay)[0]?.isPunched).toBe(false);
  });

  it('does not call a runner late half way through the loop', () => {
    expect(listPunchTiles([buildRunner('bob')], clock, EMPTY_PUNCH_OVERLAY)[0]?.isLate).toBe(false);
  });

  it('calls an unpunched runner late close to the top of the hour', () => {
    const lateClock = projectPunchLoopClock(RACE_START, 60, RACE_START_MS + 0.9 * HOUR_MS);
    expect(listPunchTiles([buildRunner('bob')], lateClock, EMPTY_PUNCH_OVERLAY)[0]?.isLate).toBe(
      true,
    );
  });

  it('does not call a runner late exactly on the lateness threshold', () => {
    const thresholdClock = projectPunchLoopClock(RACE_START, 60, RACE_START_MS + 0.85 * HOUR_MS);
    expect(
      listPunchTiles([buildRunner('bob')], thresholdClock, EMPTY_PUNCH_OVERLAY)[0]?.isLate,
    ).toBe(false);
  });

  it('never calls a punched runner late', () => {
    const lateClock = projectPunchLoopClock(RACE_START, 60, RACE_START_MS + 0.9 * HOUR_MS);
    const credited = buildRunner('alice', { status: { kind: 'in-race', lastLoop: 1 } });
    expect(listPunchTiles([credited], lateClock, EMPTY_PUNCH_OVERLAY)[0]?.isLate).toBe(false);
  });
});

describe('selectPunchTileTone', () => {
  it('reads as pending when the runner is neither punched nor late', () => {
    expect(selectPunchTileTone(false, false)).toBe('pending');
  });

  it('reads as punched once the loop is credited', () => {
    expect(selectPunchTileTone(true, false)).toBe('punched');
  });

  it('reads as late when the top of the hour is close and nobody came through', () => {
    expect(selectPunchTileTone(false, true)).toBe('late');
  });

  it('lets punched win over late, which listPunchTiles never produces together', () => {
    expect(selectPunchTileTone(true, true)).toBe('punched');
  });
});

// @FollowsBlueprint test-pure-unit
describe('collectStationPassers', () => {
  it('keeps the runners who passed that station on that loop', () => {
    const passages = [
      { runnerSlug: 'alice', stationId: 'col', loopIndex: 2 },
      { runnerSlug: 'bob', stationId: 'col', loopIndex: 1 },
      { runnerSlug: 'carla', stationId: 'lac', loopIndex: 2 },
    ];
    expect([...collectStationPassers(passages, 'col', 2)]).toEqual(['alice']);
  });
});

// @FollowsBlueprint test-pure-unit
describe('listStationTiles', () => {
  const clock = projectPunchLoopClock(RACE_START, 60, RACE_START_MS + HOUR_MS + HOUR_MS * 0.95);

  it('marks a runner punched once the server or the overlay holds the passage, never late', () => {
    const ranked = [
      buildRunner('alice', { status: { kind: 'in-race', lastLoop: 1 } }),
      buildRunner('bob'),
      buildRunner('carla'),
      buildRunner('dora', { status: { kind: 'dnf', outAtLoop: 0, reason: 'did-not-start' } }),
    ];
    const overlay = withPendingPunch(EMPTY_PUNCH_OVERLAY, 2, 'bob');
    const tiles = listStationTiles(ranked, clock, overlay, new Set(['alice']));
    expect(tiles.map((tile) => [tile.entry.runner.slug, tile.isPunched, tile.isLate])).toEqual([
      ['alice', true, false],
      ['bob', true, false],
      ['carla', false, false],
    ]);
    expect(tiles[0]?.closedLoopCount).toBe(1);
    expect(countPunchedTiles(tiles)).toBe(2);
  });
});

// @FollowsBlueprint test-pure-unit
describe('filterPunchTiles', () => {
  const clock = projectPunchLoopClock(RACE_START, 60, RACE_START_MS + HOUR_MS + HOUR_MS * 0.5);
  const tiles = listPunchTiles(
    [buildRunner('alice', { status: { kind: 'in-race', lastLoop: 2 } }), buildRunner('bob')],
    clock,
    EMPTY_PUNCH_OVERLAY,
  );

  it('keeps the runners still to punch on the to-punch filter', () => {
    expect(
      filterPunchTiles(tiles, 'to-punch', new Set()).map((tile) => tile.entry.runner.slug),
    ).toEqual(['bob']);
  });

  it('keeps the runners already punched on the punched filter', () => {
    expect(
      filterPunchTiles(tiles, 'punched', new Set()).map((tile) => tile.entry.runner.slug),
    ).toEqual(['alice']);
  });
});

// @FollowsBlueprint test-pure-unit
describe('selectRunnerBibLabel', () => {
  it('labels a solo bib, a relay bib, and no bib', () => {
    expect(selectRunnerBibLabel(17)).toBe('#17');
    expect(selectRunnerBibLabel(1000)).toBe('#1000');
    expect(selectRunnerBibLabel(1003)).toBe('R3');
    expect(selectRunnerBibLabel(null)).toBe('');
  });
});

// @FollowsBlueprint test-pure-unit
describe('selectRunnerBibText', () => {
  it('writes a solo bib bare, a relay bib with an R, and no bib as empty', () => {
    expect(selectRunnerBibText(17)).toBe('17');
    expect(selectRunnerBibText(1003)).toBe('R3');
    expect(selectRunnerBibText(null)).toBe('');
  });
});

// @FollowsBlueprint test-pure-unit
describe('readPunchId', () => {
  it('reads the id of the punch the server answered with', () => {
    expect(readPunchId({ punch: { id: 'punch-1' } })).toBe('punch-1');
  });

  it('reads nothing from an answer without a punch id', () => {
    expect(readPunchId(null)).toBeNull();
    expect(readPunchId({ punch: null })).toBeNull();
    expect(readPunchId({ punch: { id: 7 } })).toBeNull();
  });
});

// @FollowsBlueprint test-pure-unit
describe('buildUndoRequests', () => {
  it('voids the last punch', () => {
    expect(
      buildUndoRequests(
        {
          kind: 'punch',
          punchId: 'punch-1',
          runnerSlug: 'alice',
          name: 'Alice',
          label: '#1 Alice',
          loopIndex: 2,
        },
        'lepin-2026',
      ),
    ).toEqual({
      voidPunch: { punchId: 'punch-1', editionSlug: 'lepin-2026', runnerSlug: 'alice' },
      deletePassage: null,
    });
  });

  it('deletes the last passage', () => {
    expect(
      buildUndoRequests(
        {
          kind: 'passage',
          stationId: 'col',
          runnerSlug: 'alice',
          name: 'Alice',
          label: '#1 Alice',
          loopIndex: 2,
        },
        'lepin-2026',
      ),
    ).toEqual({
      voidPunch: null,
      deletePassage: {
        editionSlug: 'lepin-2026',
        runnerSlug: 'alice',
        loopIndex: 2,
        stationId: 'col',
      },
    });
  });
});

// @FollowsBlueprint test-pure-unit
describe('describeRunnerForPunch', () => {
  it('puts the bib label before the name, and the name alone without a bib', () => {
    expect(describeRunnerForPunch({ bib: 1003, displayName: 'Les Lacustres' })).toBe(
      'R3 Les Lacustres',
    );
    expect(describeRunnerForPunch({ bib: null, displayName: 'Alice' })).toBe('Alice');
  });
});

describe('describePunchPanel', () => {
  const alice = buildRunner('alice', { status: { kind: 'in-race', lastLoop: 1 } });
  const bob = buildRunner('bob');
  const carol = buildRunner('carol');
  const FACTS: PunchPanelFacts = {
    ranked: [alice, bob, carol],
    clock: projectPunchLoopClock(RACE_START, 60, RACE_START_MS + HOUR_MS / 2),
    overlay: EMPTY_PUNCH_OVERLAY,
    stationId: null,
    passages: undefined,
    isBeingMarked: () => false,
    filter: 'to-punch',
    slugsKeptInPlace: new Set(),
    isFinishPrompted: false,
    isFailureShown: false,
  };

  it('tightens the ticket for the prompt to finish the race and for a failure', () => {
    expect(describePunchPanel(FACTS).isTicketTight).toBe(false);
    expect(describePunchPanel({ ...FACTS, isFinishPrompted: true }).isTicketTight).toBe(true);
    expect(describePunchPanel({ ...FACTS, isFailureShown: true }).isTicketTight).toBe(true);
  });

  it('notes that nobody is left, except where the prompt to finish already says it', () => {
    const nobody = { ...FACTS, ranked: [] };
    expect(describePunchPanel(FACTS).isNobodyNoteShown).toBe(false);
    expect(describePunchPanel(nobody).isNobodyNoteShown).toBe(true);
    expect(describePunchPanel({ ...nobody, isFinishPrompted: true }).isNobodyNoteShown).toBe(false);
  });

  function listHeld(facts: Partial<PunchPanelFacts>): readonly string[] {
    const { tiles } = describePunchPanel({ ...FACTS, ...facts });
    return tiles.filter((tile) => tile.isHeld).map((tile) => tile.entry.runner.slug);
  }

  it('holds the runner whose punch is leaving, and leaves the others free', () => {
    expect(listHeld({ isBeingMarked: (slug) => slug === 'bob' })).toEqual(['bob']);
  });

  it('leaves a runner just punched at his place, held, until his place is given up', () => {
    const kept = { ...FACTS, slugsKeptInPlace: new Set(['alice']) };
    const [first] = describePunchPanel(kept).shownTiles;
    expect([first?.entry.runner.slug, first?.isPunched, first?.isHeld]).toEqual([
      'alice',
      true,
      true,
    ]);
    const shown = describePunchPanel(FACTS).shownTiles;
    expect(shown.map((tile) => tile.entry.runner.slug)).toEqual(['bob', 'carol']);
  });

  it('frees a runner kept at his place once his punch is refused or undone', () => {
    const view = describePunchPanel({ ...FACTS, slugsKeptInPlace: new Set(['bob']) });
    expect(view.shownTiles.map((tile) => tile.isHeld)).toEqual([false, false]);
  });

  it('counts the finish, and shows the tiles of the filter in their tone', () => {
    const view = describePunchPanel({ ...FACTS, filter: 'punched' });
    expect(view.counts).toEqual({ punched: 1, toPunch: 2 });
    expect(view.shownTiles.map((tile) => [tile.entry.runner.slug, tile.tone])).toEqual([
      ['alice', 'punched'],
    ]);
  });

  it('gives no count of a station whose passages are unread, and nobody as passed', () => {
    const view = describePunchPanel({ ...FACTS, stationId: 'bridge' });
    expect(view.counts).toBeNull();
    expect(view.tiles.map((tile) => tile.isPunched)).toEqual([false, false, false]);
  });

  it('counts the runners who passed a station in this loop', () => {
    const passages = [{ runnerSlug: 'bob', stationId: 'bridge', loopIndex: 1 }];
    const view = describePunchPanel({ ...FACTS, stationId: 'bridge', passages });
    expect(view.counts).toEqual({ punched: 1, toPunch: 2 });
  });
});

describe('selectMarkFact', () => {
  it('tells a punch from a passage, and one station from another', () => {
    expect(selectMarkFact({ runnerSlug: 'alice' })).toBe('punch:alice');
    const passage = { runnerSlug: 'alice', stationId: 'top' };
    expect(selectMarkFact({ ...passage, loopIndex: 3 })).toBe('passage:top:3:alice');
    expect(selectMarkFact({ ...passage, loopIndex: 4 })).toBe('passage:top:4:alice');
  });
});
