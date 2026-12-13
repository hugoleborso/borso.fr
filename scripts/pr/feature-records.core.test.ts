import { describe, expect, it } from 'vitest';
import {
  changesCode,
  checkFeatureRecords,
  composeFirstFiles,
  type GitResult,
  isTechnicalReport,
  isVisualReport,
  selectApiCode,
  selectSiteCode,
} from './feature-records.core.ts';

const REVIEWED = '8716148f3ca9ad8e380a58159610528bafb7b409';
const ROUTE = 'apps/pragma/api/src/a.ts';
const PAGE = 'apps/pragma/site/src/Page.tsx';
const SPEC = 'docs/features/pragma/sign-up/spec/spec.md';
const PLAN = 'docs/features/pragma/sign-up/plan/plan.md';
const TECHNICAL = 'docs/features/pragma/sign-up/validation/technical-validation-2026-12-08-2224.md';
const VISUAL = 'docs/features/pragma/sign-up/validation/visual-validation-2026-12-08-2230.md';
const REPORT_BODY = `# Technical validation\n\n- Round: 1\n- Reviewed: ${REVIEWED}\n- Touched: x\n`;
const WHOLE_CHAIN = [SPEC, PLAN, TECHNICAL, VISUAL];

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

// @FollowsBlueprint test-pure-unit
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
    expect(isTechnicalReport(path)).toBe(expected);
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
    expect(isVisualReport(path)).toBe(expected);
  });
});

describe('selectApiCode', () => {
  it('keeps the files under an app api folder whose code changed, tests included', () => {
    const changed = [
      ROUTE,
      'apps/pragma/api/src/a.test.ts',
      'apps/pragma/api/src/comment.ts',
      'x/apps/pragma/api/src/b.ts',
      'apps//api/src/b.ts',
      'apps/pragma/sub/api/b.ts',
      'apps/pragma/apidocs/b.ts',
      PAGE,
    ];

    expect(selectApiCode(changed, (path) => !path.endsWith('comment.ts'))).toEqual([
      ROUTE,
      'apps/pragma/api/src/a.test.ts',
    ]);
  });
});

