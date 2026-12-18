import { describe, expect, it } from 'vitest';
import {
  buildSubjectBaseline,
  describeDetachedClaim,
  listDetachedClaims,
  type MarkerClaim,
} from './subjects.core';

const RUNNER_REPOSITORY = 'apps/last-loop-lepin/api/src/runner/runner.repository.ts';
const EDITION_REPOSITORY = 'apps/last-loop-lepin/api/src/edition/edition.repository.ts';

function claim(overrides: Partial<MarkerClaim> = {}): MarkerClaim {
  return {
    filePath: RUNNER_REPOSITORY,
    blueprintId: 'repository-query',
    subject: 'listRunnersForEdition',
    ...overrides,
  };
}

const hasEveryDeclaration = (): boolean => true;
const hasNoDeclaration = (): boolean => false;
const isDeclaredNowExceptTheOldName = (_filePath: string, subject: string): boolean =>
  subject !== 'listRunnersForEdition';

function declaredAtBase(...subjects: string[]): (filePath: string, subject: string) => boolean {
  return (_filePath, subject) => subjects.includes(subject);
}

describe('buildSubjectBaseline', () => {
  it('records the blueprint each subject claims', () => {
    expect(buildSubjectBaseline([claim()])).toStrictEqual({
      [RUNNER_REPOSITORY]: { listRunnersForEdition: 'repository-query' },
    });
  });

  it('groups several markers in one file under that file', () => {
    const baseline = buildSubjectBaseline([
      claim({ subject: 'listRunnersForEdition' }),
      claim({ subject: 'countRunnersForEdition' }),
    ]);
    expect(baseline).toStrictEqual({
      [RUNNER_REPOSITORY]: {
        countRunnersForEdition: 'repository-query',
        listRunnersForEdition: 'repository-query',
      },
    });
  });

  it('sorts files and subjects so the order does not depend on the scan', () => {
    const baseline = buildSubjectBaseline([
      claim({ filePath: RUNNER_REPOSITORY, subject: 'zeroRunners' }),
      claim({ filePath: EDITION_REPOSITORY, subject: 'listEditions' }),
      claim({ filePath: RUNNER_REPOSITORY, subject: 'allRunners' }),
    ]);
    expect(Object.keys(baseline)).toStrictEqual([EDITION_REPOSITORY, RUNNER_REPOSITORY]);
    expect(Object.keys(baseline[RUNNER_REPOSITORY] ?? {})).toStrictEqual([
      'allRunners',
      'zeroRunners',
    ]);
  });

  it('sorts files and subjects that arrive already in order', () => {
    const baseline = buildSubjectBaseline([
      claim({ filePath: EDITION_REPOSITORY, subject: 'allEditions' }),
      claim({ filePath: RUNNER_REPOSITORY, subject: 'allRunners' }),
      claim({ filePath: RUNNER_REPOSITORY, subject: 'zeroRunners' }),
    ]);
    expect(Object.keys(baseline)).toStrictEqual([EDITION_REPOSITORY, RUNNER_REPOSITORY]);
    expect(Object.keys(baseline[RUNNER_REPOSITORY] ?? {})).toStrictEqual([
      'allRunners',
      'zeroRunners',
    ]);
  });

  it('records no file for an empty claim set', () => {
    expect(buildSubjectBaseline([])).toStrictEqual({});
  });
});

