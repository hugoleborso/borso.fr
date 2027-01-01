import { describe, expect, it } from 'vitest';
import { readDantotsuDocument, type DantotsuDocument } from './dantotsu-record.core';
import {
  checkMechanismStillThere,
  checkReturnedWays,
  checkWays,
  computeEradicationLevel,
  readWays,
  WAYS_REQUIRED_FROM,
} from './dantotsu-ways.core';

const THE_DAY_BEFORE = '2026-12-28';
const REPORTED = '| the reported defect | `scripts/check-a.sh` | refused |';
const OTHER = '| another tool | `scripts/check-a.sh` | refused |';
const PASSING = '| a second spelling | `scripts/check-a.sh` | passes |';
const NEW_ENTRY = `date: ${WAYS_REQUIRED_FROM}\neradication-kind: check`;
const OLDER_ENTRY = `date: ${THE_DAY_BEFORE}\neradication-level: 2`;

function buildTable(...rows: readonly string[]): string {
  return ['| Way | Run | Result |', '| --- | --- | --- |', ...rows].join('\n');
}

function buildEntry(fields: string, eradication: string, slug = 'entry'): DantotsuDocument {
  return readDantotsuDocument(
    slug,
    `---\n${fields}\n---\n# Title\n\n## Eradication\n\n${eradication}\n`,
  );
}

function describeTooFewWays(count: number): string {
  return `entry: \`## Eradication\` runs its mechanism on ${String(count)} way(s) under \`| Way | Run | Result |\`; list the reported one and each the dantotsu-reviewer returned`;
}

describe('readWays', () => {
  it('reads each row of the table, and stops where the table does', () => {
    const table = `${buildTable(REPORTED, PASSING)}\n\n| not | a | way |`;
    expect(readWays(buildEntry(NEW_ENTRY, table))).toEqual([
      { way: 'the reported defect', run: '`scripts/check-a.sh`', result: 'refused' },
      { way: 'a second spelling', run: '`scripts/check-a.sh`', result: 'passes' },
    ]);
  });

  it('reads a table that ends the file', () => {
    const document = readDantotsuDocument(
      'entry',
      `---\n${NEW_ENTRY}\n---\n## Eradication\n\n${buildTable(REPORTED, OTHER)}`,
    );
    expect(readWays(document)).toHaveLength(2);
  });

  it('keeps an escaped pipe inside its cell, and a fourth cell in the result', () => {
    const table = buildTable('| a \\| b | `run` | refused |', '| c | `run` | refused | later |');
    expect(readWays(buildEntry(NEW_ENTRY, table))).toEqual([
      { way: 'a \\| b', run: '`run`', result: 'refused' },
      { way: 'c', run: '`run`', result: 'refused | later' },
    ]);
  });

  it('reads no way from another section, another table or a cut row', () => {
    const elsewhere = readDantotsuDocument('entry', `## Options\n\n${buildTable(REPORTED)}\n`);
    expect(readWays(elsewhere)).toEqual([]);
    expect(readWays(buildEntry(NEW_ENTRY, '| a | b |\n| --- | --- |\n| c | d |'))).toEqual([]);
    expect(readWays(buildEntry(NEW_ENTRY, buildTable('|')))).toEqual([
      { way: '', run: '', result: '' },
    ]);
  });
});

describe('a row whose last pipe is missing', () => {
  it('keeps its place in the table, with no result, so the entry is open', () => {
    const entry = buildEntry(NEW_ENTRY, buildTable(REPORTED, '| b | `run` | refused', OTHER));
    expect(readWays(entry)).toHaveLength(3);
    expect(computeEradicationLevel(entry)).toBe('open');
  });
});

