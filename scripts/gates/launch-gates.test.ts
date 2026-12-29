import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { launchGates } from './launch-gates.ts';

const MIGRATION = 'apps/demo/api/src/database/migrations/0001_a.sql';
const REFUSED_SQL = 'ALTER TABLE "song" DROP COLUMN "key";\n';
const ACCEPTED_SQL = 'ALTER TABLE "song" ADD COLUMN "key" text;\n';
const COMPATIBILITY = 'migration-sql-dsql-compat';
const SCREENSHOT = 'docs/features/demo/songs/validation/a.png';

const folders: string[] = [];

function makeFolder(): string {
  const folder = mkdtempSync(join(tmpdir(), 'launch-gates-'));
  folders.push(folder);
  return folder;
}

function makeRepository() {
  const root = makeFolder();
  const git = (...command: string[]): void => {
    execFileSync('git', ['-c', 'user.email=a@b.invalid', '-c', 'user.name=a', ...command], {
      cwd: root,
      stdio: 'pipe',
    });
  };
  const write = (path: string, text: string): void => {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  };
  const launch = (...words: string[]) => launchGates({ root, callerFolder: root, words });
  git('init', '-q', '-b', 'main');
  write('README.md', '# demo\n');
  git('add', '.');
  git('commit', '-q', '-m', 'root');
  return { root, git, write, launch };
}

afterEach(() => {
  for (const folder of folders.splice(0)) rmSync(folder, { recursive: true });
});

describe('launchGates on a commit', () => {
  it('runs the gates whose scope a staged path matches, on the staged files alone', async () => {
    const { git, write, launch } = makeRepository();
    write('package.json', '{ "scripts": { "knip": "6.33.0" } }\n');
    git('add', '.');
    git('commit', '-q', '-m', 'a version in place of a command');
    write('a.sh', 'true\n');
    git('add', '.');

    const { status, counts } = await launch('--staged');

    expect(status).toBe(0);
    expect(counts).toStrictEqual([
      '[no-null-bytes] 1 of 3 read, 1 hold',
      '[no-racy-pipelines] 1 read, 0 hold, 1 not judged',
    ]);
  });

  it('refuses a staged defect', async () => {
    const { git, write, launch } = makeRepository();
    write('package.json', '{ "scripts": { "knip": "6.33.0" } }\n');
    git('add', '.');

    const { status, refusals } = await launch('--staged');

    expect(status).toBe(1);
    expect(refusals.join('\n')).toContain('knip -> 6.33.0');
  });

  it('refuses a staged defect corrected on disk and not staged again', async () => {
    const { git, write, launch } = makeRepository();
    write('apps/demo/site/index.html', '<script src="/a.js"></script>\n');
    git('add', '.');
    write('apps/demo/site/index.html', '<script type="module" src="/a.js"></script>\n');

    const { status, refusals } = await launch('--staged', 'non-module-scripts');

    expect(status).toBe(1);
    expect(refusals.join('\n')).toContain('the script /a.js lacks type="module"');
  });

  it('reads the whole tree when the commit touches the code of a gate', async () => {
    const { git, write, launch } = makeRepository();
    write('package.json', '{ "scripts": { "knip": "6.33.0" } }\n');
    git('add', '.');
    git('commit', '-q', '-m', 'a version in place of a command');
    write('scripts/gates/package-scripts-are-commands.gate.ts', '');
    git('add', '.');

    const { status, refusals } = await launch('--staged');

    expect(status).toBe(1);
    expect(refusals.join('\n')).toContain('knip -> 6.33.0');
  });

  it('refuses a record deleted, and passes one moved', async () => {
    const { git, write, launch } = makeRepository();
    write('docs/features/demo/songs/validation/report.md', 'PASS, on every screen of the page\n');
    git('add', '.');
    git('commit', '-q', '-m', 'report');
    git('mv', 'docs/features/demo/songs', 'docs/features/demo/songbook');

    expect((await launch('dated-records-are-append-only')).refusals).toStrictEqual([]);

    git('rm', '-q', '-r', '--cached', 'docs/features/demo/songbook');

    expect((await launch('dated-records-are-append-only')).refusals.join('\n')).toContain(
      'songs/validation/report.md: a dated record was deleted',
    );
  });
});

