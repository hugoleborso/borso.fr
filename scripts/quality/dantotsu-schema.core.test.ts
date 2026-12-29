import { describe, expect, it } from 'vitest';
import { readDantotsuDocument, type DantotsuDocument } from './dantotsu-record.core';
import {
  readSectionHeadings,
  resolveCommit,
  selectSchemaProblems,
  type SchemaFacts,
} from './dantotsu-schema.core';
import { readEngagedWeakPoints } from './weak-points.core';

const MAIN_COMMIT = 'abc1234def5678';
const OTHER_COMMIT = 'abd9999000aaaa';
const FACTS: SchemaFacts = {
  mainCommits: [MAIN_COMMIT, OTHER_COMMIT],
  trackedPaths: new Set(['scripts/check-a.sh', 'docs/knowledge/a.md', 'CLAUDE.md']),
  engagedWeakPoints: readEngagedWeakPoints(
    '| `gate-measures-nothing` | A | factory | 2026-10-10 | B |\n| `other` | C | factory | 2026-10-10 | D |\n',
  ),
  verifiedSlugs: null,
  slugsAddedToMain: new Set(),
  templateSections: ['## User impact', '## Eradication'],
  readFile: () => 'a rule',
};
const VALID_FIELDS: Readonly<Record<string, string>> = {
  date: '2026-08-01',
  'introduced-at': 'implementation',
  'detected-at': 'ci',
  severity: 'medium',
  'related-pr': "'#40'",
  'fix-commits': '[abc1234]',
  'eradication-level': '2',
  'eradication-paths': '[scripts/check-a.sh]',
  tags: '[gates, ci]',
  zone: 'CLAUDE.md',
};

function buildEntry(
  slug: string,
  overrides: Readonly<Record<string, string | null>> = {},
  body = '# Title\n',
): DantotsuDocument {
  const fields = { ...VALID_FIELDS, ...overrides };
  const lines = Object.entries(fields)
    .filter((entry): entry is [string, string] => entry[1] !== null)
    .map(([name, value]) => `${name}: ${value}`);
  return readDantotsuDocument(slug, `---\n${lines.join('\n')}\n---\n${body}`);
}

function check(
  entries: readonly DantotsuDocument[],
  facts: SchemaFacts = FACTS,
): readonly string[] {
  return selectSchemaProblems(entries, facts);
}

describe('resolveCommit', () => {
  it('resolves a prefix that names exactly one commit on main', () => {
    expect(resolveCommit('abc', FACTS.mainCommits)).toBe(MAIN_COMMIT);
  });

  it('refuses an ambiguous prefix and an unknown one', () => {
    expect(resolveCommit('ab', FACTS.mainCommits)).toBeNull();
    expect(resolveCommit('fff', FACTS.mainCommits)).toBeNull();
  });
});

