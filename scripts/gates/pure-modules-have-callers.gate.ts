import type { Repository } from './repository.types.ts';
import { defineGate, HOLDS, refuseAs, type Subject } from './runner.core.ts';

const MODULE = /^(?:apps\/.+\.(?:core|utils)|infra\/.+\.utils)\.ts$/u;
const SOURCE = /^(?:apps\/.+\.tsx?|infra\/.+\.ts)$/u;
const TEST_FILE = /\.test\.tsx?$/u;
const IMPORTED_MODULE = /\/([A-Za-z0-9_.-]+\.(?:core|utils))(?:\.js)?'/gu;

const CALLED_BY_A_TEST_ON_PURPOSE: readonly { readonly module: RegExp; readonly reason: string }[] =
  [
    {
      module:
        /^apps\/[^/]+\/(?:site\/src\/i18n\/i18n-parity|api\/src\/mcp\/tool-coverage)\.core\.ts$/u,
      reason:
        'asserts en/fr catalogue parity, or that every mounted route has an MCP tool or a written exclusion',
    },
    {
      module: /^apps\/last-loop-lepin\/api\/src\/runner\/runner\.core\.ts$/u,
      reason: 'validateRunnerDraft waits on the relay-format decision, see PR #46',
    },
    {
      module: /^apps\/last-loop-lepin\/site\/src\/lib\/request-position\.utils\.ts$/u,
      reason: 'the self-punch flow reads geolocation without it',
    },
  ];

interface PureModule extends Subject {
  readonly callers: readonly string[];
}

function mapCallers({ list, read }: Repository): ReadonlyMap<string, readonly string[]> {
  const imports = list(SOURCE)
    .filter((path) => !TEST_FILE.test(path))
    .flatMap((caller) =>
      [...read(caller).matchAll(IMPORTED_MODULE)].map(([, name = '']) => ({ caller, name })),
    );
  const byName = Map.groupBy(imports, ({ name }) => name);
  return new Map([...byName].map(([name, found]) => [name, found.map(({ caller }) => caller)]));
}

export const gate = defineGate<PureModule>({
  judgedOn: 'tree',
  scope: /^. (?:apps|infra)\/.*\.tsx?$/u,
  subjects: (repository) => {
    const callersByName = mapCallers(repository);
    return repository
      .list(MODULE)
      .map((at) => ({ at, callers: callersByName.get(at.replace(/^.*\/|\.ts$/gu, '')) ?? [] }));
  },
  judge: ({ at, callers }) => {
    const isTestOnly = CALLED_BY_A_TEST_ON_PURPOSE.some(({ module }) => module.test(at));
    return isTestOnly || callers.some((caller) => caller !== at)
      ? HOLDS
      : refuseAs('has no caller outside its own test');
  },
  advice:
    'A pure module reached only from its test scores 100% on coverage and mutation while running nowhere. Delete it, or call it. See docs/dantotsus/three-green-gates-on-code-that-ran-nowhere.md.',
});