describe('computeEradicationLevel', () => {
  it.each([
    ['structure', '1'],
    ['check', '2'],
    ['patch', '3'],
    ['detection', '4'],
    ['knowledge', '5'],
    ["'check'", '2'],
  ])('reads %s as level %s once every way is refused', (kind, level) => {
    const fields = `date: ${WAYS_REQUIRED_FROM}\neradication-kind: ${kind}`;
    expect(computeEradicationLevel(buildEntry(fields, buildTable(REPORTED, OTHER)))).toBe(level);
  });

  it('Five ways listed, three refused, and level 2 claimed', () => {
    const table = buildTable(REPORTED, OTHER, REPORTED, PASSING, PASSING);
    const typed = buildEntry(`${NEW_ENTRY}\neradication-level: 2`, table);
    expect(computeEradicationLevel(typed)).toBe('open');
    expect(computeEradicationLevel(buildEntry(NEW_ENTRY, table))).toBe('open');
    expect(computeEradicationLevel(buildEntry(OLDER_ENTRY, table))).toBe('open');
  });

  it('is open for a new entry with no way run, or no known kind', () => {
    expect(computeEradicationLevel(buildEntry(NEW_ENTRY, 'A rule.'))).toBe('open');
    const table = buildTable(REPORTED, OTHER);
    expect(computeEradicationLevel(buildEntry(`date: ${WAYS_REQUIRED_FROM}`, table))).toBe('open');
  });

  it('keeps the level an older entry typed, and none where it typed none', () => {
    expect(computeEradicationLevel(buildEntry(OLDER_ENTRY, 'A rule.'))).toBe('2');
    expect(computeEradicationLevel(buildEntry('severity: low', 'A rule.'))).toBe('');
  });
});

describe('checkWays', () => {
  it('asks no way of an entry written before the rule', () => {
    expect(checkWays(buildEntry(OLDER_ENTRY, 'A rule.'))).toEqual([]);
  });

  it('accepts a new entry whose rows were each run', () => {
    expect(checkWays(buildEntry(NEW_ENTRY, buildTable(REPORTED, PASSING)))).toEqual([]);
  });

  it('refuses a new entry that ran the reported defect alone, or nothing', () => {
    expect(checkWays(buildEntry(NEW_ENTRY, buildTable(REPORTED)))).toEqual([describeTooFewWays(1)]);
    expect(checkWays(buildEntry(NEW_ENTRY, 'A rule.'))).toEqual([describeTooFewWays(0)]);
  });

  it('refuses a row with no way, no command or no result, in an entry of any date', () => {
    const table = buildTable(
      '| | `run` | refused |',
      '| a | not run | passes |',
      '| b | `<command>` | passes |',
      '| c | `run` | mostly |',
    );
    const problems = [
      'entry: a row of the table names no way',
      'entry: the way "a" names no `command or test` that ran it',
      'entry: the way "b" names no `command or test` that ran it',
      'entry: the way "c" ends on "mostly", which is not refused or passes',
    ];
    expect(checkWays(buildEntry(NEW_ENTRY, table))).toEqual(problems);
    expect(checkWays(buildEntry(OLDER_ENTRY, table))).toEqual(problems);
  });
});

describe('an entry whose eradication is a removal', () => {
  const REMOVAL = `date: ${WAYS_REQUIRED_FROM}\neradication-kind: removed`;
  const SHOWN = '**Gone:** the `tables.json` list.\n**Search:** `git grep tables.json`, no line.';

  it('takes what is gone and its search in place of a table', () => {
    const entry = buildEntry(REMOVAL, SHOWN);
    expect(checkWays(entry)).toEqual([]);
    expect(computeEradicationLevel(entry)).toBe('0');
  });

  it.each([
    'The list is gone.',
    '**Gone:** the `tables.json` list.',
    '**Search:** `git grep tables.json`, no line.',
    '**Gone:** <what let the defect in>\n**Search:** `git grep x`',
    '**Gone:** the list.\n**Search:** `<command>`',
    buildTable(REPORTED, OTHER),
  ])('refuses one that shows no removal: %s', (eradication) => {
    const entry = buildEntry(REMOVAL, eradication);
    expect(checkWays(entry)).toEqual([
      'entry: `## Eradication` says neither what is gone nor how to see that no copy is left; write a line opening on **Gone:**, then one on **Search:** and its `command`',
    ]);
    expect(computeEradicationLevel(entry)).toBe('open');
  });

  it('is open again once a returned way passes', () => {
    const returned = buildEntry(REMOVAL, `${SHOWN}\n\n${buildTable(PASSING)}`);
    expect(checkWays(returned)).toEqual([]);
    expect(computeEradicationLevel(returned)).toBe('open');
  });
});

