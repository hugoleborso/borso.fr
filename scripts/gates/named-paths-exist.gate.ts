import { dirname } from 'node:path';
import { listFileMentions } from './lines.utils.ts';
import type { Repository } from './repository.types.ts';
import { defineGate, HOLDS, refuseAs, type Subject } from './runner.core.ts';

const TEST_FILE = /\.test\.(?:ts|tsx|js)$/u;

interface NamedPath extends Subject {
  readonly named: string;
  readonly verb: 'cites' | 'names' | 'calls';
  readonly candidates: readonly string[];
}

interface Surface {
  readonly files: RegExp;
  readonly mention: RegExp;
  readonly verb: NamedPath['verb'];
}

const SURFACES: readonly Surface[] = [
  {
    files: /^(?:scripts|\.husky|\.github)\//u,
    mention: /(docs\/[A-Za-z0-9/._-]+\.md)/gu,
    verb: 'cites',
  },
  {
    files:
      /^(?:CLAUDE\.md|\.claude\/(?!skills\/impeccable\/reference\/|agents\/impeccable-).+\.md)$/u,
    mention: /`((?:\.claude|scripts|apps|infra|docs|lint-rules)\/[A-Za-z0-9/._-]+)`/gu,
    verb: 'names',
  },
  {
    files: /^(?:scripts\/.+\.sh|\.husky\/.+|\.github\/.+|apps\/.+\/scripts\/.+\.sh)$/u,
    mention: /(?:^|[^A-Za-z0-9_./${}-]|\.\/)(scripts\/[A-Za-z0-9/._-]+\.(?:sh|ts|mjs|js|py))/gu,
    verb: 'calls',
  },
];

function listCandidates(caller: string, named: string, verb: Surface['verb']): string[] {
  if (verb !== 'calls') return [named];
  const application = /^apps\/[^/]+(?=\/.+\/)/u.exec(caller);
  return [
    named,
    `${dirname(caller)}/${named}`,
    ...(application === null ? [] : [`${application[0]}/${named}`]),
  ];
}

function listNamedPaths({ list, read }: Repository): NamedPath[] {
  return SURFACES.flatMap(({ files, mention, verb }) =>
    list(files)
      .filter((path) => !TEST_FILE.test(path))
      .flatMap((path) => listFileMentions(path, read(path), mention))
      .map(({ at, file, named }) => ({
        at,
        named,
        verb,
        candidates: listCandidates(file, named, verb),
      })),
  );
}

export const gate = defineGate<NamedPath>({
  judgedOn: 'tree',
  scope: /^. (?:scripts\/|\.husky\/|\.github\/|\.claude\/|CLAUDE\.md$)|^D |^. apps\/.+\/scripts\//u,
  subjects: listNamedPaths,
  judge: ({ named, verb, candidates }, { has, ignores }) => {
    if (candidates.some(has)) return HOLDS;
    const isGenerated = verb !== 'calls' && ignores(named);
    return isGenerated ? HOLDS : refuseAs(`${verb} ${named}, which is not there`);
  },
  advice:
    'A reader will open the path you name. Point it at what exists, or state the reason in prose and name nothing. A glob or a <placeholder> is not a path. See docs/dantotsus/the-link-checker-skipped-the-folder-it-was-trusted-for.md.',
});
