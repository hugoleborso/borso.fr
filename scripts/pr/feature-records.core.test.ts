import { describe, expect, it } from 'vitest';
import {
  changesCode,
  checkFeatureRecords,
  composeFirstFiles,
  type GitResult,
  isFrontEndCode,
  selectAppCode,
  TECHNICAL_REPORT,
  VISUAL_REPORT,
} from './feature-records.core.ts';

const REVIEWED = '8716148f3ca9ad8e380a58159610528bafb7b409';
const ROUTE = 'apps/pragma/api/src/a.ts';
const PAGE = 'apps/pragma/site/src/Page.tsx';
const SPEC = 'docs/features/pragma/sign-up/spec/spec.md';
const TECHNICAL = 'docs/features/pragma/sign-up/validation/technical-validation-2026-12-08-2224.md';
const VISUAL = 'docs/features/pragma/sign-up/validation/visual-validation-2026-12-08-2230.md';
const REPORT_BODY = `# Technical validation\n\n- Round: 1\n- Reviewed: ${REVIEWED}\n- Touched: x\n`;
const WHOLE_CHAIN = [SPEC, TECHNICAL, VISUAL];

interface Branch {
  readonly rows: readonly string[];
  readonly shown?: Readonly<Record<string, string>>;
  readonly ancestors?: readonly string[];
  readonly mergeBaseStatus?: number;
}

function added(paths: readonly string[]): string[] {
  return paths.map((path) => `A\t${path}`);
}

function buildGit(branch: Branch): {
  readonly calls: string[][];
  run(args: readonly string[]): GitResult;
} {
  const calls: string[][] = [];
  return {
    calls,
    run(args) {
      calls.push([...args]);
      if (args[0] === 'merge-base' && args[1] === '--is-ancestor') {
        const isAncestor = (branch.ancestors ?? [REVIEWED]).includes(String(args[2]));
        return { status: isAncestor ? 0 : 1, stdout: '' };
      }
      if (args[0] === 'merge-base') {
        return { status: branch.mergeBaseStatus ?? 0, stdout: 'start\n' };
      }
      if (args[0] === 'show') {
        const shown = { [`HEAD:${TECHNICAL}`]: REPORT_BODY, ...branch.shown }[String(args[1])];
        return { status: shown === undefined ? 128 : 0, stdout: shown ?? '' };
      }
      return { status: 0, stdout: `${branch.rows.join('\n')}\n` };
    },
  };
}

function check(branch: Branch): string[] {
  return checkFeatureRecords('origin/main', 'HEAD', buildGit(branch).run);
}

function open(rows: readonly string[], shown: Readonly<Record<string, string>>): string[] {
  return checkFeatureRecords('origin/main', 'HEAD', buildGit({ rows, shown }).run, true);
}

// @FollowsBlueprint test-pure-unit
describe('the test of each behaviour', () => {
  const shown = { [`HEAD:${SPEC}`]: '## Behaviours\n\n1. A code opens.\n' };

  it('is asked of a feature spec when the pull request opens, and never after', () => {
    expect(open(added([ROUTE, ...WHOLE_CHAIN]), shown).join('\n')).toContain(
      `- the test of each behaviour. ${SPEC} lists 1.`,
    );
    expect(check({ rows: added([ROUTE, ...WHOLE_CHAIN]), shown })).toEqual([]);
  });

  it('is not asked of the report beside the spec', () => {
    const report = { [`HEAD:${TECHNICAL}`]: `${REPORT_BODY}\n## Behaviours\n\n- a\n` };

    expect(open(added([ROUTE, ...WHOLE_CHAIN]), report).join('\n')).not.toContain('behaviour');
  });
});

