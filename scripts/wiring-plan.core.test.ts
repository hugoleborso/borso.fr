import { describe, expect, it } from 'vitest';
import { composeStrykerCommand, planWiringRuns } from './wiring-plan.core.ts';

describe('composeStrykerCommand', () => {
  it('cuts one line at a time where the cuts share a database, and nowhere else', () => {
    const run = { directory: 'apps/talos', files: ['apps/talos/api/a.ts', 'apps/talos/api/b.ts'] };
    const compose = (hasDatabase: boolean) =>
      composeStrykerCommand({ ...run, needsDatabase: hasDatabase }, 'wiring.js').join(' ');

    expect(compose(true)).toBe(
      'exec stryker run wiring.js --concurrency 1 --mutate api/a.ts,api/b.ts',
    );
    expect(compose(false)).toBe('exec stryker run wiring.js --mutate api/a.ts,api/b.ts');
  });
});

// @FollowsBlueprint test-pure-unit
describe('planWiringRuns', () => {
  it.each([
    ['apps/pragma/site/src/Page.tsx', 'apps/pragma', false],
    ['apps/pragma/site/src/copy.hook.ts', 'apps/pragma', false],
    ['apps/pragma/site/src/chip.variants.ts', 'apps/pragma', false],
    ['apps/pragma/domain/song.core.ts', 'apps/pragma', false],
    ['apps/pragma/cdk/lib/stack.ts', 'apps/pragma', false],
    ['apps/pragma/api/src/song/song.service.ts', 'apps/pragma', true],
    ['apps/pragma/api/src/__test/seed.service.ts', 'apps/pragma', true],
    ['packages/shared/http/fetch.adapter.ts', 'packages/shared', false],
    ['infra/cdk/src/api.ts', 'infra/cdk', false],
    ['infra/shared/lib/certs-stack.ts', 'infra/shared', false],
    ['scripts/quality/weak-points.ts', '.', false],
  ])('grades %s in %s, whatever its name says', (path, directory, needsDatabase) => {
    expect(planWiringRuns([path])).toEqual({
      runs: [{ directory, needsDatabase, files: [path] }],
      ungraded: [],
    });
  });

  it('runs the files of a workspace together, and those of its API apart', () => {
    const files = [
      'apps/talos/site/src/a.ts',
      'apps/talos/api/src/b.ts',
      'apps/talos/domain/c.ts',
      'apps/pragma/site/src/d.ts',
    ];

    expect(planWiringRuns(files).runs).toEqual([
      { directory: 'apps/talos', needsDatabase: false, files: [files[0], files[2]] },
      { directory: 'apps/talos', needsDatabase: true, files: [files[1]] },
      { directory: 'apps/pragma', needsDatabase: false, files: [files[3]] },
    ]);
  });

  it.each([
    ['scripts/deploy.sh', 'not TypeScript'],
    ['apps/talos/site/src/styles/tokens.css', 'not TypeScript'],
    ['apps/talos/api/src/database/migrations/0001.sql', 'not TypeScript'],
    ['.github/workflows/ci.yml', 'not TypeScript'],
    ['docs/diagram.yaml', 'not TypeScript'],
    ['apps/talos/site/public/app.webmanifest', 'not TypeScript'],
    ['apps/talos/site/src/i18n/fr.json', 'not TypeScript'],
    ['apps/talos/site/index.html', 'not TypeScript'],
    ['scripts/read.py', 'not TypeScript'],
    ['lint-rules/index.js', 'not TypeScript'],
    ['lint-rules/a.jsx', 'not TypeScript'],
    ['lint-rules/a.mjs', 'not TypeScript'],
    ['lint-rules/a.cjs', 'not TypeScript'],
    ['apps/talos/vite.config.ts', 'read by a tool, and by no test'],
    ['apps/talos/site/src/globals.d.ts', 'read by a tool, and by no test'],
    ['.claude/skills/dantotsu/scripts/list.ts', 'in no workspace with tests'],
    ['tools/apps/talos/a.ts', 'in no workspace with tests'],
    ['tools/scripts/a.ts', 'in no workspace with tests'],
  ])('names %s as not graded, because it is %s', (path, reason) => {
    expect(planWiringRuns([path])).toEqual({ runs: [], ungraded: [{ path, reason }] });
  });

  it.each([
    'docs/standards/10-testing.md',
    'docs/pictures/a.json.png',
    'apps/talos/site/src/Page.test.tsx',
    'apps/talos/test/fixtures.ts',
    'apps/archipel/browser/board-size.ts',
  ])('says nothing of %s, which is no code or only serves a test', (path) => {
    expect(planWiringRuns([path])).toEqual({ runs: [], ungraded: [] });
  });
});
