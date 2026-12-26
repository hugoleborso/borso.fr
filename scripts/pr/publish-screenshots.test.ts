import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

const PUBLISH = resolve(import.meta.dirname, 'publish-screenshots.sh');
const PRE_PUSH = resolve(import.meta.dirname, '..', '..', '.husky/pre-push');
const FOLDER = 'docs/features/talos/home/validation/visual-validation-2026-12-08-1016';
const ORPHAN = 'screenshots/claude/home';
const URL_BASE = `https://raw.githubusercontent.com/owner/repo/refs/heads/${ORPHAN}/${FOLDER}`;

const directories: string[] = [];

function scratch(prefix: string): string {
  const directory = mkdtempSync(join(tmpdir(), prefix));
  directories.push(directory);
  return directory;
}

const ENVIRONMENT = { ...process.env, GIT_CONFIG_GLOBAL: '/dev/null' };

function git(directory: string, ...command: string[]): string {
  return execFileSync('git', ['-c', 'user.email=a@b', '-c', 'user.name=a', ...command], {
    cwd: directory,
    env: ENVIRONMENT,
    encoding: 'utf8',
  }).trim();
}

function featureCheckout(): { checkout: string; remote: string } {
  const remote = join(scratch('publish-remote-'), 'owner', 'repo.git');
  execFileSync('git', ['init', '-q', '--bare', remote], { env: ENVIRONMENT });
  const checkout = scratch('publish-checkout-');
  git(checkout, 'init', '-q', '-b', 'main');
  git(checkout, 'remote', 'add', 'origin', remote);
  writeFileSync(join(checkout, 'README.md'), 'x');
  git(checkout, 'add', '.');
  git(checkout, 'commit', '-q', '-m', 'root');
  git(checkout, 'checkout', '-q', '-b', 'claude/home');
  return { checkout, remote };
}

interface Published {
  readonly status: number | null;
  readonly stdout: string;
  readonly stderr: string;
}

function publish(checkout: string, ...argumentsList: string[]): Published {
  return publishWith({}, checkout, ...argumentsList);
}

function publishWith(
  extraEnvironment: Readonly<Record<string, string>>,
  checkout: string,
  ...argumentsList: string[]
): Published {
  const result = spawnSync('bash', [PUBLISH, ...argumentsList], {
    cwd: checkout,
    env: {
      ...ENVIRONMENT,
      ...extraEnvironment,
      GIT_AUTHOR_NAME: 'a',
      GIT_AUTHOR_EMAIL: 'a@b',
      GIT_COMMITTER_NAME: 'a',
      GIT_COMMITTER_EMAIL: 'a@b',
    },
    encoding: 'utf8',
  });
  return { status: result.status, stdout: result.stdout, stderr: result.stderr };
}

const CALLS_FILE = 'calls.log';

function vendorTools(tools: Readonly<Record<'aws' | 'gh', string>>): {
  readonly environment: Readonly<Record<string, string>>;
  readonly readCalls: () => readonly string[];
} {
  const directory = scratch('publish-tools-');
  const calls = join(directory, CALLS_FILE);
  writeFileSync(calls, '');
  for (const [name, body] of Object.entries(tools)) {
    const tool = join(directory, name);
    writeFileSync(tool, `#!/usr/bin/env bash\necho "${name} $*" >> "${calls}"\n${body}\n`);
    chmodSync(tool, 0o755);
  }
  return {
    environment: { PATH: `${directory}:${process.env.PATH ?? ''}` },
    readCalls: () => readFileSync(calls, 'utf8').trim().split('\n'),
  };
}

const BUCKET = 'previews-bucket';
const AWS_THAT_UPLOADS = `[ "$1" = ssm ] && echo ${BUCKET}; exit 0`;
const AWS_THAT_REFUSES_THE_UPLOAD = `[ "$1" = ssm ] && echo ${BUCKET} && exit 0; exit 1`;
const STAMP = '2026-12-08-1016';
const CDN_URL = `https://screenshots-pr-512.preview.borso.fr/${STAMP}/`;

function pendingFolder(...names: string[]): string {
  const folder = join(scratch('publish-pending-'), '.pending-upload', STAMP);
  execFileSync('mkdir', ['-p', folder]);
  for (const name of names) writeFileSync(join(folder, name), name);
  return folder;
}

function image(name: string): string {
  const path = join(scratch('publish-image-'), name);
  writeFileSync(path, name);
  return path;
}

afterEach(() => {
  for (const directory of directories.splice(0))
    rmSync(directory, { recursive: true, force: true });
});