describe('selectSchemaProblems', () => {
  it('accepts a complete entry', () => {
    expect(check([buildEntry('valid')])).toEqual([]);
  });

  it('refuses a title that states no gap to a standard, from the day the rule began', () => {
    const story = '# The board that shrank at every offer\n';
    const gap = '# Archipel: the board is 700 px high under an offer instead of 824 px\n';
    const sections = '\n## User impact\n\n## Eradication\n';
    expect(check([buildEntry('story', { date: '2026-12-28' }, story + sections)])).toEqual([
      'story: the title `The board that shrank at every offer` states no gap to a standard; write "<app or tool>: <what was measured> instead of <the standard>"',
    ]);
    expect(check([buildEntry('gap', { date: '2026-12-28' }, gap + sections)])).toEqual([]);
    expect(check([buildEntry('older', { date: '2026-12-27' }, story + sections)])).toEqual([]);
    expect(check([buildEntry('undated', { date: null }, story)])).toEqual([
      'undated: `date:` is missing',
    ]);
  });

  it('refuses an entry with no front matter', () => {
    expect(check([readDantotsuDocument('bare', '# Title\n')])).toEqual([
      'bare: has no front matter',
    ]);
  });

  it('names every missing required field', () => {
    expect(check([buildEntry('partial', { zone: null, severity: '' })])).toEqual([
      'partial: `severity:` has no value on its line. This reader takes one line per field, so a [list] goes inline',
      'partial: `zone:` is missing',
    ]);
  });

  it('reports a missing date, pull request or fix commit as missing and nothing else', () => {
    const entry = buildEntry('bare-fields', {
      date: null,
      'related-pr': null,
      'fix-commits': null,
    });
    expect(check([entry])).toEqual([
      'bare-fields: `date:` is missing',
      'bare-fields: `related-pr:` is missing',
      'bare-fields: `fix-commits:` is missing',
    ]);
  });

  it('accepts a none whose reason reads like a placeholder', () => {
    expect(
      check([buildEntry('reason', { 'related-pr': 'none (pending the first merge)' })]),
    ).toEqual([]);
  });

  it('refuses a value outside each fixed list', () => {
    const problems = check([
      buildEntry('values', {
        'introduced-at': 'mutation-sweep',
        'detected-at': 'measurement',
        severity: 'huge',
        'eradication-level': '6',
      }),
    ]);
    expect(problems).toEqual([
      'values: `introduced-at: mutation-sweep` is not one of conception | implementation | self-validation | code-review',
      'values: `detected-at: measurement` is not one of typing | linter | local | ci | review | qa | staging | production | operator-deploy',
      'values: `severity: huge` is not one of low | medium | high',
      'values: `eradication-level: 6` is not one of 1 | 2 | 3 | 4 | 5',
    ]);
  });

  it('accepts a quoted value from a fixed list', () => {
    expect(check([buildEntry('quoted', { severity: "'low'" })])).toEqual([]);
  });

  it('refuses a date that is not YYYY-MM-DD', () => {
    expect(check([buildEntry('dated', { date: '10/08/2026' })])).toEqual([
      'dated: `date: 10/08/2026` is not a YYYY-MM-DD date',
    ]);
  });

  it('accepts a pull-request list and a none with a reason, and refuses anything else', () => {
    expect(
      check([
        buildEntry('pulls', { 'related-pr': "'#65, #66'" }),
        buildEntry('no-pull', { 'related-pr': 'none (never shipped)' }),
      ]),
    ).toEqual([]);
    expect(
      check([buildEntry('bad-pull', { 'related-pr': 'https://github.com/o/r/pull/40' })]),
    ).toEqual([
      "bad-pull: `related-pr: https://github.com/o/r/pull/40` is neither '#<number>' nor none (<reason>)",
    ]);
    expect(check([buildEntry('suffixed-pull', { 'related-pr': '#40 later' })])).toHaveLength(1);
  });

  it('refuses a placeholder in the front matter and in the text', () => {
    expect(
      check([buildEntry('placeholder', { 'related-pr': '<to-be-filled-by-kaizen-pr>' })]),
    ).toContain('placeholder: `related-pr: <to-be-filled-by-kaizen-pr>` is a placeholder');
    expect(check([buildEntry('tbd', { 'time-to-detect': 'TBD' })])).toEqual([
      'tbd: `time-to-detect: TBD` is a placeholder',
    ]);
    expect(check([buildEntry('pending', { 'time-to-detect': 'pending review' })])).toHaveLength(1);
    expect(
      check([
        buildEntry('pending-path', {
          'eradication-paths':
            '[infra/cdk/src/internal/migration-runner/pending-migrations.utils.ts]',
        }),
      ]).filter((problem) => problem.includes('placeholder')),
    ).toEqual([]);
    expect(check([buildEntry('body', {}, '# Title\n\ncommit `<kaizen-commit>`\n')])).toEqual([
      'body: the text still carries the placeholder <kaizen-commit>',
    ]);
  });

  it('accepts a none with a reason in fix-commits, and self', () => {
    expect(
      check([buildEntry('none', { 'fix-commits': 'none (the hook was never committed)' })]),
    ).toEqual([]);
    expect(check([buildEntry('self', { 'fix-commits': '[self]' })])).toEqual([]);
  });

  it('refuses an empty fix-commits list and a value that is no list', () => {
    const message = 'lists no commit; write none (<reason>)';
    expect(check([buildEntry('empty', { 'fix-commits': '[]' })])[0]).toContain(message);
    expect(check([buildEntry('scalar', { 'fix-commits': 'abc1234' })])[0]).toContain(message);
  });

  it('refuses a commit that is not a hash, or does not resolve on main', () => {
    expect(check([buildEntry('words', { 'fix-commits': '[pending]' })])).toContain(
      'words: `pending` in fix-commits is not a commit hash',
    );
    expect(check([buildEntry('gone', { 'fix-commits': '[fff0000]' })])).toEqual([
      'gone: commit fff0000 does not resolve to one commit on main',
    ]);
  });

  it('verifies commits only for the slugs it was told to verify', () => {
    const facts = { ...FACTS, verifiedSlugs: new Set(['other']) };
    expect(check([buildEntry('gone', { 'fix-commits': '[fff0000]' })], facts)).toEqual([]);
    expect(
      check([buildEntry('gone', { 'fix-commits': '[fff0000]' })], {
        ...facts,
        verifiedSlugs: new Set(['gone']),
      }),
    ).toHaveLength(1);
  });

  it('refuses an eradication path that was never in the repository', () => {
    expect(
      check([
        buildEntry('missing', { 'eradication-paths': '[scripts/check-a.sh, scripts/gone.sh]' }),
      ]),
    ).toEqual(['missing: eradication path scripts/gone.sh was never in the repository']);
  });

  it('refuses a zone that was never a file, as the .claude/hooks zone of PR #430 was', () => {
    expect(check([buildEntry('lost', { zone: '.claude/hooks' })])).toEqual([
      'lost: zone .claude/hooks names no path',
    ]);
  });

  it('checks the zone only for the slugs it was told to verify', () => {
    const entry = buildEntry('drafted', { zone: 'scripts/gone.sh' });
    expect(check([entry], { ...FACTS, verifiedSlugs: new Set(['other']) })).toEqual([]);
  });

  it('refuses a weak point docs/quality/weak-points.md does not list, and accepts a listed one', () => {
    expect(
      check([
        buildEntry('listed', { 'weak-point': 'gate-measures-nothing' }),
        buildEntry('unlisted', { 'weak-point': 'nothing' }),
      ]),
    ).toEqual(['unlisted: weak-point nothing is not in weak-points.md']);
  });

  it('checks eradication paths only for the slugs it was told to verify', () => {
    const entry = buildEntry('drafted', { 'eradication-paths': '[scripts/gone.sh]' });
    expect(check([entry], { ...FACTS, verifiedSlugs: new Set(['other']) })).toEqual([]);
    expect(check([entry], { ...FACTS, verifiedSlugs: new Set(['drafted']) })).toEqual([
      'drafted: eradication path scripts/gone.sh was never in the repository',
    ]);
  });

  it('refuses a level from 1 to 4 that names only markdown', () => {
    const problems = check([
      buildEntry('prose', {
        'eradication-paths': '[docs/knowledge/a.md]',
        'eradication-level': '1',
      }),
    ]);
    expect(problems).toEqual([
      'prose: level 1 names no eradication file other than markdown; an instruction edit is knowledge, level 5',
    ]);
    expect(
      check([buildEntry('none-named', { 'eradication-paths': '[]', 'eradication-level': '4' })]),
    ).toHaveLength(1);
  });

  it('accepts level 5 with no eradication file', () => {
    expect(
      check([buildEntry('knowledge', { 'eradication-paths': '[]', 'eradication-level': '5' })]),
    ).toEqual([]);
  });

  it('skips the path rules when eradication-paths is not a list', () => {
    expect(check([buildEntry('scalar', { 'eradication-paths': 'CLAUDE.md' })])).toEqual([]);
  });

  it('refuses tags that are not a non-empty list', () => {
    const message = 'must be a non-empty [list]';
    expect(check([buildEntry('no-tags', { tags: '[]' })])[0]).toContain(message);
    expect(check([buildEntry('scalar-tags', { tags: 'gates' })])[0]).toContain(message);
  });

  it('accepts recurs naming an existing entry, or none with a reason', () => {
    const earlier = buildEntry('earlier');
    expect(check([earlier, buildEntry('later', { recurs: '[earlier]' })])).toEqual([]);
    expect(check([earlier, buildEntry('later', { recurs: 'none (a different class)' })])).toEqual(
      [],
    );
  });

  it('refuses recurs naming an unknown entry, an empty list, or a scalar', () => {
    expect(check([buildEntry('later', { recurs: '[ghost]' })])).toEqual([
      'later: recurs names ghost, which is not a dantotsu',
    ]);
    const message = 'is neither a [list] of entries nor none (<reason>)';
    expect(check([buildEntry('later', { recurs: '[]' })])[0]).toContain(message);
    expect(check([buildEntry('later', { recurs: 'ghost' })])[0]).toContain(message);
  });

  it('asks a new entry that shares two tags with an earlier one to fill recurs', () => {
    const earlier = buildEntry('earlier', { date: '2026-10-09', tags: '[gates, ci, hooks]' });
    const later = buildEntry('later', { date: '2026-10-10', tags: '[gates, ci]' });
    expect(check([earlier, later])).toEqual([
      'later: shares 2 or more tags with earlier; write recurs: [<entry>] naming the one this repeats, or recurs: none (<why it is a different class>)',
    ]);
  });

  it('names at most three overlapping entries', () => {
    const earlier = ['a', 'b', 'c', 'd'].map((slug) => buildEntry(slug, { date: '2026-10-10' }));
    const later = buildEntry('later', { date: '2026-10-11' });
    const problem = check([...earlier, later]).find((entry) => entry.startsWith('later:')) ?? '';
    expect(problem).toContain('with a, b, c;');
  });

  it('asks nothing of an entry written before the rule, sharing one tag, or older than its match', () => {
    expect(
      check([
        buildEntry('older', { date: '2026-10-01' }),
        buildEntry('old', { date: '2026-10-09' }),
      ]),
    ).toEqual([]);
    const base = buildEntry('base', { date: '2026-10-11', tags: '[gates, ci]' });
    expect(
      check([base, buildEntry('one-tag', { date: '2026-10-12', tags: '[gates, deploy]' })]),
    ).toEqual([]);
  });

  it('reads a missing level as no level when checking the eradication paths', () => {
    expect(
      check([
        buildEntry('no-level', {
          'eradication-level': null,
          'eradication-paths': '[docs/knowledge/a.md]',
        }),
      ]),
    ).toEqual(['no-level: `eradication-level:` is missing']);
  });

  it('checks recurs for an entry with no tags, and compares against entries with no date or no tags', () => {
    const untagged = buildEntry('untagged', { date: '2026-10-11', tags: null });
    expect(check([untagged])).toEqual([
      'untagged: `tags:` is missing',
      'untagged: `tags:` must be a non-empty [list]',
    ]);
    const undated = buildEntry('undated', { date: null });
    const bare = buildEntry('bare', { date: '2026-10-01', tags: null });
    const later = buildEntry('later', { date: '2026-10-11' });
    expect(check([undated, bare, later]).filter((problem) => problem.startsWith('later:'))).toEqual(
      [
        'later: shares 2 or more tags with undated; write recurs: [<entry>] naming the one this repeats, or recurs: none (<why it is a different class>)',
      ],
    );
  });

  it('compares a new entry with earlier and same-day entries only', () => {
    const today = buildEntry('today', { date: '2026-10-11' });
    const sameDay = buildEntry('same-day', { date: '2026-10-11' });
    const tomorrow = buildEntry('tomorrow', { date: '2026-10-12' });
    const problems = check([today, sameDay, tomorrow]);
    expect(problems.filter((problem) => problem.startsWith('today:'))).toEqual([
      'today: shares 2 or more tags with same-day; write recurs: [<entry>] naming the one this repeats, or recurs: none (<why it is a different class>)',
    ]);
  });

  it('asks nothing of an entry with no date', () => {
    const earlier = buildEntry('earlier', { date: '2026-10-01' });
    const undated = buildEntry('undated', { date: null });
    expect(check([earlier, undated])).toEqual(['undated: `date:` is missing']);
  });

  it('asks nothing of a new untagged entry beyond its tags', () => {
    const earlier = buildEntry('earlier', { date: '2026-10-01' });
    const untagged = buildEntry('untagged', { date: '2026-10-11', tags: null });
    expect(check([earlier, untagged])).toEqual([
      'untagged: `tags:` is missing',
      'untagged: `tags:` must be a non-empty [list]',
    ]);
  });
});

