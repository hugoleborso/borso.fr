import { numberLines } from './lines.utils.ts';
import { defineGate, type Finding, judgeFindings, NOT_JUDGED } from './runner.core.ts';

const PIPEFAIL = /^\s*set -[a-z]*o pipefail/mu;
const RACY_PIPELINE =
  /(?:find|git ls-files)[^|]*\|\s*head\b|\|\s*grep\s+(?:-\S+\s+)*(?:-[a-zA-Z]*q|--quiet|--silent)/u;

function listRacyStatements(script: string): Finding[] {
  const findings: Finding[] = [];
  let joined = '';
  let start = 1;
  for (const { line, text } of numberLines(script)) {
    if (joined === '') start = line;
    joined += text.replace(/\\$/u, '');
    if (text.endsWith('\\')) continue;
    const statement = joined.trimStart();
    joined = '';
    if (statement.startsWith('#') || !RACY_PIPELINE.test(statement)) continue;
    findings.push({
      line: start,
      why: `pipes into a reader that stops early: ${statement}`,
    });
  }
  return findings;
}

export const gate = defineGate({
  judgedOn: 'tree',
  scope: /(?:\.sh$|^. \.husky\/)/u,
  subjects: ({ list }) => list(/(?:\.sh$|^\.husky\/)/u).map((at) => ({ at })),
  isTouched: ({ at }, { paths }) => paths.has(at),
  judge: ({ at }, { read }) => {
    const script = read(at);
    return PIPEFAIL.test(script) ? judgeFindings(listRacyStatements(script)) : NOT_JUDGED;
  },
  advice:
    'Under `set -o pipefail` the writer is cut before its end, so a match answers no once the text is longer than the pipe. Use `grep -q … <<<"$text"`, or `find … -print -quit` for a walk. See docs/dantotsus/the-change-to-stryker-that-graded-nothing.md.',
});
