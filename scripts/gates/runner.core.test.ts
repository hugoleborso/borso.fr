import { describe, expect, it } from 'vitest';
import { plantRepository } from './in-memory-repository.adapter.ts';
import {
  declareUnreadable,
  defineGate,
  describeCount,
  describeRefusals,
  type Gate,
  type GateReport,
  HOLDS,
  isGateCodeTouched,
  judgeFindings,
  NOT_JUDGED,
  refuseAs,
  type Subject,
} from './runner.core.ts';

const repository = plantRepository({ tree: { 'a.txt': 'a', 'b.txt': 'b', 'c.txt': 'c' } });

const letters: Gate<Subject> = {
  judgedOn: 'tree',
  scope: /\.txt$/u,
  subjects: ({ list }) => list(/\.txt$/u).map((at) => ({ at })),
  judge: () => HOLDS,
  advice: 'Write another letter.',
};

const nothing: Gate<Subject> = { ...letters, subjects: () => [] };

function readCrash(error: unknown) {
  const crashing: Gate<Subject> = {
    ...letters,
    judge: () => {
      throw error;
    },
  };
  return defineGate(crashing).run(repository, { kind: 'all' }).refusals[0];
}

describe('judgeFindings', () => {
  it('holds when nothing is found, and is broken by every finding', () => {
    expect(judgeFindings([])).toStrictEqual({ kind: 'holds' });
    expect(judgeFindings([{ why: 'one' }, { why: 'two', line: 2 }])).toStrictEqual({
      kind: 'broken',
      findings: [{ why: 'one' }, { why: 'two', line: 2 }],
    });
  });
});

describe('refuseAs', () => {
  it('is broken by the one reason it is given', () => {
    expect(refuseAs('refused')).toStrictEqual({ kind: 'broken', findings: [{ why: 'refused' }] });
  });
});

describe('a gate that recognises nothing', () => {
  it('is refused, and says what to repair', () => {
    const report = defineGate(nothing).run(repository, { kind: 'all' });

    expect(report).toStrictEqual({
      found: 0,
      read: 0,
      notJudged: 0,
      refused: 1,
      refusals: [
        {
          at: 'the repository',
          kind: 'unreadable',
          why: 'the gate recognised nothing to judge, so it cannot answer. Repair what it lists, or give the gate a written reason in `mayBeEmpty`',
        },
      ],
      emptiness: null,
      advice: 'Write another letter.',
    });
  });

  it('is refused on a commit too, before the touched files narrow the list', () => {
    const touched = { paths: new Set(['a.txt']), hasRemoval: false };

    expect(defineGate(nothing).run(repository, { kind: 'touched', touched }).refused).toBe(1);
  });

  it('passes with its written reason, and prints it', () => {
    const report = defineGate({ ...nothing, mayBeEmpty: 'no letter is due' }).run(repository, {
      kind: 'all',
    });

    expect(report.refusals).toStrictEqual([]);
    expect(report.refused).toBe(0);
    expect(describeCount('letters', report)).toBe('[letters] 0 read, allowed: no letter is due');
  });
});

describe('a gate that cannot list what it judges', () => {
  it('is refused with the reason, and never counts below zero', () => {
    const report = defineGate({
      ...letters,
      mayBeEmpty: 'no letter is due',
      subjects: ({ read }) => [{ at: read('gone.txt') }],
    }).run(repository, { kind: 'all' });

    expect(report).toMatchObject({ found: 0, read: 0, refused: 1, emptiness: null });
    expect(report.refusals).toStrictEqual([
      {
        at: 'the repository',
        kind: 'unreadable',
        why: "the gate cannot list what it judges: no such file, open 'gone.txt'",
      },
    ]);
    expect(describeCount('letters', report)).toBe('[letters] 0 read, 0 hold');
  });
});

describe('a subject the gate does not judge', () => {
  const judgeOnly =
    (letter: string): Gate<Subject>['judge'] =>
    ({ at }) =>
      at === letter ? HOLDS : NOT_JUDGED;
  const foreign: Gate<Subject> = { ...letters, judge: () => NOT_JUDGED };

  it('is counted apart from those that hold', () => {
    const report = defineGate({ ...letters, judge: judgeOnly('a.txt') }).run(repository, {
      kind: 'all',
    });

    expect(report).toMatchObject({ read: 3, notJudged: 2, refused: 0, refusals: [] });
    expect(describeCount('letters', report)).toBe('[letters] 3 read, 1 hold, 2 not judged');
  });

  it('refuses the gate when it judges none of the whole tree', () => {
    const report = defineGate(foreign).run(repository, { kind: 'all' });

    expect(report.refused).toBe(1);
    expect(report.refusals).toStrictEqual([
      {
        at: 'the repository',
        kind: 'unreadable',
        why: 'the gate judged none of what it lists, so it cannot answer. Repair what it recognises, or give the gate a written reason in `mayJudgeNone`',
      },
    ]);
  });

  it('passes when the gate says why it may judge none, or on the files of one commit', () => {
    const touched = { paths: new Set(['b.txt']), hasRemoval: false };
    const excused = { ...foreign, mayJudgeNone: 'no letter is due' };

    expect(defineGate(excused).run(repository, { kind: 'all' })).toMatchObject({
      refused: 0,
      notJudged: 3,
    });
    expect(defineGate(foreign).run(repository, { kind: 'touched', touched }).refused).toBe(0);
  });
});

