import { describe, expect, it } from 'vitest';
import {
  describeUnmarkedNewFile,
  listUnmarkedNewFiles,
  type MarkerCensus,
} from './new-file-markers.core';

const BLUEPRINT_FILE = 'apps/pragma/api/src/punch/punch.service.ts';
const FOLLOWER_FILE = 'apps/pragma/api/src/songs/songs.service.ts';
const NEW_FILE = 'apps/pragma/api/src/takes/takes.service.ts';

function makeCensus(overrides: Partial<MarkerCensus>): MarkerCensus {
  return {
    scannedPaths: [BLUEPRINT_FILE, FOLLOWER_FILE, NEW_FILE],
    markedPaths: new Set([BLUEPRINT_FILE, FOLLOWER_FILE]),
    blueprints: [{ id: 'service-orchestration', filePath: BLUEPRINT_FILE }],
    followerCounts: new Map([['service-orchestration', 1]]),
    ...overrides,
  };
}

const REFUSED = {
  filePath: NEW_FILE,
  layer: 'service',
  mostFollowedBlueprintId: 'service-orchestration',
  blueprintCount: 1,
};

describe('listUnmarkedNewFiles', () => {
  it('refuses a new file with no marker in a layer that has a blueprint most files follow', () => {
    expect(listUnmarkedNewFiles([NEW_FILE], makeCensus({}))).toEqual([REFUSED]);
  });

  it('passes a new file that carries a marker', () => {
    const census = makeCensus({ markedPaths: new Set([BLUEPRINT_FILE, FOLLOWER_FILE, NEW_FILE]) });

    expect(listUnmarkedNewFiles([NEW_FILE], census)).toEqual([]);
  });

  it('passes an unmarked file the commit does not add', () => {
    const census = makeCensus({ markedPaths: new Set([BLUEPRINT_FILE]) });

    expect(listUnmarkedNewFiles([], census)).toEqual([]);
  });

  it('passes a new file in a layer where no blueprint is declared', () => {
    const controller = 'apps/pragma/api/src/takes/takes.controller.ts';
    const marked = 'apps/pragma/api/src/songs/songs.controller.ts';
    const census = makeCensus({
      scannedPaths: [BLUEPRINT_FILE, marked, controller],
      markedPaths: new Set([BLUEPRINT_FILE, marked]),
    });

    expect(listUnmarkedNewFiles([controller], census)).toEqual([]);
  });

  it('passes a new file in a layer whose files are not mostly marked', () => {
    const unmarked = 'apps/pragma/api/src/bars/bars.service.ts';
    const census = makeCensus({
      scannedPaths: [BLUEPRINT_FILE, unmarked, NEW_FILE],
      markedPaths: new Set([BLUEPRINT_FILE]),
    });

    expect(listUnmarkedNewFiles([NEW_FILE], census)).toEqual([]);
  });

  it('leaves the added files out of the count, so a batch cannot vote its own layer out', () => {
    const alsoNew = 'apps/pragma/api/src/bars/bars.service.ts';
    const thirdNew = 'apps/pragma/api/src/gear/gear.service.ts';
    const census = makeCensus({
      scannedPaths: [BLUEPRINT_FILE, FOLLOWER_FILE, NEW_FILE, alsoNew, thirdNew],
    });

    const refused = listUnmarkedNewFiles([thirdNew, NEW_FILE, alsoNew], census);

    expect(refused.map((file) => file.filePath)).toEqual([alsoNew, thirdNew, NEW_FILE]);
  });

  it('counts only the files of the same layer', () => {
    const unmarkedCores = ['a', 'b', 'c'].map((name) => `apps/pragma/domain/${name}.core.ts`);
    const census = makeCensus({
      scannedPaths: [BLUEPRINT_FILE, FOLLOWER_FILE, NEW_FILE, ...unmarkedCores],
    });

    expect(listUnmarkedNewFiles([NEW_FILE], census)).toEqual([REFUSED]);
  });

  it.each([
    ['a test file', 'apps/pragma/api/src/takes/takes.service.test.ts'],
    ['a file outside apps', 'infra/cdk/src/takes.service.ts'],
    ['a file whose path names no layer', 'apps/pragma/api/src/takes/takes.ts'],
    ['a type declaration', 'apps/pragma/api/src/takes/takes.d.ts'],
  ])('passes %s', (_kind, filePath) => {
    const census = makeCensus({ scannedPaths: [BLUEPRINT_FILE, FOLLOWER_FILE, filePath] });

    expect(listUnmarkedNewFiles([filePath], census)).toEqual([]);
  });

  it('passes an added file the scan does not read, such as a migration', () => {
    const census = makeCensus({ scannedPaths: [BLUEPRINT_FILE, FOLLOWER_FILE] });

    expect(listUnmarkedNewFiles([NEW_FILE], census)).toEqual([]);
  });

  it('does not let unmarked files outside apps, tests or unlayered files vote', () => {
    const census = makeCensus({
      scannedPaths: [
        BLUEPRINT_FILE,
        NEW_FILE,
        'infra/cdk/src/a.service.ts',
        'apps/pragma/api/src/a.service.test.ts',
      ],
      markedPaths: new Set([BLUEPRINT_FILE]),
    });

    expect(listUnmarkedNewFiles([NEW_FILE], census)).toEqual([REFUSED]);
  });

  it('does not take a blueprint declared in a test file for the blueprint of the layer', () => {
    const census = makeCensus({
      blueprints: [{ id: 'test-service', filePath: 'apps/pragma/api/src/a.service.test.ts' }],
    });

    expect(listUnmarkedNewFiles([NEW_FILE], census)).toEqual([]);
  });

  it('names the most followed blueprint of the layer and counts them all', () => {
    const census = makeCensus({
      blueprints: [
        { id: 'service-quiet', filePath: BLUEPRINT_FILE },
        { id: 'service-busy', filePath: FOLLOWER_FILE },
        { id: 'service-unfollowed', filePath: FOLLOWER_FILE },
        { id: 'service-a-first-by-name', filePath: FOLLOWER_FILE },
        { id: 'core-busiest', filePath: 'apps/pragma/domain/a.core.ts' },
      ],
      followerCounts: new Map([
        ['service-quiet', 2],
        ['service-busy', 5],
        ['core-busiest', 50],
      ]),
    });

    expect(listUnmarkedNewFiles([NEW_FILE], census)).toEqual([
      { ...REFUSED, mostFollowedBlueprintId: 'service-busy', blueprintCount: 4 },
    ]);
  });

  it.each([[['service-b', 'service-a']], [['service-a', 'service-b']]])(
    'breaks a tie on followers by identifier, whatever the order %j',
    (ids) => {
      const census = makeCensus({
        blueprints: ids.map((id) => ({ id, filePath: BLUEPRINT_FILE })),
        followerCounts: new Map(),
      });

      expect(listUnmarkedNewFiles([NEW_FILE], census)).toEqual([
        { ...REFUSED, mostFollowedBlueprintId: 'service-a', blueprintCount: 2 },
      ]);
    },
  );
});

describe('describeUnmarkedNewFile', () => {
  it('names the file, the blueprint to copy and the command that prints it', () => {
    expect(describeUnmarkedNewFile(REFUSED)).toBe(
      `${NEW_FILE}: a new \`service\` file carries no \`// @FollowsBlueprint <id>\`. ` +
        'Run `scripts/blueprint.sh show service-orchestration`, copy its shape, and put ' +
        '`// @FollowsBlueprint service-orchestration` on the line above the declaration that follows it. ' +
        'If none fits, the file is a new pattern, so declare it with a `@Blueprint` block, as `scripts/blueprint.sh show <id>` prints one.',
    );
  });

  it('points at the layer listing when the layer has several blueprints', () => {
    expect(describeUnmarkedNewFile({ ...REFUSED, blueprintCount: 2 })).toContain(
      'follows it. `scripts/blueprint.sh show service` lists the 2 blueprints of the layer. If none',
    );
  });
});
