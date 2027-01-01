import { defineGate, type Finding, judgeFindings, NOT_JUDGED, refuseAs } from './runner.core.ts';

const FIRST_CHECKED_MINUTE = '2026-11-03T1438';
const RECORD_MINUTE = /^docs\/adr\/(\d{4}-\d{2}-\d{2}T\d{4})-/u;
const LEFT_UNFILLED = /<!--|\{\{[a-z0-9]/u;

function listCriteriaFindings(record: string): Finding[] {
  const lines = record.split('\n');
  const criteria = lines.indexOf('## Criteria');
  const decision = lines.indexOf('## Decision');
  if (criteria === -1 || decision < criteria) {
    return [{ why: 'no ## Criteria section before ## Decision' }];
  }
  const hasRaisedBy = lines
    .slice(criteria, decision)
    .some((line) => line.includes('| Raised by |'));
  return [
    ...(LEFT_UNFILLED.test(record)
      ? [{ why: 'a template comment or a {{placeholder}} is left unfilled' }]
      : []),
    ...(hasRaisedBy ? [] : [{ why: 'the criteria table has no Raised by column' }]),
  ];
}

export const gate = defineGate({
  judgedOn: 'tree',
  scope: /^. docs\/adr\//u,
  subjects: ({ list }) => list(/^docs\/adr\/[0-9][^/]*\.md$/u).map((at) => ({ at })),
  judge: ({ at }, { read }) => {
    const minute = RECORD_MINUTE.exec(at)?.[1];
    if (minute === undefined) return refuseAs('no UTC minute in the filename dates this record');
    return minute < FIRST_CHECKED_MINUTE
      ? NOT_JUDGED
      : judgeFindings(listCriteriaFindings(read(at)));
  },
  advice: `Criteria come before the options, each with who raised it, in every ADR from ${FIRST_CHECKED_MINUTE}. Criteria written after the choice justify it and do not test it. See the Criteria section of docs/adr/template.md.`,
});