describe('checkMechanismStillThere', () => {
  const files = new Map([
    ['scripts/check-a.sh', 'exit 1'],
    ['scripts/empty.sh', ' \n'],
    ['scripts/a.test.ts', "it('refuses \\'a\\' | `b`', run)"],
    ['apps/a/site/a.test.tsx', "it('taps twice', run)"],
  ]);
  const judge = (fields: string, ...rows: readonly string[]): readonly string[] =>
    checkMechanismStillThere(
      buildEntry(fields, buildTable(...rows)),
      (path) => files.get(path) ?? null,
    );

  it('accepts a refused way whose files are there', () => {
    expect(
      judge(NEW_ENTRY, REPORTED, '| b | `bash scripts/check-a.sh x`, by hand | refused |'),
    ).toEqual([]);
    expect(judge(NEW_ENTRY, '| c | `git grep -l x -- *.test.ts` | refused |')).toEqual([]);
  });

  it('refuses a mechanism deleted, emptied or named by half its path, in an entry of any date', () => {
    const rows = [
      '| a | `scripts/gone.pl` | refused |',
      '| b | `scripts/check-a.sh`, then `sh scripts/empty.sh` | refused |',
      '| c | `check-a.sh` | refused |',
    ];
    const problems = [
      'entry: "a" is refused by scripts/gone.pl, which is missing or empty; run the way again',
      'entry: "b" is refused by scripts/empty.sh, which is missing or empty; run the way again',
      'entry: "c" is refused by check-a.sh, which is missing or empty; run the way again',
    ];
    expect(judge(NEW_ENTRY, ...rows)).toEqual(problems);
    expect(judge(OLDER_ENTRY, ...rows)).toEqual(problems);
  });

  it('wants the way in the title of the test it names, whatever its quoting', () => {
    expect(
      judge(
        NEW_ENTRY,
        "| 'a' \\| `b` | `scripts/a.test.ts` | refused |",
        '| taps twice | `apps/a/site/a.test.tsx` | refused |',
      ),
    ).toEqual([]);
    expect(
      judge(
        NEW_ENTRY,
        '| another | `scripts/a.test.ts` | refused |',
        '| another | `apps/a/site/a.test.tsx` | refused |',
      ),
    ).toEqual([
      'entry: "another" is refused by scripts/a.test.ts, and no test there carries that way in its title',
      'entry: "another" is refused by apps/a/site/a.test.tsx, and no test there carries that way in its title',
    ]);
  });

  it('asks nothing of a way that passes', () => {
    expect(judge(NEW_ENTRY, '| a | `scripts/gone.sh` | passes |')).toEqual([]);
  });
});

describe('checkReturnedWays', () => {
  const later = buildEntry(NEW_ENTRY, buildTable(REPORTED, OTHER), 'later');
  const refusal =
    'later: earlier let this way through and does not say so; add to its `## Eradication`, under `| Way | Run | Result |`, the row | <the way>, in [<title>](./later.md) | `<command>` | passes |';

  function buildEarlier(...rows: readonly string[]): DantotsuDocument {
    return buildEntry(OLDER_ENTRY, buildTable(...rows), 'earlier');
  }

  it('accepts an earlier entry whose table lets the returned way pass, which opens it', () => {
    const earlier = buildEarlier('| Bash, in [Later](./later.md) | `run` | passes |', OTHER);
    expect(checkReturnedWays(later, [earlier])).toEqual([]);
    expect(computeEradicationLevel(earlier)).toBe('open');
  });

  it('refuses an earlier entry with no such row, or one that calls it refused', () => {
    expect(checkReturnedWays(later, [buildEntry(OLDER_ENTRY, 'A rule.', 'earlier')])).toEqual([
      refusal,
    ]);
    expect(checkReturnedWays(later, [buildEarlier(PASSING)])).toEqual([refusal]);
    const denied = buildEarlier('| Bash, in [Later](./later.md) | `run` | refused |', PASSING);
    expect(checkReturnedWays(later, [denied])).toEqual([refusal]);
  });

  it('asks nothing for an entry written before the rule', () => {
    const before = buildEntry(OLDER_ENTRY, 'A rule.', 'later');
    expect(checkReturnedWays(before, [buildEarlier(PASSING)])).toEqual([]);
  });
});