describe('an entry from the day its ways are run', () => {
  const FROM_THAT_DAY: Readonly<Record<string, string | null>> = {
    date: '2026-12-29',
    'eradication-level': null,
    'eradication-kind': 'check',
    recurs: 'none (another class)',
  };
  const GAP_TITLE = '# Gates: 3 accept their defect instead of 0\n\n## User impact\n';
  const buildBody = (...rows: readonly string[]): string =>
    `${GAP_TITLE}\n## Eradication\n\n| Way | Run | Result |\n| --- | --- | --- |\n${rows.join('\n')}\n`;
  const RUN_WAYS = buildBody('| a | `run` | refused |', '| b | `run` | passes |');

  it('accepts a kind and a table in place of a level', () => {
    expect(check([buildEntry('run', FROM_THAT_DAY, RUN_WAYS)])).toEqual([]);
  });

  it('refuses a missing kind, an unknown one, and a table of one way', () => {
    const missing = { ...FROM_THAT_DAY, 'eradication-kind': null };
    expect(check([buildEntry('bare', missing, RUN_WAYS)])).toEqual([
      'bare: `eradication-kind:` is missing',
    ]);
    const unknown = { ...FROM_THAT_DAY, 'eradication-kind': 'gate' };
    expect(check([buildEntry('odd', unknown, RUN_WAYS)])).toEqual([
      'odd: `eradication-kind: gate` is not one of removed | structure | check | patch | detection | knowledge',
    ]);
    const oneWay = buildBody('| a | `run` | refused |');
    expect(check([buildEntry('one', FROM_THAT_DAY, oneWay)])).toEqual([
      expect.stringContaining('runs its mechanism on 1 way(s)'),
    ]);
  });

  it('An entry dated the day before the rule, to escape it', () => {
    const facts: SchemaFacts = { ...FACTS, slugsAddedToMain: new Set(['new']) };
    const escaping = buildEntry('new', { date: '2026-12-28' });

    expect(check([escaping], facts)).toContain(
      'new: is new and dated before 2026-12-29, the day entries started to run their ways; write the day it is added',
    );
    expect(check([buildEntry('on-main', { date: '2026-12-28' })], facts).join()).not.toContain(
      'is new and dated',
    );
    expect(check([buildEntry('new', FROM_THAT_DAY, RUN_WAYS)], facts)).toEqual([]);
  });

  it('refuses a closed way whose mechanism has gone', () => {
    const facts: SchemaFacts = { ...FACTS, readFile: () => null };
    const ways = buildBody('| a | `scripts/check-a.sh` | refused |', '| b | `run` | passes |');
    expect(check([buildEntry('gone', FROM_THAT_DAY, ways)], facts)).toEqual([
      'gone: "a" is refused by scripts/check-a.sh, which is missing or empty; run the way again',
    ]);
  });

  it('accepts a removal whose file is gone', () => {
    const facts: SchemaFacts = { ...FACTS, readFile: () => null };
    const removal = { ...FROM_THAT_DAY, 'eradication-kind': 'removed' };
    const body = `${GAP_TITLE}\n## Eradication\n\n**Gone:** the list.\n**Search:** \`git grep list\`\n`;
    expect(check([buildEntry('removal', removal, body)], facts)).toEqual([]);
  });

  it('refuses a check that names only markdown, quoted or not, and accepts knowledge', () => {
    const prose = { ...FROM_THAT_DAY, 'eradication-paths': '[CLAUDE.md]' };
    expect(check([buildEntry('prose', prose, RUN_WAYS)])).toEqual([
      'prose: check names no eradication file other than markdown; an instruction edit is knowledge, level 5',
    ]);
    const quoted = { ...prose, 'eradication-kind': "'check'" };
    expect(check([buildEntry('quoted', quoted, RUN_WAYS)])).toHaveLength(1);
    const knowledge = { ...prose, 'eradication-kind': 'knowledge' };
    expect(check([buildEntry('told', knowledge, RUN_WAYS)])).toEqual([]);
  });

  it('wants the returned way in the entry it repeats, and in that one alone', () => {
    const later = buildEntry('later', { ...FROM_THAT_DAY, recurs: '[earlier]' }, RUN_WAYS);
    const table = buildBody('| c, in [Later](./later.md) | `run` | passes |');
    expect(check([buildEntry('earlier'), buildEntry('unrelated'), later])).toEqual([
      expect.stringContaining('later: earlier let this way through and does not say so'),
    ]);
    expect(check([buildEntry('earlier', {}, table), buildEntry('unrelated'), later])).toEqual([]);
  });
});