describe('the report patterns', () => {
  it.each([
    [TECHNICAL, true],
    [`x/${TECHNICAL}`, false],
    [`${TECHNICAL}.bak`, false],
    ['docs/features/pragma/sign-up/validation/technical-validation-.md', false],
    ['docs/features/pragma/sign-up/validation/technical-validation-1/a.md', false],
    ['docs/features/pragma/validation/technical-validation-1.md', false],
    ['docs/features/pragma/a/b/validation/technical-validation-1.md', false],
    ['docs/features//sign-up/validation/technical-validation-1.md', false],
    ['docs/features/pragma//validation/technical-validation-1.md', false],
    [VISUAL, false],
  ])('reads %s as a technical report: %s', (path, expected) => {
    expect(TECHNICAL_REPORT.test(path)).toBe(expected);
  });

  it.each([
    [VISUAL, true],
    [`x/${VISUAL}`, false],
    [`${VISUAL}.bak`, false],
    ['docs/features/pragma/sign-up/validation/visual-validation-.md', false],
    ['docs/features/pragma/sign-up/validation/visual-validation-1/a.md', false],
    ['docs/features/pragma/validation/visual-validation-1.md', false],
    ['docs/features/pragma/a/b/validation/visual-validation-1.md', false],
    ['docs/features//sign-up/validation/visual-validation-1.md', false],
    ['docs/features/pragma//validation/visual-validation-1.md', false],
    [TECHNICAL, false],
  ])('reads %s as a visual report: %s', (path, expected) => {
    expect(VISUAL_REPORT.test(path)).toBe(expected);
  });
});

describe('isFrontEndCode', () => {
  it.each([
    [PAGE, true],
    ['apps/pragma/site/src/md.ts', true],
    ['apps/pragma/site/src/Page.test.tsx', false],
    ['apps/pragma/site/README.md', false],
    ['x/apps/pragma/site/src/b.ts', false],
    ['apps//site/src/b.ts', false],
    ['apps/pragma/sub/site/b.ts', false],
    ['apps/pragma/sitemap/b.ts', false],
    [ROUTE, false],
  ])('reads %s as front-end code: %s', (path, expected) => {
    expect(isFrontEndCode(path)).toBe(expected);
  });
});

describe('selectAppCode', () => {
  it('keeps the API files, tests included, and the front-end code, in the order given', () => {
    const changed = [
      PAGE,
      'apps/pragma/site/src/Page.test.tsx',
      'apps/pragma/site/README.md',
      'apps/pragma/site/src/comment.ts',
      ROUTE,
      'apps/pragma/api/src/a.test.ts',
      'apps/pragma/api/README.md',
      'apps/pragma/api/src/comment.ts',
      'x/apps/pragma/api/src/b.ts',
      'apps//api/src/b.ts',
      'apps/pragma/sub/api/b.ts',
      'apps/pragma/apidocs/b.ts',
      'apps/pragma/domain/a.core.ts',
    ];

    expect(selectAppCode(changed, (path) => !path.endsWith('comment.ts'))).toEqual([
      PAGE,
      ROUTE,
      'apps/pragma/api/src/a.test.ts',
      'apps/pragma/api/README.md',
    ]);
  });
});

describe('changesCode', () => {
  it('reads both sides of a file and calls an edit to its comments no change', () => {
    const git = buildGit({
      rows: [],
      shown: {
        [`start:${ROUTE}`]: 'export const a = 1; // one\n',
        [`HEAD:${ROUTE}`]: 'export const a = 1; // two\n',
        [`start:${PAGE}`]: 'export const Page = 1;\n',
        [`HEAD:${PAGE}`]: 'export const Page = 2;\n',
      },
    });
    const isCodeChange = changesCode('start', 'HEAD', git.run);

    expect(isCodeChange(ROUTE)).toBe(false);
    expect(isCodeChange(PAGE)).toBe(true);
    expect(isCodeChange('apps/pragma/api/src/new.ts')).toBe(true);
    expect(git.calls.slice(0, 2)).toEqual([
      ['show', `start:${ROUTE}`],
      ['show', `HEAD:${ROUTE}`],
    ]);
  });
});

describe('composeFirstFiles', () => {
  it('lists three files at most, each followed by a space', () => {
    expect(composeFirstFiles(['a', 'b', 'c', 'd'])).toBe('a b c ');
    expect(composeFirstFiles([])).toBe('');
  });
});

