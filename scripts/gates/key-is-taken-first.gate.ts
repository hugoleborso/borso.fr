import { type KeyWrittenLast, listKeysWrittenLast } from './key-is-taken-first.core.ts';
import type { Repository } from './repository.types.ts';
import { defineGate, judgeFindings, type Subject } from './runner.core.ts';

const API_SOURCE = /^apps\/[^/]+\/api\/src\/.+\.ts$/u;
const NOT_SERVED = /\.test\.ts$|\/__test\//u;
const APPLICATION = /^apps\/[^/]+/u;

interface Api extends Subject {
  readonly writtenLast: readonly KeyWrittenLast[];
}

function listApis({ list, read }: Repository): Api[] {
  const sources = list(API_SOURCE).filter((path) => !NOT_SERVED.test(path));
  const byApplication = Map.groupBy(sources, (path) => APPLICATION.exec(path)?.[0] ?? path);
  return [...byApplication].map(([at, paths]) => ({
    at,
    writtenLast: listKeysWrittenLast(paths.map((path) => ({ path, text: read(path) }))),
  }));
}

export const gate = defineGate<Api>({
  judgedOn: 'tree',
  scope: /^. apps\/[^/]+\/api\/src\/.+\.ts$/u,
  subjects: listApis,
  isTouched: ({ at }, { paths }) => [...paths].some((path) => path.startsWith(`${at}/api/`)),
  judge: ({ writtenLast }) =>
    judgeFindings(
      writtenLast.map(({ path, line, functionName, table }) => ({
        why: `${path}:${String(line)} ${functionName} answers from the row of ${table}, and inserts that row after the work, so two sends of one key at once both do the work`,
      })),
    ),
  advice:
    'The row of a key reserves it before it holds an answer. Insert it as the first statement with onConflictDoNothing().returning(), do the work only when a row came back, then update the row with the answer. See docs/standards/04-backend-architecture.md.',
});