describe('publish-screenshots', () => {
  it('prints the folder URL on the orphan branch without pushing', () => {
    const { checkout, remote } = featureCheckout();

    const result = publish(checkout, '--url', FOLDER);

    expect(result.stdout).toBe(`${URL_BASE}/\n`);
    expect(git(remote, 'branch', '--list')).toBe('');
  });

  it('pushes the files to an orphan branch that shares no commit with the feature branch', () => {
    const { checkout, remote } = featureCheckout();

    const result = publish(checkout, FOLDER, image('a.png'));

    expect(result.stdout).toBe(`${URL_BASE}/a.png\n`);
    expect(git(remote, 'ls-tree', '-r', '--name-only', ORPHAN)).toBe(`${FOLDER}/a.png`);
    expect(git(remote, 'rev-list', '--count', ORPHAN)).toBe('1');
    expect(git(checkout, 'status', '--porcelain')).toBe('');
    expect(git(checkout, 'branch', '--show-current')).toBe('claude/home');
  });

  it('adds a second run on top of the first and keeps both', () => {
    const { checkout, remote } = featureCheckout();
    publish(checkout, FOLDER, image('a.png'));

    publish(checkout, `${FOLDER}-2`, image('b.png'));

    expect(git(remote, 'ls-tree', '-r', '--name-only', ORPHAN).split('\n')).toEqual([
      `${FOLDER}-2/b.png`,
      `${FOLDER}/a.png`,
    ]);
    expect(git(remote, 'show', `${ORPHAN}:${FOLDER}-2/b.png`)).toBe('b.png');
  });

  it('keeps the folder a file has inside its pending run, since every row names its shots after the sizes', () => {
    const { checkout, remote } = featureCheckout();
    const run = join(scratch('publish-run-'), '.pending-upload', STAMP);
    execFileSync('mkdir', ['-p', join(run, 'I1'), join(run, 'I2')]);
    for (const row of ['I1', 'I2']) writeFileSync(join(run, row, '375x553.png'), row);

    const result = publish(
      checkout,
      FOLDER,
      join(run, 'I1', '375x553.png'),
      join(run, 'I2', '375x553.png'),
    );

    expect(result.stdout).toBe(`${URL_BASE}/I1/375x553.png\n${URL_BASE}/I2/375x553.png\n`);
    expect(git(remote, 'show', `${ORPHAN}:${FOLDER}/I2/375x553.png`)).toBe('I2');
  });

  it('keeps that folder when the pending run is named from beside it, with no folder before', () => {
    const { checkout, remote } = featureCheckout();
    const run = join('.pending-upload', STAMP);
    for (const row of ['I1', 'I2']) {
      execFileSync('mkdir', ['-p', join(checkout, run, row)]);
      writeFileSync(join(checkout, run, row, '375x553.png'), row);
    }

    publish(checkout, FOLDER, join(run, 'I1', '375x553.png'), join(run, 'I2', '375x553.png'));

    expect(git(remote, 'ls-tree', '-r', '--name-only', ORPHAN)).toBe(
      `${FOLDER}/I1/375x553.png\n${FOLDER}/I2/375x553.png`,
    );
  });

  it('refuses two files that would publish under one name, and pushes neither', () => {
    const { checkout, remote } = featureCheckout();

    const result = publish(checkout, FOLDER, image('375x553.png'), image('375x553.png'));

    expect(result.status).toBe(2);
    expect(result.stderr).toContain('two files would publish as 375x553.png');
    expect(git(remote, 'branch', '--list', ORPHAN)).toBe('');
  });

  it('refuses to run from main, so no screenshot branch is named after it', () => {
    const { checkout } = featureCheckout();
    git(checkout, 'checkout', '-q', 'main');

    expect(publish(checkout, FOLDER, image('a.png')).status).toBe(2);
  });
});

