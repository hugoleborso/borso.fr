import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { openRepository } from './repository.adapter.ts';

const EVERY_FILE = /./u;
const folders: string[] = [];

function makeRepository() {
  const root = mkdtempSync(join(tmpdir(), 'repository-adapter-'));
  folders.push(root);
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
  const commit = (message: string): void => {
    git('add', '.');
    git('commit', '-q', '-m', message);
  };
  git('init', '-q', '-b', 'main');
  write('.gitignore', 'generated/\n');
  write('on-main.md', 'main\n');
  commit('root');
  git('update-ref', 'refs/remotes/origin/main', 'HEAD');
  git('checkout', '-q', '-b', 'claude/demo');
  return { root, git, write, commit, open: () => openRepository(root, { kind: 'commit' }) };
}

afterEach(() => {
  for (const folder of folders.splice(0)) rmSync(folder, { recursive: true });
});

describe('the files of a repository', () => {
  it('are the staged ones on a commit, and the ones git does not ignore in a checkout', () => {
    const { root, git, write, open } = makeRepository();
    write('gone.md', 'gone\n');
    write('édition.md', 'accent\n');
    git('add', '.');
    rmSync(join(root, 'gone.md'));
    write('new.md', 'new\n');
    write('generated/map.md', 'map\n');
    const repository = open();

    expect(repository.list(EVERY_FILE).toSorted()).toStrictEqual([
      '.gitignore',
      'gone.md',
      'on-main.md',
      'édition.md',
    ]);
    expect(
      openRepository(root, { kind: 'checkout' }).list(/^(?:new|gone|map)\.md$/u),
    ).toStrictEqual(['new.md']);
    expect(repository.has('new.md')).toBe(false);
    expect(repository.has('gone.md')).toBe(true);
    expect(repository.has('generated/map.md')).toBe(true);
    expect(repository.has('generated/none.md')).toBe(false);
    expect(openRepository(root, { kind: 'checkout' }).has('new.md')).toBe(true);
    expect(openRepository(root, { kind: 'checkout' }).has('gone.md')).toBe(false);
    expect(repository.ignores('generated/map.md')).toBe(true);
    expect(repository.ignores('new.md')).toBe(false);
  });

  it('has what is installed through a linked node_modules, which git does not call ignored', () => {
    const { root, write, open } = makeRepository();
    write('installed/.bin/tsx', 'tsx\n');
    symlinkSync(join(root, 'installed'), join(root, 'node_modules'));

    expect(open().has('node_modules/.bin')).toBe(true);
    expect(open().has('node_modules/.none')).toBe(false);
    expect(open().has('installed/.bin')).toBe(false);
  });

  it('has a folder of the index, however its path is written', () => {
    const { git, write, open } = makeRepository();
    write('docs/a/b/one.md', 'one\n');
    write('docs/a/b/two.md', 'two\n');
    git('add', '.');

    expect(open().has('docs/a/')).toBe(true);
    expect(open().has('scripts/../docs')).toBe(true);
    expect(open().has('docs/a/c')).toBe(false);
  });

  it('are read as they are staged on a commit, and from disk in a checkout', () => {
    const { root, git, write, open } = makeRepository();
    write('a.md', 'staged\n');
    write('gone.md', 'staged, then removed\n');
    git('add', '.');
    write('a.md', 'edited since\n');
    rmSync(join(root, 'gone.md'));

    expect(open().read('a.md')).toBe('staged\n');
    expect(open().read('gone.md')).toBe('staged, then removed\n');
    expect(open().read('on-main.md')).toBe('main\n');
    expect(openRepository(root, { kind: 'checkout' }).read('a.md')).toBe('edited since\n');
    expect(() => open().read('never-there.md')).toThrow('ENOENT');
  });
});

