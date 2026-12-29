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

function describeRetiredPart(part: string): string {
  return `entry: ${part} left the template; the kind is in \`eradication-kind:\`, each way held or let through is a row, and the level is computed from them`;
}

function describeGoneFile(path: string): string {
  return `entry: "a" passes by ${path}, which is missing or empty; run the way again`;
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

  it('is open when one way passes, whatever the kind or the level typed by hand', () => {
    const table = buildTable(REPORTED, PASSING);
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

  it('refuses a level typed by hand and each paragraph the table replaces', () => {
    const labels = [
      '**Type:** DevX check (level 2)',
      '**Proof it can fail:** it printed one line',
      '**Similar instances:** none',
      '**Proposed (level 1):** delete the list',
      '**What stays possible:** a typo',
      '**What it lets through:** three spellings',
    ];
    const eradication = [buildTable(REPORTED, OTHER), ...labels].join('\n\n');
    expect(checkWays(buildEntry(`${NEW_ENTRY}\neradication-level: 1`, eradication))).toEqual([
      describeRetiredPart('`eradication-level:`'),
      describeRetiredPart('**Type**'),
      describeRetiredPart('**Proof it can fail**'),
      describeRetiredPart('**Similar instances**'),
      describeRetiredPart('**Proposed**'),
      describeRetiredPart('**What stays possible**'),
      describeRetiredPart('**What it lets through**'),
    ]);
  });

  it('leaves a sentence that only quotes a label, and an older entry, alone', () => {
    const quoting = `${buildTable(REPORTED, OTHER)}\n\nIts **Type:** line, and **Reference:** too.`;
    expect(checkWays(buildEntry(NEW_ENTRY, quoting))).toEqual([]);
    expect(checkWays(buildEntry(OLDER_ENTRY, '**Type:** DevX check (level 2)'))).toEqual([]);
    expect(checkWays(buildEntry('severity: low', '**Type:** DevX check'))).toEqual([]);
  });
});

describe('checkMechanismStillThere', () => {
  const PATHS = `${NEW_ENTRY}\neradication-paths: [scripts/check-a.sh]`;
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
      judge(PATHS, REPORTED, '| b | `bash scripts/check-a.sh x`, by hand | refused |'),
    ).toEqual([]);
    expect(judge(PATHS, '| c | `git grep -l x -- *.test.ts` | refused |')).toEqual([]);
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
    expect(judge(PATHS, ...rows)).toEqual(problems);
    expect(judge(OLDER_ENTRY, ...rows)).toEqual(problems);
  });

  it('wants the way in the title of the test it names, whatever its quoting', () => {
    expect(
      judge(
        PATHS,
        "| 'a' \\| `b` | `scripts/a.test.ts` | refused |",
        '| taps twice | `apps/a/site/a.test.tsx` | refused |',
      ),
    ).toEqual([]);
    expect(
      judge(
        PATHS,
        '| another | `scripts/a.test.ts` | refused |',
        '| another | `apps/a/site/a.test.tsx` | refused |',
      ),
    ).toEqual([
      'entry: "another" is refused by scripts/a.test.ts, and no test that runs there carries that way in its title',
      'entry: "another" is refused by apps/a/site/a.test.tsx, and no test that runs there carries that way in its title',
    ]);
  });

  it('refuses an eradication path deleted or emptied under a refused way, from the day of the rule', () => {
    const fields = 'eradication-paths: [scripts/check-a.sh, scripts/gone.sh, scripts/empty.sh]';
    expect(judge(`${NEW_ENTRY}\n${fields}`, REPORTED)).toEqual([
      'entry: eradication path scripts/gone.sh is missing or empty; run each way again',
      'entry: eradication path scripts/empty.sh is missing or empty; run each way again',
    ]);
    expect(judge(`${OLDER_ENTRY}\n${fields}`, REPORTED)).toEqual([]);
    expect(judge(NEW_ENTRY, REPORTED)).toEqual([]);
  });

  it('A way written only in a comment of the test file', () => {
    files.set('scripts/b.test.ts', "// the red square\n/* the red square */\nit('other', run);");
    expect(judge(PATHS, '| the red square | `scripts/b.test.ts` | refused |')).toHaveLength(1);
  });

  it.each([
    "it.skip('the red square', run)",
    "it.todo('the red square')",
    "describe.skip('shapes', () => { it('the red square', run); })",
    "it.skip.each([['the red square']])('%s', run)",
    'it(`other`, run); // the red square',
    "it.concurrent.skip('the red square', run)",
    "it.skip.each([[1]])('the red square', run)",
    "describe.skip('a', () => { it.skip('b', run); it('the red square', run); })",
  ])('A way whose test is skipped, or that only a comment holds: %s', (skipped) => {
    files.set('scripts/c.test.ts', skipped);
    expect(judge(PATHS, '| the red square | `scripts/c.test.ts` | refused |')).toHaveLength(1);
  });

  it.each([
    "it.skip('other', run); it('the red square', run)",
    "it.each([['the red square']])('%s', run)",
    "const DEFECTS = { 'the red square': 1 }; it.each(Object.keys(DEFECTS))('%s', run)",
    "it(`the red ${'square'}`, run); it(`the red square`, run)",
    `it.each(["it.skip('a')"])('the red square: %s', run)`,
    "it.skipIf(isSlow)('the red square', run)",
    "it['only']('the red square', run)",
    "'the red square'; it('other', run)",
    "page.skip('intro'); it('the red square', run)",
  ])('reads the title in %s', (test) => {
    files.set('scripts/d.test.ts', test);
    expect(judge(PATHS, '| the red square | `scripts/d.test.ts` | refused |')).toEqual([]);
  });

  it('asks no eradication path of an entry whose every way passes', () => {
    const fields = `${NEW_ENTRY}\neradication-paths: [scripts/gone.sh]`;
    expect(judge(fields, '| a | `scripts/check-a.sh` | passes |')).toEqual([]);
  });

  it('A way that passes beside a script that was deleted', () => {
    expect(judge(PATHS, '| a | `scripts/gone.sh` | passes |')).toEqual([
      describeGoneFile('scripts/gone.sh'),
    ]);
    expect(judge(OLDER_ENTRY, '| a | `scripts/empty.sh` | passes |')).toEqual([
      describeGoneFile('scripts/empty.sh'),
    ]);
    expect(judge(PATHS, '| a | `scripts/check-a.sh` | passes |')).toEqual([]);
    expect(judge(PATHS, '| a | `scripts/a.test.ts` | passes |')).toEqual([]);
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

describe('an entry that claims level 2 over a list of ways', () => {
  it('Five ways listed, three refused, and level 2 claimed', () => {
    const table = buildTable(REPORTED, OTHER, REPORTED, PASSING, PASSING);
    const entry = buildEntry(`${NEW_ENTRY}\neradication-level: 2`, table);
    expect(computeEradicationLevel(entry)).toBe('open');
    expect(checkWays(entry)).toEqual([describeRetiredPart('`eradication-level:`')]);
  });
});

describe('five mechanisms that claimed level 2 and let the defect return', () => {
  const LOGO = 'd="M12 2 L30 40 L50 60 L70 80 Z"';

  it.each([
    [
      '`CREATE TABLE IF NOT EXISTS`, in a-table-the-harness-never-dropped',
      /CREATE TABLE\s*"[a-z_]*"/u,
      'CREATE TABLE "x" (',
      'CREATE TABLE IF NOT EXISTS "x" (',
    ],
    [
      '`gap-1.125`, in a-tailwind-variant-that-compiled-to-nothing',
      /\[[A-Za-z][^\] ]*&[^\] ]*\]:/u,
      '[body.jumping_&]:hidden',
      'gap-1.125',
    ],
    [
      'A change made through Bash, in the-hook-that-watched-only-the-agents',
      /^(Write|Edit|MultiEdit|NotebookEdit)$/u,
      'Edit',
      'Bash',
    ],
    [
      '`spawn_task`, in a-sweep-handed-off-after-a-merge-no-hook-saw',
      /^mcp__claude-code-remote__create_session$/u,
      'mcp__claude-code-remote__create_session',
      'mcp__ccd_session__spawn_task',
    ],
    [
      'Shapes with no path, in the-logos-drawn-from-memory',
      /\bd(=\{?|: ?)["'`][Mm][^"'`\n]{24,}/u,
      LOGO,
      '<circle r="4"/><rect width="9"/>',
    ],
  ])('opens on: %s', (_, mechanism, reported, returned) => {
    const answer = (sample: string): string => (mechanism.test(sample) ? 'refused' : 'passes');
    const row = (sample: string): string => `| ${sample} | \`test\` | ${answer(sample)} |`;
    const judge = (...samples: readonly string[]): string =>
      computeEradicationLevel(buildEntry(NEW_ENTRY, buildTable(...samples.map(row))));
    expect(judge(reported)).toBe('2');
    expect(judge(reported, returned)).toBe('open');
  });
});
