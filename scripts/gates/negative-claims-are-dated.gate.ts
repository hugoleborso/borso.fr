import { numberLines, removeQuotedText } from './lines.utils.ts';
import { defineGate, HOLDS, judgeFindings } from './runner.core.ts';

const NEGATIVE_CLAIM =
  /does not work|doesn't work|is broken|cannot be used|not usable|never completed/iu;
const DATED = /Last verified: \d{4}-\d{2}-\d{2}/u;

export const gate = defineGate({
  judgedOn: 'tree',
  scope: /^. docs\/knowledge\//u,
  subjects: ({ list }) => list(/^docs\/knowledge\/[^/]+\.md$/u).map((at) => ({ at })),
  judge: ({ at }, { read }) => {
    const entry = read(at);
    if (DATED.test(entry)) return HOLDS;
    const claim = numberLines(entry).find(({ text }) =>
      NEGATIVE_CLAIM.test(removeQuotedText(text)),
    );
    if (claim === undefined) return HOLDS;
    const why = `says something does not work, with no date: ${claim.text.trim()}`;
    return judgeFindings([{ why, line: claim.line }]);
  },
  advice:
    'Add "Last verified: <YYYY-MM-DD> — <the command you ran and what it answered>". An undated "X is broken" steers every later agent away from X forever. See docs/dantotsus/two-audits-that-sent-no-touch-events.md.',
});
