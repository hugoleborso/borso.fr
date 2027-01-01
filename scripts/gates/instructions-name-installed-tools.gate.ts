import { readObject } from './json.utils.ts';
import { listFileMentions } from './lines.utils.ts';
import type { Repository } from './repository.types.ts';
import { declareUnreadable, defineGate, HOLDS, refuseAs } from './runner.core.ts';

const BIN_FOLDER = 'node_modules/.bin';
const TOOL_SURFACE = /^(?:\.claude|docs\/standards)\/.+\.(?:md|sh)$/u;
const WORKSPACE_SURFACE =
  /^(?:(?:\.claude|docs\/standards)\/.+|docs\/features\/.+\/(?:plan|spec)\/.+)\.(?:md|sh)$/u;
const VENDORED = /^\.claude\/skills\/impeccable\//u;
const TOOL = /(?:(?:pnpm exec|npx) +|node_modules\/\.bin\/)([a-z@][a-zA-Z0-9@/._-]*)/gu;
const WORKSPACE = /pnpm --filter +"?([^ "`]+)/gu;
const PLACEHOLDER = /[<$*]|\.{3}|^\.\//u;
const MANIFEST = /^(?:apps|infra|packages)\/.+\/package\.json$/u;

function listWorkspaceNames({ list, read }: Repository): string[] {
  return list(MANIFEST).map((manifest) => String(readObject(JSON.parse(read(manifest))).name));
}

export const gate = defineGate({
  judgedOn: 'tree',
  scope:
    /^. (?:\.claude\/|docs\/standards\/|docs\/features\/[^/]+\/[^/]+\/(?:plan|spec)\/).*\.(?:md|sh)$/u,
  subjects: (repository) => {
    const { list, read } = repository;
    const workspaces = listWorkspaceNames(repository);
    return [
      ...list(TOOL_SURFACE)
        .filter((path) => !VENDORED.test(path))
        .flatMap((path) => listFileMentions(path, read(path), TOOL))
        .map((mention) => ({ ...mention, workspaces: null })),
      ...list(WORKSPACE_SURFACE)
        .flatMap((path) => listFileMentions(path, read(path), WORKSPACE))
        .filter(({ named }) => !PLACEHOLDER.test(named))
        .map((mention) => ({ ...mention, workspaces })),
    ];
  },
  isTouched: ({ file }, { paths }) => paths.has(file),
  judge: ({ named, workspaces }, { has }) => {
    if (workspaces === null) {
      if (!has(BIN_FOLDER)) {
        return declareUnreadable(`${BIN_FOLDER} is absent, so nothing resolves. Run pnpm install`);
      }
      return has(`${BIN_FOLDER}/${named}`)
        ? HOLDS
        : refuseAs(`names \`${named}\`, which is not installed`);
    }
    const possibleNames = [named, `@borso-app/${named}`, `@borso/${named}`];
    return possibleNames.some((name) => workspaces.includes(name))
      ? HOLDS
      : refuseAs(`filters on \`${named}\`, which names no workspace among ${workspaces.join(' ')}`);
  },
  advice:
    'An agent runs what an instruction tells it. Install the tool, or name the one that replaced it. Naming a retired tool in prose is fine, because only invocations are read. See docs/dantotsus/the-skill-that-named-the-linter-the-repository-deleted.md.',
});