describe('checkFeatureRecords', () => {
  it('passes a branch that changes an API and a site with the whole chain', () => {
    const git = buildGit({ rows: added([ROUTE, PAGE, ...WHOLE_CHAIN]) });

    expect(checkFeatureRecords('origin/main', 'HEAD', git.run)).toEqual([]);
    expect(git.calls).toEqual([
      ['merge-base', '--end-of-options', 'origin/main', 'HEAD'],
      ['diff', '--name-status', '--no-renames', 'start', 'HEAD'],
      ['show', `start:${ROUTE}`],
      ['show', `HEAD:${ROUTE}`],
      ['show', `start:${PAGE}`],
      ['show', `HEAD:${PAGE}`],
      ['show', `HEAD:${TECHNICAL}`],
      ['merge-base', '--is-ancestor', REVIEWED, 'HEAD'],
      ['show', `HEAD:${TECHNICAL}`],
      ['show', `HEAD:${VISUAL}`],
    ]);
  });

  it.each([
    ['no app', ['docs/readme.md', 'apps/pragma/domain/a.core.ts', 'scripts/a.ts']],
    ['nothing', []],
    ['an app whose only edits are deletions of records', [`D\t${SPEC}`]],
  ])('passes a branch that changes %s', (_shape, rows) => {
    expect(check({ rows })).toEqual([]);
  });

  it('names the app, every missing record and what writes it', () => {
    expect(check({ rows: [`M\t${ROUTE}`, `D\t${PAGE}`, 'A\tapps/pragma/api/b.ts'] })).toEqual([
      '[feature-records] apps/pragma changes 2 API file(s) and 1 site file(s), and this branch lacks, under docs/features/pragma/ or docs/features/meta/:',
      '[feature-records]   - a spec. Write docs/features/pragma/<slug>/spec/spec.md, by hand on a /route Tier 1 change or with /specification.',
      '[feature-records]   - a technical-validation report. Run /technical-validation with the spec path on the finished work. Its technical-validator agent writes docs/features/pragma/<slug>/validation/technical-validation-<timestamp>.md.',
      '[feature-records]   - a visual-validation report. Run /visual-validation with the spec path once the work is finished. Its visual-validator agent writes docs/features/pragma/<slug>/validation/visual-validation-<timestamp>.md.',
      '[feature-records]   First files: apps/pragma/api/src/a.ts apps/pragma/api/b.ts apps/pragma/site/src/Page.tsx ',
    ]);
  });

  it('asks an API change for no visual report, and a site change for both, as PR #511 opened', () => {
    expect(check({ rows: added([ROUTE, SPEC, TECHNICAL]) })).toEqual([]);
    expect(check({ rows: added([PAGE, SPEC, VISUAL]) })).toEqual([
      '[feature-records] apps/pragma changes 0 API file(s) and 1 site file(s), and this branch lacks, under docs/features/pragma/ or docs/features/meta/:',
      '[feature-records]   - a technical-validation report. Run /technical-validation with the spec path on the finished work. Its technical-validator agent writes docs/features/pragma/<slug>/validation/technical-validation-<timestamp>.md.',
      '[feature-records]   First files: apps/pragma/site/src/Page.tsx ',
    ]);
  });

  it('asks a /route Tier 1 change for no plan', () => {
    const rows = added([ROUTE, PAGE, ...WHOLE_CHAIN]);

    expect(rows.some((row) => row.endsWith('/plan/plan.md'))).toBe(false);
    expect(check({ rows })).toEqual([]);
  });

  it.each([
    ['spec', SPEC, 'a spec.'],
    ['technical report', TECHNICAL, 'a technical-validation report.'],
    ['visual report', VISUAL, 'a visual-validation report.'],
  ])('counts a deleted %s as missing', (_record, path, named) => {
    const kept = WHOLE_CHAIN.filter((record) => record !== path);
    const failures = check({ rows: [...added([ROUTE, PAGE, ...kept]), `D\t${path}`] });

    expect(failures).toHaveLength(3);
    expect(failures[1]).toContain(`[feature-records]   - ${named}`);
  });

  it('takes the inventory of a kaizen sweep for its spec', () => {
    const inventory = 'docs/features/meta/lessons-from-pr-588/inventory.md';

    expect(check({ rows: added([ROUTE, inventory, TECHNICAL]) })).toEqual([]);
  });

  it.each([
    ['a spec under another feature layout', 'docs/features/pragma/sign-up/spec/notes/spec.md'],
    ['a spec one folder short', 'docs/features/pragma/spec/spec.md'],
    ['a spec nested deeper', 'x/docs/features/pragma/sign-up/spec/spec.md'],
    ['a spec with a suffix', 'docs/features/pragma/sign-up/spec/spec.md.bak'],
    ['a spec with any character for its dot', 'docs/features/pragma/sign-up/spec/specxmd'],
    ['a spec in a nameless feature', 'docs/features/pragma//spec/spec.md'],
    ['a spec of another app', 'docs/features/talos/sign-up/spec/spec.md'],
    ['a spec beside the features of the app', 'docs/features/pragma-old/sign-up/spec/spec.md'],
    ['an inventory outside a sweep', 'docs/features/pragma/sign-up/inventory.md'],
    [
      'a sweep inventory nested deeper',
      'docs/features/meta/lessons-from-pr-588/notes/inventory.md',
    ],
    ['a sweep inventory with a suffix', 'docs/features/meta/lessons-from-pr-588/inventory.md.bak'],
    ['an inventory of a sweep with no number', 'docs/features/meta/lessons-from-pr-/inventory.md'],
  ])('does not take %s for the spec', (_shape, path) => {
    const failures = check({ rows: added([ROUTE, path, TECHNICAL]) });

    expect(failures[1]).toContain('- a spec.');
  });

  it('takes the records of a cross-app feature under meta for every app, sorted by app', () => {
    const report = 'docs/features/meta/sweep/validation/technical-validation-1.md';
    const code = added(['apps/talos/api/a.ts', ROUTE, 'docs/features/meta/sweep/spec/spec.md']);
    const shown = { [`HEAD:${report}`]: REPORT_BODY };

    expect(check({ rows: [...code, ...added([report])], shown })).toEqual([]);
    expect(check({ rows: code, shown })).toEqual([
      '[feature-records] apps/pragma changes 1 API file(s) and 0 site file(s), and this branch lacks, under docs/features/pragma/ or docs/features/meta/:',
      '[feature-records]   - a technical-validation report. Run /technical-validation with the spec path on the finished work. Its technical-validator agent writes docs/features/pragma/<slug>/validation/technical-validation-<timestamp>.md.',
      '[feature-records]   First files: apps/pragma/api/src/a.ts ',
      '[feature-records] apps/talos changes 1 API file(s) and 0 site file(s), and this branch lacks, under docs/features/talos/ or docs/features/meta/:',
      '[feature-records]   - a technical-validation report. Run /technical-validation with the spec path on the finished work. Its technical-validator agent writes docs/features/talos/<slug>/validation/technical-validation-<timestamp>.md.',
      '[feature-records]   First files: apps/talos/api/a.ts ',
    ]);
  });

  it('holds each app to its own files and its own records', () => {
    const failures = check({
      rows: added(['apps/talos/site/a.tsx', ROUTE, SPEC, TECHNICAL]),
    });

    expect(failures).toEqual([
      '[feature-records] apps/talos changes 0 API file(s) and 1 site file(s), and this branch lacks, under docs/features/talos/ or docs/features/meta/:',
      '[feature-records]   - a spec. Write docs/features/talos/<slug>/spec/spec.md, by hand on a /route Tier 1 change or with /specification.',
      '[feature-records]   - a technical-validation report. Run /technical-validation with the spec path on the finished work. Its technical-validator agent writes docs/features/talos/<slug>/validation/technical-validation-<timestamp>.md.',
      '[feature-records]   - a visual-validation report. Run /visual-validation with the spec path once the work is finished. Its visual-validator agent writes docs/features/talos/<slug>/validation/visual-validation-<timestamp>.md.',
      '[feature-records]   First files: apps/talos/site/a.tsx ',
    ]);
  });

  it('leaves out a file whose comments alone changed', () => {
    const rows = [`M\t${ROUTE}`];
    const shown = {
      [`start:${ROUTE}`]: 'export const a = 1; // one\n',
      [`HEAD:${ROUTE}`]: 'export const a = 1; // two\n',
    };

    expect(check({ rows, shown })).toEqual([]);
  });

  it('reads the reviewed commit of the newest report, whatever folder holds it', () => {
    const older = 'docs/features/pragma/sign-up/validation/technical-validation-2026-12-01-0900.md';
    const newest = 'docs/features/meta/a/validation/technical-validation-2026-12-09-0900.md';
    const git = buildGit({
      rows: added([ROUTE, SPEC, older, newest, TECHNICAL]),
      shown: { [`topic:${newest}`]: '- Reviewed: abc123\n' },
      ancestors: ['abc123'],
    });

    expect(checkFeatureRecords('origin/main', 'topic', git.run)).toEqual([]);
    expect(git.calls).toContainEqual(['merge-base', '--is-ancestor', 'abc123', 'topic']);
  });

  it('refuses a report that reviewed a commit the branch no longer holds', () => {
    const failures = check({ rows: added([ROUTE, SPEC, TECHNICAL]), ancestors: [] });

    expect(failures).toEqual([
      '[feature-records] apps/pragma changes 1 API file(s) and 0 site file(s), and this branch lacks, under docs/features/pragma/ or docs/features/meta/:',
      `[feature-records]   - a review of this branch. ${TECHNICAL} reviewed ${REVIEWED}, which is not an ancestor of HEAD, so the branch was rewritten after the review or the report belongs to other work. Run /technical-validation again.`,
      '[feature-records]   First files: apps/pragma/api/src/a.ts ',
    ]);
  });

  it.each([
    ['no Reviewed line', '# Technical validation\n- Round: 1\n'],
    ['a Reviewed line that is not a list item of its own', 'see - Reviewed: abc123\n'],
    ['a Reviewed line with no commit', '- Reviewed: none\n'],
    ['no file at the head', undefined],
  ])('refuses a report with %s', (_shape, body) => {
    const report = 'docs/features/pragma/sign-up/validation/technical-validation-1.md';
    const shown: Record<string, string> = body === undefined ? {} : { [`HEAD:${report}`]: body };
    const failures = check({ rows: added([ROUTE, SPEC, report]), shown, ancestors: ['a'] });

    expect(failures[1]).toBe(
      `[feature-records]   - the commit ${report} reviewed. It carries no "- Reviewed: <sha>" line, which the technical-validator agent writes. Run /technical-validation again.`,
    );
  });

  describe('the verdict of the newest report', () => {
    const FOLDER = 'docs/features/pragma/sign-up/validation';
    const FIRST = `${FOLDER}/visual-validation-2026-12-09-0900.md`;
    const SECOND = `${FOLDER}/visual-validation-2026-12-09-1000.md`;
    const judge = (first: string, second: string): string[] =>
      check({
        rows: added([PAGE, SECOND, FIRST, SPEC, TECHNICAL]),
        shown: { [`HEAD:${FIRST}`]: first, [`HEAD:${SECOND}`]: second },
      });

    it('refuses a FAIL no later run answers, and names the report', () => {
      expect(judge('## Verdict: PASS\n', 'x\n## Verdict: FAIL (2 failing)\n')).toEqual([
        '[feature-records] apps/pragma changes 0 API file(s) and 1 site file(s), and this branch lacks, under docs/features/pragma/ or docs/features/meta/:',
        `[feature-records]   - a passing verdict. ${SECOND} is the newest report of its kind on pragma and says FAIL. Fix its FAIL rows, then run that validation again on them. A row that asks for the wrong thing is settled in the spec before the new run.`,
        '[feature-records]   First files: apps/pragma/site/src/Page.tsx ',
      ]);
    });

    it.each(['PASS', 'PASS_EXCEPT_UNVERIFIABLE (1 unverifiable)', 'FAILING'])(
      'passes a FAIL that a later run answered with %s',
      (verdict) => {
        expect(judge('## Verdict: FAIL\n', `## Verdict: ${verdict}\n`)).toEqual([]);
      },
    );

    it('reads the verdict line alone, not a sentence that quotes it', () => {
      expect(judge('', 'The run before said ## Verdict: FAIL\n')).toEqual([]);
    });

    it('reads each app a report names, and no app it only links', () => {
      const failed = '- App: talos, at x, and pragma, at y\n## Verdict: FAIL\n';

      expect(judge(failed, '- App: talos, at x\n## Verdict: PASS\n')).toHaveLength(3);
      expect(judge(failed, '- App: talos, at x. pragma, at y\n## Verdict: PASS\n')).toEqual([]);
      for (const other of ['pragma-old', 'old-pragma', 'talos, branch claude/pragma', 'pragmas']) {
        expect(judge('## Verdict: PASS\n', `- App: ${other}\n## Verdict: FAIL\n`)).toEqual([]);
      }
      expect(judge('', 'x - App: talos\n## Verdict: FAIL\n')).toHaveLength(3);
    });

    it('does not let a later PASS of the other kind, or of another feature, answer a FAIL', () => {
      const other = 'docs/features/pragma/other/validation/visual-validation-2026-12-10-0900.md';
      const code =
        'docs/features/pragma/sign-up/validation/technical-validation-2026-12-10-0900.md';
      const failures = check({
        rows: added([PAGE, SPEC, FIRST, other, code]),
        shown: {
          [`HEAD:${FIRST}`]: '## Verdict: FAIL\n',
          [`HEAD:${other}`]: '## Verdict: PASS\n',
          [`HEAD:${code}`]: `${REPORT_BODY}## Verdict: PASS\n`,
        },
      });

      expect(failures[1]).toContain(`- a passing verdict. ${FIRST} `);
    });

    it('does not let the PASS of one app answer the FAIL of another in the same folder', () => {
      expect(
        judge('- App: pragma, at x\n## Verdict: FAIL\n', '- App: talos, at x\n## Verdict: PASS\n'),
      ).toContainEqual(expect.stringContaining(`- a passing verdict. ${FIRST} `));
      expect(
        judge('- App: pragma, at x\n## Verdict: FAIL\n', '- App: pragma at y\n## Verdict: PASS\n'),
      ).toEqual([]);
    });

    it.each([
      ['PASS', 0],
      ['FAIL', 3],
    ])(
      'takes a later technical %s for the whole branch, whatever app it names',
      (verdict, lines) => {
        const later =
          'docs/features/pragma/sign-up/validation/technical-validation-2026-12-10-0900.md';
        const first = '- Touched workspaces: pragma\n## Verdict: FAIL\n';
        const second = `${REPORT_BODY}- Touched workspaces: talos\n## Verdict: ${verdict}\n`;
        const shown = { [`HEAD:${TECHNICAL}`]: first, [`HEAD:${later}`]: second };

        expect(check({ rows: added([ROUTE, SPEC, TECHNICAL, later]), shown })).toHaveLength(lines);
      },
    );

    it('refuses a technical FAIL too', () => {
      const shown = { [`HEAD:${TECHNICAL}`]: `${REPORT_BODY}## Verdict: FAIL\n` };

      expect(check({ rows: added([ROUTE, SPEC, TECHNICAL]), shown })[1]).toContain(
        `- a passing verdict. ${TECHNICAL} `,
      );
    });
  });

  describe('when the pull request opens', () => {
    const REVIEWED_APP = added([ROUTE, PAGE, ...WHOLE_CHAIN]);

    it('refuses the code changed since the review, and names it', () => {
      const shown = {
        [`${REVIEWED}:${ROUTE}`]: 'export const a = 1;\n',
        [`HEAD:${ROUTE}`]: 'export const a = 2;\n',
        [`HEAD:${PAGE}`]: 'export const Page = 1;\n',
      };

      expect(open(REVIEWED_APP, shown)).toEqual([
        '[feature-records] apps/pragma changes 1 API file(s) and 1 site file(s), and this branch lacks, under docs/features/pragma/ or docs/features/meta/:',
        `[feature-records]   - a review of the last changes. ${TECHNICAL} reviewed ${REVIEWED}, and 2 file(s) changed since: apps/pragma/api/src/a.ts apps/pragma/site/src/Page.tsx . Run /technical-validation again. It reads only what changed.`,
        '[feature-records]   First files: apps/pragma/api/src/a.ts apps/pragma/site/src/Page.tsx ',
      ]);
      expect(check({ rows: REVIEWED_APP, shown })).toEqual([]);
    });

    it('passes code that stayed as reviewed, or whose comments alone changed since', () => {
      expect(
        open(REVIEWED_APP, {
          [`${REVIEWED}:${ROUTE}`]: 'export const a = 1; // one\n',
          [`HEAD:${ROUTE}`]: 'export const a = 1; // two\n',
          [`${REVIEWED}:${PAGE}`]: 'export const Page = 1;\n',
          [`HEAD:${PAGE}`]: 'export const Page = 1;\n',
        }),
      ).toEqual([]);
    });

    it('passes a file both sides hold no more, and one no parser reads that stayed as reviewed', () => {
      const style = 'apps/pragma/site/src/a.css';
      const rows = added([style, PAGE, ...WHOLE_CHAIN]);

      expect(open(rows, { [`${REVIEWED}:${style}`]: 'a{}', [`HEAD:${style}`]: 'a{}' })).toEqual([]);
    });
  });

  it('stops with the command to run when the two histories share no commit', () => {
    const git = buildGit({ rows: added([ROUTE]), mergeBaseStatus: 1 });

    expect(checkFeatureRecords('origin/main', 'HEAD', git.run)).toEqual([
      '[feature-records] cannot find where HEAD left origin/main. Fetch the whole history of both, then run scripts/pr/check-feature-records.ts origin/main again.',
    ]);
    expect(git.calls).toHaveLength(1);
  });
});
