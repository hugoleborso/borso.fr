import { numberLines } from './lines.utils.ts';
import { defineGate, type Finding, judgeFindings, NOT_JUDGED } from './runner.core.ts';

const PIPEFAIL = /set -[a-z]*o pipefail/u;
const RACY_PIPELINE = /(?:find|git ls-files)[^|]*\|\s*(?:head|grep -q)/u;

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
      why: `pipes a directory walk into a consumer that stops early: ${statement}`,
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
    "Under `set -o pipefail` the walk's write error fails the script, and whether it happens is timing. Use `find … -print -quit`. See docs/dantotsus/the-gate-that-failed-on-a-broken-pipe.md.",
});