describe('selectSiteCode', () => {
  it('keeps the site files whose code changed, without tests and markdown', () => {
    const changed = [
      PAGE,
      'apps/pragma/site/src/Page.test.tsx',
      'apps/pragma/site/README.md',
      'apps/pragma/site/src/md.ts',
      'apps/pragma/site/src/comment.ts',
      'x/apps/pragma/site/src/b.ts',
      'apps//site/src/b.ts',
      'apps/pragma/sub/site/b.ts',
      'apps/pragma/sitemap/b.ts',
      ROUTE,
    ];

    expect(selectSiteCode(changed, (path) => !path.endsWith('comment.ts'))).toEqual([
      PAGE,
      'apps/pragma/site/src/md.ts',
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
      ['merge-base', 'origin/main', 'HEAD'],
      ['diff', '--name-status', '--no-renames', 'start', 'HEAD'],
      ['show', `start:${ROUTE}`],
      ['show', `HEAD:${ROUTE}`],
      ['show', `start:${PAGE}`],
      ['show', `HEAD:${PAGE}`],
      ['show', `HEAD:${TECHNICAL}`],
      ['merge-base', '--is-ancestor', REVIEWED, 'HEAD'],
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
      '[feature-records] apps/pragma changes 2 API file(s) and 1 site file(s), and this branch does not add or change, under docs/features/pragma/ or docs/features/meta/:',
      '[feature-records]   - a spec. Run /specification, which writes docs/features/pragma/<slug>/spec/spec.md.',
      '[feature-records]   - a plan. Run /technical-conception with the spec path, which writes docs/features/pragma/<slug>/plan/plan.md.',
      '[feature-records]   - a technical-validation report. Run /technical-validation with the spec path on the finished work. Its technical-validator agent writes docs/features/pragma/<slug>/validation/technical-validation-<timestamp>.md.',
      '[feature-records]   - a visual-validation report. Run /visual-validation with the spec path once the work is finished. Its visual-validator agent writes docs/features/pragma/<slug>/validation/visual-validation-<timestamp>.md.',
      '[feature-records]   First files: apps/pragma/api/src/a.ts apps/pragma/api/b.ts apps/pragma/site/src/Page.tsx ',
    ]);
  });

  it('asks an API change for no visual report, and a site change for no technical one', () => {
    expect(check({ rows: added([ROUTE, SPEC, PLAN, TECHNICAL]) })).toEqual([]);
    expect(check({ rows: added([PAGE, SPEC, PLAN, VISUAL]) })).toEqual([]);
  });

  it.each([
    ['spec', SPEC, 'a spec.'],
    ['plan', PLAN, 'a plan.'],
    ['technical report', TECHNICAL, 'a technical-validation report.'],
    ['visual report', VISUAL, 'a visual-validation report.'],
  ])('counts a deleted %s as missing', (_record, path, named) => {
    const kept = WHOLE_CHAIN.filter((record) => record !== path);
    const failures = check({ rows: [...added([ROUTE, PAGE, ...kept]), `D\t${path}`] });

    expect(failures).toHaveLength(3);
    expect(failures[1]).toContain(`[feature-records]   - ${named}`);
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
  ])('does not take %s for the spec', (_shape, path) => {
    const failures = check({ rows: added([ROUTE, path, PLAN, TECHNICAL]) });

    expect(failures[1]).toContain('- a spec.');
  });

  it.each([
    ['a plan under another feature layout', 'docs/features/pragma/sign-up/plan/notes/plan.md'],
    ['a plan one folder short', 'docs/features/pragma/plan/plan.md'],
    ['a plan nested deeper', 'x/docs/features/pragma/sign-up/plan/plan.md'],
    ['a plan with a suffix', 'docs/features/pragma/sign-up/plan/plan.md.bak'],
    ['a plan with any character for its dot', 'docs/features/pragma/sign-up/plan/planxmd'],
    ['a plan in a nameless feature', 'docs/features/pragma//plan/plan.md'],
    ['a plan beside the features of meta', 'docs/features/meta-old/sign-up/plan/plan.md'],
  ])('does not take %s for the plan', (_shape, path) => {
    const failures = check({ rows: added([ROUTE, SPEC, path, TECHNICAL]) });

    expect(failures[1]).toContain('- a plan.');
  });

  it('takes the records of a cross-app feature under meta for every app, sorted by app', () => {
    const report = 'docs/features/meta/sweep/validation/technical-validation-1.md';
    const rows = added([
      'apps/talos/api/a.ts',
      ROUTE,
      'docs/features/meta/sweep/spec/spec.md',
      report,
    ]);
    const failures = check({ rows, shown: { [`HEAD:${report}`]: REPORT_BODY } });

    expect(failures).toEqual([
      '[feature-records] apps/pragma changes 1 API file(s) and 0 site file(s), and this branch does not add or change, under docs/features/pragma/ or docs/features/meta/:',
      '[feature-records]   - a plan. Run /technical-conception with the spec path, which writes docs/features/pragma/<slug>/plan/plan.md.',
      '[feature-records]   First files: apps/pragma/api/src/a.ts ',
      '[feature-records] apps/talos changes 1 API file(s) and 0 site file(s), and this branch does not add or change, under docs/features/talos/ or docs/features/meta/:',
      '[feature-records]   - a plan. Run /technical-conception with the spec path, which writes docs/features/talos/<slug>/plan/plan.md.',
      '[feature-records]   First files: apps/talos/api/a.ts ',
    ]);
  });

  it('holds each app to its own files and its own records', () => {
    const failures = check({
      rows: added(['apps/talos/site/a.tsx', ROUTE, SPEC, PLAN, TECHNICAL]),
    });

    expect(failures).toEqual([
      '[feature-records] apps/talos changes 0 API file(s) and 1 site file(s), and this branch does not add or change, under docs/features/talos/ or docs/features/meta/:',
      '[feature-records]   - a spec. Run /specification, which writes docs/features/talos/<slug>/spec/spec.md.',
      '[feature-records]   - a plan. Run /technical-conception with the spec path, which writes docs/features/talos/<slug>/plan/plan.md.',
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
      rows: added([ROUTE, SPEC, PLAN, older, newest, TECHNICAL]),
      shown: { [`topic:${newest}`]: '- Reviewed: abc123\n' },
      ancestors: ['abc123'],
    });

    expect(checkFeatureRecords('origin/main', 'topic', git.run)).toEqual([]);
    expect(git.calls.slice(-2)).toEqual([
      ['show', `topic:${newest}`],
      ['merge-base', '--is-ancestor', 'abc123', 'topic'],
    ]);
  });

  it('refuses a report that reviewed a commit the branch no longer holds', () => {
    const failures = check({ rows: added([ROUTE, SPEC, PLAN, TECHNICAL]), ancestors: [] });

    expect(failures).toEqual([
      '[feature-records] apps/pragma changes 1 API file(s) and 0 site file(s), and this branch does not add or change, under docs/features/pragma/ or docs/features/meta/:',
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
    const failures = check({ rows: added([ROUTE, SPEC, PLAN, report]), shown, ancestors: ['a'] });

    expect(failures[1]).toBe(
      `[feature-records]   - the commit ${report} reviewed. It carries no "- Reviewed: <sha>" line, which the technical-validator agent writes. Run /technical-validation again.`,
    );
  });

  it('stops with the command to run when the two histories share no commit', () => {
    const git = buildGit({ rows: added([ROUTE]), mergeBaseStatus: 1 });

    expect(checkFeatureRecords('origin/main', 'HEAD', git.run)).toEqual([
      '[feature-records] cannot find where HEAD left origin/main. Fetch the whole history of both, then run scripts/pr/check-feature-records.ts origin/main again.',
    ]);
    expect(git.calls).toHaveLength(1);
  });
});
