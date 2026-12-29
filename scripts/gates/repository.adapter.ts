import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Change, Repository } from './repository.types.ts';

export type RepositoryView =
  | { readonly kind: 'commit' }
  | { readonly kind: 'checkout' }
  | { readonly kind: 'branch'; readonly base: string };

const NUL = String.fromCodePoint(0);
const MAIN = 'origin/main';
const MERGED_BRANCH = 'MERGE_HEAD';
const LARGEST_OUTPUT_BYTES = 256 * 1024 * 1024;
const KIND_BY_STATUS: Readonly<Record<string, Change['kind']>> = {
  A: 'added',
  C: 'added',
  D: 'removed',
  R: 'moved',
};

function keepAnswer<Answer>(ask: () => Answer): () => Answer {
  let kept: { readonly answer: Answer } | null = null;
  return () => {
    kept ??= { answer: ask() };
    return kept.answer;
  };
}

function readChanges(nameStatus: string): Change[] {
  const words = nameStatus.split(NUL);
  const changes: Change[] = [];
  for (let index = 0; index + 1 < words.length; index += 2) {
    const status = words[index]?.trim() ?? '';
    const kind = KIND_BY_STATUS[status.charAt(0)] ?? 'edited';
    if (/^[RC]/u.test(status)) index += 1;
    changes.push({ kind, path: words[index + 1] ?? '' });
  }
  return changes;
}

export function openRepository(root: string, view: RepositoryView): Repository {
  const run = (command: string, commandArguments: readonly string[]) => {
    const { status, stdout, stderr, error } = spawnSync(command, commandArguments, {
      cwd: root,
      encoding: 'utf8',
      maxBuffer: LARGEST_OUTPUT_BYTES,
    });
    if (error !== undefined) throw error;
    return { status: status ?? 1, stdout, stderr };
  };
  const readGit = (...command: string[]): string => {
    const { status, stdout, stderr } = run('git', ['-c', 'core.quotePath=false', ...command]);
    if (status !== 0) throw new Error(`git ${command.join(' ')} failed: ${stderr.trim()}`);
    return stdout;
  };
  const findGit = (...command: string[]): string | null => {
    const { status, stdout } = run('git', command);
    return status === 0 ? stdout.trim() : null;
  };
  const listPaths = (...command: string[]): string[] =>
    readGit(...command)
      .split(NUL)
      .filter((path) => path !== '');
  const readTreeOf = (reference: string | null): ReadonlySet<string> =>
    reference === null ||
    findGit('rev-parse', '--verify', '--quiet', `${reference}^{commit}`) === null
      ? new Set()
      : new Set(listPaths('ls-tree', '-r', '-z', '--name-only', reference));

  const files = keepAnswer(() => {
    const removed = new Set(listPaths('ls-files', '-z', '--deleted'));
    const untracked =
      view.kind === 'checkout' ? listPaths('ls-files', '-z', '--others', '--exclude-standard') : [];
    return [...new Set([...listPaths('ls-files', '-z'), ...untracked])].filter(
      (path) => !removed.has(path),
    );
  });
  const main = keepAnswer(() => readTreeOf(MAIN));
  const merged = keepAnswer(() => readTreeOf(MERGED_BRANCH));
  const branchStart = keepAnswer(() => readTreeOf(findGit('merge-base', MAIN, 'HEAD')));
  const range = (base: string) => [readGit('merge-base', base, 'HEAD').trim(), 'HEAD'];

  return {
    list: (pattern) => files().filter((path) => pattern.test(path)),
    read: (path) => readFileSync(resolve(root, path), 'utf8'),
    readStaged: (path) =>
      findGit('cat-file', '-e', `:${path}`) === null
        ? readFileSync(resolve(root, path), 'utf8')
        : readGit('show', `:${path}`),
    has: (path) => existsSync(resolve(root, path)),
    ignores: (path) => run('git', ['check-ignore', '-q', path]).status === 0,
    isOnMain: (path) => main().has(path) || merged().has(path),
    isAddedByBranch: (path) => !main().has(path) && !branchStart().has(path),
    listChanges: () => {
      if (view.kind !== 'branch') {
        return readChanges(readGit('diff', '--cached', '--name-status', '-z'));
      }
      const overall = readChanges(readGit('diff', '--name-status', '-z', ...range(view.base)));
      const addedByCommits = readGit(
        'log',
        '--format=',
        '--name-only',
        '--diff-filter=A',
        `${view.base}..HEAD`,
      ).split('\n');
      const known = new Set(overall.filter(({ kind }) => kind === 'added').map(({ path }) => path));
      const addedThenGone = [...new Set(addedByCommits)].filter(
        (path) => path !== '' && !known.has(path),
      );
      return [...overall, ...addedThenGone.map((path): Change => ({ kind: 'added', path }))];
    },
    listTouchedLines: () => {
      const words = readGit('diff', '--cached', '--name-status', '--no-renames', '-z').split(NUL);
      return words.flatMap((path, index) =>
        index % 2 === 1 ? [`${words[index - 1] ?? ''} ${path}`] : [],
      );
    },
    readBranch: () => {
      const name = findGit('rev-parse', '--abbrev-ref', 'HEAD') ?? 'HEAD';
      const [head, shipped] = [findGit('rev-parse', 'HEAD'), findGit('rev-parse', MAIN)];
      const hasShipped =
        shipped !== null &&
        head !== shipped &&
        findGit('merge-base', '--is-ancestor', 'HEAD', MAIN) !== null;
      return { name, hasShipped };
    },
    run: (command, commandArguments) => {
      const { status, stdout, stderr } = run(command, commandArguments);
      return { status, output: `${stdout}${stderr}` };
    },
  };
}