describe('the template sections', () => {
  const SECTIONED_BODY = '# Title\n\n## User impact\n\nSeen.\n\n## Eradication\n\nA rule.\n';

  it('reads the headings outside code fences only', () => {
    expect(readSectionHeadings('## A\n```md\n## B\n```\n### C\n# D\n')).toEqual(['## A', '### C']);
  });

  it('reads a heading with trailing spaces as the template writes it', () => {
    expect(readSectionHeadings('## User impact  \n')).toEqual(['## User impact']);
  });

  it('accepts an entry from 2026-11-01 that keeps exactly the template sections', () => {
    expect(check([buildEntry('kept', { date: '2026-11-01' }, SECTIONED_BODY)])).toEqual([]);
  });

  it('refuses an added section and a missing one', () => {
    const body = '# Title\n\n## User impact\n\n### What prod shows\n';
    expect(check([buildEntry('drifted', { date: '2026-11-01' }, body)])).toEqual([
      'drifted: `### What prod shows` is not a section of the template',
      'drifted: the section `## Eradication` is missing',
    ]);
  });

  it('wants three options from the day the rule began, one read where it ships', () => {
    const facts = { ...FACTS, templateSections: ['## Options', '## Eradication'] };
    const title = '# Borsouvertures: the score is 101 px wide instead of 88 px\n';
    const table = (...rows: readonly string[]) =>
      `${title}\n## Options\n\nTried as a | b |\n\n| Option | Seen at | Result |\n| --- | --- | --- |\n${rows.join('\n')}\n\n## Eradication\n\n| a | b |\n`;
    const [read, ours] = ['| A | [Shopify](https://a.example) | fits |', '| B | ours | leaves |'];
    const judge = (date: string, body: string) =>
      check([buildEntry('kept', { date }, body)], facts);
    expect(judge('2026-12-28', table(read, ours, ours))).toEqual([]);
    expect(judge('2026-12-28', table(ours, ours, ours))).toEqual([
      expect.stringContaining('compares 3 option(s); write 3 or more, one of them linked'),
    ]);
    expect(judge('2026-12-28', table(read, ours))).toEqual([
      expect.stringContaining('compares 2 option(s)'),
    ]);
    const without = `${title}\n## Eradication\n`;
    expect(judge('2026-12-28', without)).toEqual(['kept: the section `## Options` is missing']);
    expect(judge('2026-12-27', without)).toEqual([]);
  });

  it('leaves entries written before the template changed alone', () => {
    expect(check([buildEntry('older', { date: '2026-10-31' }, '# Title\n\n## Symptom\n')])).toEqual(
      [],
    );
  });
});