describe('listDetachedClaims', () => {
  it('reports a marker that moved onto a declaration inserted under it', () => {
    const afterTheInsertion = [claim({ subject: 'deleteAllEditionRunners' })];

    expect(
      listDetachedClaims(
        [claim()],
        afterTheInsertion,
        hasEveryDeclaration,
        declaredAtBase('listRunnersForEdition'),
      ),
    ).toStrictEqual([
      {
        filePath: RUNNER_REPOSITORY,
        blueprintId: 'repository-query',
        subject: 'listRunnersForEdition',
        insertedSubject: 'deleteAllEditionRunners',
      },
    ]);
  });

  it('reports an insertion beside a marker that kept its subject', () => {
    const atBase = [claim(), claim({ subject: 'countRunnersForEdition' })];
    const afterTheInsertion = [claim(), claim({ subject: 'deleteAllEditionRunners' })];
    expect(
      listDetachedClaims(
        atBase,
        afterTheInsertion,
        hasEveryDeclaration,
        declaredAtBase('listRunnersForEdition', 'countRunnersForEdition'),
      ),
    ).toStrictEqual([
      {
        filePath: RUNNER_REPOSITORY,
        blueprintId: 'repository-query',
        subject: 'countRunnersForEdition',
        insertedSubject: 'deleteAllEditionRunners',
      },
    ]);
  });

  it('accepts a marker moved onto a declaration that already existed at the base', () => {
    const afterTheMove = [claim({ subject: 'countRunnersForEdition' })];
    expect(
      listDetachedClaims(
        [claim()],
        afterTheMove,
        hasEveryDeclaration,
        declaredAtBase('listRunnersForEdition', 'countRunnersForEdition'),
      ),
    ).toStrictEqual([]);
  });

  it('accepts a move and a new marked declaration in the same change', () => {
    const afterBoth = [
      claim({ subject: 'countRunnersForEdition' }),
      claim({ subject: 'deleteAllEditionRunners' }),
    ];
    expect(
      listDetachedClaims(
        [claim()],
        afterBoth,
        hasEveryDeclaration,
        declaredAtBase('listRunnersForEdition', 'countRunnersForEdition'),
      ),
    ).toStrictEqual([]);
  });

  it('pairs each claim lost beyond the moves with the next inserted declaration', () => {
    const atBase = [claim({ subject: 'alpha' }), claim({ subject: 'beta' })];
    const afterTheInsertions = [claim({ subject: 'gamma' }), claim({ subject: 'delta' })];
    expect(
      listDetachedClaims(
        atBase,
        afterTheInsertions,
        hasEveryDeclaration,
        declaredAtBase('alpha', 'beta'),
      ),
    ).toStrictEqual([
      {
        filePath: RUNNER_REPOSITORY,
        blueprintId: 'repository-query',
        subject: 'alpha',
        insertedSubject: 'delta',
      },
      {
        filePath: RUNNER_REPOSITORY,
        blueprintId: 'repository-query',
        subject: 'beta',
        insertedSubject: 'gamma',
      },
    ]);
  });

  it('reports nothing when every marker still names its subject', () => {
    expect(
      listDetachedClaims([claim()], [claim()], hasEveryDeclaration, hasNoDeclaration),
    ).toStrictEqual([]);
  });

  it('reports nothing when a marker is added, which claims no earlier subject', () => {
    const withOneMore = [claim(), claim({ subject: 'countRunnersForEdition' })];
    expect(
      listDetachedClaims([claim()], withOneMore, hasEveryDeclaration, hasNoDeclaration),
    ).toStrictEqual([]);
  });

  it('reports nothing when a marker is removed and none is added', () => {
    expect(listDetachedClaims([claim()], [], hasEveryDeclaration, hasNoDeclaration)).toStrictEqual(
      [],
    );
  });

  it('reports nothing when the subject was renamed rather than unclaimed', () => {
    const afterTheRename = [claim({ subject: 'listEditionRunners' })];
    expect(
      listDetachedClaims(
        [claim()],
        afterTheRename,
        isDeclaredNowExceptTheOldName,
        declaredAtBase('listRunnersForEdition'),
      ),
    ).toStrictEqual([]);
  });

  it('reports nothing when a marker switches to another blueprint on the same subject', () => {
    const afterTheSwap = [claim({ blueprintId: 'repository-row-mapper' })];
    expect(
      listDetachedClaims(
        [claim()],
        afterTheSwap,
        hasEveryDeclaration,
        declaredAtBase('listRunnersForEdition'),
      ),
    ).toStrictEqual([]);
  });

  it('pairs an inserted declaration only with a claim of its own blueprint', () => {
    const atBase = [claim(), claim({ subject: 'toRunner', blueprintId: 'repository-row-mapper' })];
    const afterTheInsertion = [
      claim(),
      claim({ subject: 'toEdition', blueprintId: 'repository-row-mapper' }),
    ];
    expect(
      listDetachedClaims(
        atBase,
        afterTheInsertion,
        hasEveryDeclaration,
        declaredAtBase('listRunnersForEdition', 'toRunner'),
      ),
    ).toStrictEqual([
      {
        filePath: RUNNER_REPOSITORY,
        blueprintId: 'repository-row-mapper',
        subject: 'toRunner',
        insertedSubject: 'toEdition',
      },
    ]);
  });

  it('asks each file about its own subjects', () => {
    const askedNow: string[] = [];
    const askedAtBase: string[] = [];
    listDetachedClaims(
      [claim({ filePath: EDITION_REPOSITORY, subject: 'findEdition' })],
      [claim({ filePath: EDITION_REPOSITORY, subject: 'other' })],
      (filePath, subject) => {
        askedNow.push(`${filePath}:${subject}`);
        return true;
      },
      (filePath, subject) => {
        askedAtBase.push(`${filePath}:${subject}`);
        return false;
      },
    );
    expect(askedNow).toStrictEqual([`${EDITION_REPOSITORY}:findEdition`]);
    expect(askedAtBase).toStrictEqual([`${EDITION_REPOSITORY}:other`]);
  });
});

describe('describeDetachedClaim', () => {
  it('names the file, the blueprint, both subjects and the fix', () => {
    const message = describeDetachedClaim({
      filePath: RUNNER_REPOSITORY,
      blueprintId: 'repository-query',
      subject: 'listRunnersForEdition',
      insertedSubject: 'deleteAllEditionRunners',
    });
    expect(message).toBe(
      `${RUNNER_REPOSITORY}: the \`@FollowsBlueprint repository-query\` marker that named ` +
        '`listRunnersForEdition` at the base revision now names `deleteAllEditionRunners`, a ' +
        'declaration inserted under it, and `listRunnersForEdition` is still declared without ' +
        'one. A marker binds to the declaration right below it. Move the marker back above ' +
        '`listRunnersForEdition`, and give `deleteAllEditionRunners` its own marker if it ' +
        'follows a blueprint.',
    );
  });
});