describe('a gate that judges', () => {
  it('counts what it read, and names every subject that does not hold', () => {
    const report = defineGate({
      ...letters,
      judge: ({ at }) => {
        if (at === 'a.txt') return judgeFindings([{ why: 'one', line: 3 }, { why: 'two' }]);
        return at === 'b.txt' ? declareUnreadable('cut in half') : HOLDS;
      },
    }).run(repository, { kind: 'all' });

    expect(report).toStrictEqual({
      found: 3,
      read: 3,
      notJudged: 0,
      refused: 2,
      refusals: [
        { at: 'a.txt:3', kind: 'broken', why: 'one' },
        { at: 'a.txt', kind: 'broken', why: 'two' },
        { at: 'b.txt', kind: 'unreadable', why: 'cut in half' },
      ],
      emptiness: null,
      advice: 'Write another letter.',
    });
  });

  it('takes a judge that crashes for a subject nobody read', () => {
    expect(readCrash(new Error('no such file'))).toStrictEqual({
      at: 'a.txt',
      kind: 'unreadable',
      why: 'no such file',
    });
    expect(readCrash('a bare text')?.why).toBe('a bare text');
  });
});

describe('what a gate reads', () => {
  const refusing: Gate<Subject> = { ...letters, judge: () => refuseAs('refused') };
  const touched = { paths: new Set(['b.txt']), hasRemoval: false };
  const listRead = (
    gate: Gate<Subject>,
    selection: Parameters<ReturnType<typeof defineGate>['run']>[1],
  ) =>
    defineGate(gate)
      .run(repository, selection)
      .refusals.map(({ at }) => at);

  it('is the touched subjects on a commit, when the gate reads file by file', () => {
    const perFile: Gate<Subject> = { ...refusing, isTouched: ({ at }, { paths }) => paths.has(at) };

    expect(listRead(perFile, { kind: 'touched', touched })).toStrictEqual(['b.txt']);
    expect(listRead(perFile, { kind: 'all' })).toStrictEqual(['a.txt', 'b.txt', 'c.txt']);
    expect(defineGate(perFile).run(repository, { kind: 'touched', touched })).toMatchObject({
      found: 3,
      read: 1,
    });
  });

  it('is every subject on a commit, when the gate reads the whole tree', () => {
    expect(listRead(refusing, { kind: 'touched', touched })).toHaveLength(3);
  });

  it('is the paths it is given, when the gate can read one', () => {
    const given = { kind: 'given', paths: ['/tmp/stub.txt'] } as const;
    const reader: Gate<Subject> = { ...refusing, subjectAt: (at) => ({ at }) };

    expect(listRead(reader, given)).toStrictEqual(['/tmp/stub.txt']);
    expect(listRead(reader, { kind: 'all' })).toHaveLength(3);
    expect(listRead(refusing, given)).toHaveLength(3);
    expect(defineGate(reader).canReadGivenPaths).toBe(true);
    expect(defineGate(refusing).canReadGivenPaths).toBe(false);
  });

  it('keeps the scope and the moment of the gate', () => {
    const { scope, judgedOn } = defineGate({ ...letters, judgedOn: 'change' });

    expect(scope).toBe(letters.scope);
    expect(judgedOn).toBe('change');
  });
});

describe('isGateCodeTouched', () => {
  it.each([
    [['scripts/gates/letters.gate.ts'], true],
    [['scripts/gates/runner.core.ts'], true],
    [['a.txt', 'scripts/gates/html-tags.utils.ts'], true],
    [['scripts/gates/digits.gate.ts'], false],
    [['scripts/gates/runner.core.test.ts'], false],
    [['scripts/adr.sh'], false],
    [[], false],
  ])('for a commit touching %j is %s', (paths, isExpected) => {
    expect(isGateCodeTouched('letters', paths)).toBe(isExpected);
  });
});

describe('what a gate prints', () => {
  const report: GateReport = {
    found: 5,
    read: 5,
    notJudged: 0,
    refused: 2,
    refusals: [
      { at: 'a.txt:3', kind: 'broken', why: 'one' },
      { at: 'b.txt', kind: 'unreadable', why: 'cut in half' },
    ],
    emptiness: null,
    advice: 'Write another letter.',
  };

  it('counts what it read, and out of how many when it read a part', () => {
    expect(describeCount('letters', report)).toBe('[letters] 5 read, 3 hold');
    expect(describeCount('letters', { ...report, read: 2 })).toBe('[letters] 2 of 5 read, 0 hold');
  });

  it('names each refusal, then its advice once', () => {
    expect(describeRefusals('letters', report)).toStrictEqual([
      '[letters] a.txt:3: one',
      '[letters] b.txt: UNREADABLE, cut in half',
      '[letters] Write another letter.',
    ]);
  });

  it('prints nothing for a gate that refuses nothing', () => {
    expect(describeRefusals('letters', { ...report, refusals: [] })).toStrictEqual([]);
  });
});