describe('what main holds', () => {
  it('tells a file of main from one the branch adds', () => {
    const { write, commit, open } = makeRepository();
    write('new.md', 'new\n');
    commit('new');

    expect(open().isOnMain('on-main.md')).toBe(true);
    expect(open().isOnMain('new.md')).toBe(false);
    expect(open().isAddedByBranch('on-main.md')).toBe(false);
    expect(open().isAddedByBranch('new.md')).toBe(true);
  });

  it('counts a file of the branch being merged as one of main', () => {
    const { git, write, commit, open } = makeRepository();
    git('checkout', '-q', '-b', 'other');
    write('theirs.md', 'theirs\n');
    commit('theirs');
    git('checkout', '-q', 'claude/demo');
    write('ours.md', 'ours\n');
    commit('ours');
    git('merge', '-q', '--no-commit', '--no-ff', 'other');

    expect(open().isOnMain('theirs.md')).toBe(true);
    expect(open().isOnMain('ours.md')).toBe(false);
  });

  it('holds nothing when main was never fetched', () => {
    const { git, open } = makeRepository();
    git('update-ref', '-d', 'refs/remotes/origin/main');

    expect(open().isOnMain('on-main.md')).toBe(false);
    expect(open().readBranch()).toStrictEqual({ name: 'claude/demo', hasShipped: false });
  });
});

describe('the staged change', () => {
  it('names each file with what happened to it', () => {
    const { git, write, commit, open } = makeRepository();
    write('moved.md', 'a text long enough for git to follow it\n');
    write('removed.md', 'removed\n');
    commit('files');
    write('added.md', 'added\n');
    write('on-main.md', 'edited\n');
    git('add', '.');
    git('mv', 'moved.md', 'renamed.md');
    git('rm', '-q', 'removed.md');

    expect(open().listChanges()).toStrictEqual([
      { kind: 'added', path: 'added.md' },
      { kind: 'edited', path: 'on-main.md' },
      { kind: 'removed', path: 'removed.md' },
      { kind: 'moved', path: 'renamed.md' },
    ]);
    expect(open().listTouchedLines()).toStrictEqual([
      'A added.md',
      'D moved.md',
      'M on-main.md',
      'D removed.md',
      'A renamed.md',
    ]);
  });
});

describe('the change of a branch', () => {
  it('holds what a commit added and a later one removed', () => {
    const { root, git, write, commit } = makeRepository();
    write('kept.md', 'kept\n');
    write('passing.png', 'png');
    commit('add');
    git('rm', '-q', 'passing.png');
    git('commit', '-q', '-m', 'remove');
    const repository = openRepository(root, { kind: 'branch', base: 'origin/main' });

    expect(repository.listChanges()).toStrictEqual([
      { kind: 'added', path: 'kept.md' },
      { kind: 'added', path: 'passing.png' },
    ]);
  });

  it('is refused when the base is not there', () => {
    const { root } = makeRepository();
    const repository = openRepository(root, { kind: 'branch', base: 'origin/gone' });

    expect(() => repository.listChanges()).toThrow('git merge-base origin/gone HEAD failed');
  });
});

describe('the branch', () => {
  it('has shipped once main moved past its last commit, and not while it sits on main', () => {
    const { git, write, commit, open } = makeRepository();

    expect(open().readBranch()).toStrictEqual({ name: 'claude/demo', hasShipped: false });

    write('a.md', 'a\n');
    commit('a');

    expect(open().readBranch().hasShipped).toBe(false);

    git('update-ref', 'refs/remotes/origin/main', 'HEAD');
    git('reset', '-q', '--hard', 'HEAD~1');

    expect(open().readBranch().hasShipped).toBe(true);
  });
});

describe('another program', () => {
  it('answers with its status and everything it printed', () => {
    const { open } = makeRepository();

    expect(open().run('sh', ['-c', 'echo out; echo err >&2; exit 3'])).toStrictEqual({
      status: 3,
      output: 'out\nerr\n',
    });
    expect(() => open().run('a-program-nobody-has', [])).toThrow('ENOENT');
  });
});
