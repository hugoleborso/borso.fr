import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { posix, resolve } from 'node:path';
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

  const staged = keepAnswer(() => new Set(listPaths('ls-files', '-z')));
  const editedSinceStaged = keepAnswer(
    () => new Set(listPaths('diff', '--name-only', '--no-renames', '-z')),
  );
  const files = keepAnswer(() => {
    if (view.kind === 'commit') return [...staged()];
    const removed = new Set(listPaths('ls-files', '-z', '--deleted'));
    const untracked =
      view.kind === 'checkout' ? listPaths('ls-files', '-z', '--others', '--exclude-standard') : [];
    return [...new Set([...staged(), ...untracked])].filter((path) => !removed.has(path));
  });
  const main = keepAnswer(() => readTreeOf(MAIN));
  const merged = keepAnswer(() => readTreeOf(MERGED_BRANCH));
  const branchStart = keepAnswer(() => readTreeOf(findGit('merge-base', MAIN, 'HEAD')));
  const range = (base: string) => [readGit('merge-base', base, 'HEAD').trim(), 'HEAD'];

  const stagedFolders = keepAnswer(() => {
    const folders = new Set<string>();
    for (const path of staged()) {
      for (let end = path.lastIndexOf('/'); end > 0; end = path.lastIndexOf('/', end - 1)) {
        const folder = path.slice(0, end);
        if (folders.has(folder)) break;
        folders.add(folder);
      }
    }
    return folders;
  });
  const isStaged = (path: string): boolean => staged().has(path) || stagedFolders().has(path);
  const isIgnored = (path: string): boolean =>
    run('git', ['check-ignore', '-q', path]).status === 0;

  return {
    list: (pattern) => files().filter((path) => pattern.test(path)),
    read: (path) =>
      view.kind === 'commit' && editedSinceStaged().has(path)
        ? readGit('show', `:${path}`)
        : readFileSync(resolve(root, path), 'utf8'),
    has: (path) => {
      const isOnDisk = existsSync(resolve(root, path));
      if (view.kind !== 'commit') return isOnDisk;
      const isInstalled = path.split('/').includes('node_modules');
      return (
        isStaged(posix.normalize(path).replace(/\/$/u, '')) ||
        (isOnDisk && (isInstalled || isIgnored(path)))
      );
    },
    ignores: isIgnored,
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