describe('launchGates on a branch', () => {
  it('refuses a screenshot a branch commit added even after a later commit deleted it', async () => {
    const { git, write, launch } = makeRepository();
    git('checkout', '-q', '-b', 'feature');
    write(SCREENSHOT, 'png');
    git('add', '.');
    git('commit', '-q', '-m', 'add');
    git('rm', '-q', SCREENSHOT);
    git('commit', '-q', '-m', 'remove');

    const { status, refusals } = await launch('--since', 'main');

    expect(status).toBe(1);
    expect(refusals.join('\n')).toContain(`${SCREENSHOT}: an image or a recording`);
  });

  it('passes a screenshot main already held before the branch', async () => {
    const { git, write, launch } = makeRepository();
    write(SCREENSHOT, 'png');
    git('add', '.');
    git('commit', '-q', '-m', 'legacy');
    git('checkout', '-q', '-b', 'feature');
    write('docs/notes.md', 'notes\n');
    git('add', '.');
    git('commit', '-q', '-m', 'notes');

    expect(await launch('--since', 'main')).toStrictEqual({
      status: 0,
      counts: [
        '[dated-records-are-append-only] 1 read, 0 hold, 1 not judged',
        '[no-media-in-docs] 1 read, 1 hold',
      ],
      refusals: [],
    });
  });

  it('refuses a branch where git answers no change at all', async () => {
    const { launch } = makeRepository();

    expect((await launch('--since', 'main')).status).toBe(1);
  });
});

describe('launchGates on given paths', () => {
  it('reads a migration outside the repository, from the folder of the caller', async () => {
    const { root } = makeRepository();
    const callerFolder = makeFolder();
    writeFileSync(join(callerFolder, 'stub.sql'), REFUSED_SQL);
    const judge = (path: string) =>
      launchGates({ root, callerFolder, words: [COMPATIBILITY, path] });

    expect((await judge('stub.sql')).status).toBe(1);
    expect((await judge(join(callerFolder, 'stub.sql'))).status).toBe(1);

    writeFileSync(join(callerFolder, 'stub.sql'), ACCEPTED_SQL);

    expect(await judge('stub.sql')).toStrictEqual({
      status: 0,
      counts: [`[${COMPATIBILITY}] 1 read, 1 hold`],
      refusals: [],
    });
  });

  it('refuses a path that is not there', async () => {
    const { status, refusals } = await makeRepository().launch(COMPATIBILITY, 'gone.sql');

    expect(status).toBe(1);
    expect(refusals.join('\n')).toContain('UNREADABLE');
  });

  it.each([
    [['no-null-bytes', 'a.ts'], 'takes no path'],
    [['a-gate-that-is-gone'], 'not understood'],
    [[COMPATIBILITY, '--fast'], 'not understood'],
  ])('refuses the words %j', async (words, why) => {
    const { status, refusals } = await makeRepository().launch(...words);

    expect(status).toBe(2);
    expect(refusals[0]).toContain(why);
  });
});

describe('launchGates at session start', () => {
  it('names a branch that shipped, and never fails', async () => {
    const { git, write, launch } = makeRepository();
    git('checkout', '-q', '-b', 'claude/demo');
    write('a.txt', 'shipped\n');
    git('add', '.');
    git('commit', '-q', '-m', 'shipped');
    git('update-ref', 'refs/remotes/origin/main', 'HEAD');

    expect((await launch('branch-context')).refusals).toStrictEqual([]);

    git('reset', '-q', '--hard', 'HEAD~1');
    const { status, refusals } = await launch('branch-context');

    expect(status).toBe(0);
    expect(refusals[0]).toContain('claude/demo: is fully merged into origin/main');
  });
});

describe('launchGates on a checkout', () => {
  it('judges a page nobody staged yet', async () => {
    const { write, launch } = makeRepository();
    write('apps/demo/site/index.html', '<script src="/main.js"></script>\n');

    expect((await launch('non-module-scripts')).status).toBe(1);
  });

  it('reads a tracked migration deleted and not yet staged as gone', async () => {
    const { root, git, write, launch } = makeRepository();
    write(MIGRATION, REFUSED_SQL);
    write(MIGRATION.replace('0001', '0002'), ACCEPTED_SQL);
    git('add', '.');
    rmSync(join(root, MIGRATION));

    expect((await launch(COMPATIBILITY)).counts).toStrictEqual([
      `[${COMPATIBILITY}] 1 read, 1 hold`,
    ]);
  });
});
