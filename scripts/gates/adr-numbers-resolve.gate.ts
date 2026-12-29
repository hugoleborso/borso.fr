import { defineGate, HOLDS, refuseAs } from './runner.core.ts';

const MINUTE = String.raw`\d{4}-\d{2}-\d{2}T\d{4}`;
const RECORD_NAME = new RegExp(`^docs/adr/(${MINUTE})-`, 'u');
const RECORD_HEADING = new RegExp(`^# ADR-(${MINUTE}): `, 'u');

export const gate = defineGate({
  judgedOn: 'tree',
  scope: /^. docs\/adr\//u,
  subjects: ({ list }) => list(/^docs\/adr\/[0-9][^/]*\.md$/u).map((at) => ({ at })),
  judge: ({ at }, { read }) => {
    const named = RECORD_NAME.exec(at)?.[1];
    if (named === undefined) {
      return refuseAs('the filename does not start with a UTC minute, YYYY-MM-DDTHHMM');
    }
    const heading = read(at).split('\n', 1)[0] ?? '';
    const stated = RECORD_HEADING.exec(heading)?.[1];
    if (stated === undefined) {
      return refuseAs(`the heading does not read # ADR-<id>: <title> but "${heading}"`);
    }
    return stated === named ? HOLDS : refuseAs(`the heading says ${stated}`);
  },
  advice:
    'An ADR is cited by number: the filename is what a citation resolves to, the heading is what a reader sees. After a renumber, fix the heading to match its file. See docs/dantotsus/an-adr-number-goes-to-whoever-writes-it-first.md.',
});