describe('publish-screenshots --pr', () => {
  it('writes a page showing each image and recording, uploads the folder and asks for the comment', () => {
    const { checkout } = featureCheckout();
    const folder = pendingFolder('a.png', 'b.gif', 'c.webm', 'd.mp4', 'notes.txt');
    execFileSync('mkdir', [join(folder, 'row')]);
    writeFileSync(join(folder, 'row', 'e.png'), 'e');
    const tools = vendorTools({ aws: AWS_THAT_UPLOADS, gh: 'exit 0' });

    const result = publishWith(tools.environment, checkout, '--pr', '512', `${folder}/`);

    expect(result.status).toBe(0);
    expect(result.stdout).toBe(`${CDN_URL}\n`);
    expect(result.stderr).toContain('screenshots.yml will post the Screenshots comment');
    const page = readFileSync(join(folder, 'index.html'), 'utf8');
    expect(page).toContain(`<title>${STAMP}</title>`);
    expect(page.match(/<figure>.*?<\/figure>/gu)).toStrictEqual([
      '<figure><figcaption>a.png</figcaption><img src="a.png"></figure>',
      '<figure><figcaption>b.gif</figcaption><img src="b.gif"></figure>',
      '<figure><figcaption>c.webm</figcaption><video src="c.webm" controls loop muted></video></figure>',
      '<figure><figcaption>d.mp4</figcaption><video src="d.mp4" controls loop muted></video></figure>',
      '<figure><figcaption>row/e.png</figcaption><img src="row/e.png"></figure>',
    ]);
    expect(tools.readCalls()).toStrictEqual([
      'aws ssm get-parameter --name /borso/shared/previews-bucket-name --query Parameter.Value --output text',
      `aws s3 cp ${folder} s3://${BUCKET}/screenshots/pr-512/${STAMP}/ --recursive --only-show-errors`,
      'gh api repos/owner/repo/actions/workflows/screenshots.yml/dispatches -X POST -f ref=main -f inputs[pr]=512',
    ]);
  });

  it('puts the folder on the orphan branch when the upload is refused, without asking for a comment', () => {
    const { checkout, remote } = featureCheckout();
    const tools = vendorTools({ aws: AWS_THAT_REFUSES_THE_UPLOAD, gh: 'exit 0' });

    const folder = pendingFolder('a.png');
    execFileSync('mkdir', [join(folder, 'row')]);
    writeFileSync(join(folder, 'row', 'e.png'), 'e');

    const result = publishWith(tools.environment, checkout, '--pr', '512', folder);

    expect(result.status).toBe(0);
    expect(result.stdout).toBe(`https://github.com/owner/repo/tree/${ORPHAN}/pr-512/${STAMP}\n`);
    expect(result.stderr).toContain('the CDN upload was refused');
    expect(git(remote, 'ls-tree', '-r', '--name-only', ORPHAN)).toBe(
      `pr-512/${STAMP}/a.png\npr-512/${STAMP}/row/e.png`,
    );
    expect(tools.readCalls().some((call) => call.startsWith('gh '))).toBe(false);
  });

  it('keeps each row of a refused folder that sits outside any pending run', () => {
    const { checkout, remote } = featureCheckout();
    const tools = vendorTools({ aws: AWS_THAT_REFUSES_THE_UPLOAD, gh: 'exit 0' });
    const folder = join(scratch('publish-plain-'), 'run');
    for (const row of ['I1', 'I2']) {
      execFileSync('mkdir', ['-p', join(folder, row)]);
      writeFileSync(join(folder, row, '375x553.png'), row);
    }

    const result = publishWith(tools.environment, checkout, '--pr', '512', folder);

    expect(result.status).toBe(0);
    expect(git(remote, 'ls-tree', '-r', '--name-only', ORPHAN)).toBe(
      'pr-512/run/I1/375x553.png\npr-512/run/I2/375x553.png',
    );
  });

  it('still prints the folder URL when the dispatch is refused, and says the comment is missing', () => {
    const { checkout } = featureCheckout();
    const tools = vendorTools({ aws: AWS_THAT_UPLOADS, gh: 'exit 1' });

    const result = publishWith(tools.environment, checkout, '--pr', '512', pendingFolder('a.png'));

    expect(result.status).toBe(0);
    expect(result.stdout).toBe(`${CDN_URL}\n`);
    expect(result.stderr).toContain('the dispatch of screenshots.yml was refused');
  });

  it('refuses a pull request number that is not one, and a folder that is not there', () => {
    const { checkout } = featureCheckout();
    const tools = vendorTools({ aws: AWS_THAT_UPLOADS, gh: 'exit 0' });

    expect(publishWith(tools.environment, checkout, '--pr', 'n', pendingFolder()).status).toBe(2);
    expect(publishWith(tools.environment, checkout, '--pr', '512', '/nowhere').status).toBe(2);
    expect(tools.readCalls()).toStrictEqual(['']);
  });
});

describe('publish-screenshots --help', () => {
  it('says why the script exists and exits 0, and leaves the forms to a call it cannot read', () => {
    const { checkout } = featureCheckout();

    const help = publish(checkout, '--help');
    const unreadable = publish(checkout);

    expect(help.status).toBe(0);
    expect(help.stdout).toContain('Why it exists.');
    expect(help.stdout).not.toContain('--pr');
    expect(unreadable.status).toBe(2);
    expect(unreadable.stderr).toContain('--pr <number> <pending-folder>');
  });
});

describe('the pre-push hook on a screenshots branch', () => {
  it('exits before any gate when every pushed ref is a screenshots/ branch', () => {
    const hook = readFileSync(PRE_PUSH, 'utf8');
    const zeros = '0'.repeat(40);
    const result = spawnSync('sh', ['-c', hook], {
      input: `abc1 ${'1'.repeat(40)} refs/heads/${ORPHAN} ${zeros}\n`,
      cwd: scratch('pre-push-'),
      encoding: 'utf8',
    });

    expect(result.status).toBe(0);
    expect(result.stdout).toContain('only screenshots/ branches pushed');
  });
});
