import { declareUnreadable, defineGate, HOLDS, judgeFindings } from './runner.core.ts';

const READER = ['scripts/knowledge-triggers.py', 'check'];
const READ_ENTRIES = /\b[1-9]\d* knowledge entries, each with a trigger/u;

export const gate = defineGate({
  judgedOn: 'tree',
  scope: /^. (?:docs\/knowledge\/|scripts\/knowledge-triggers\.py$)/u,
  subjects: ({ list }) =>
    list(/^docs\/knowledge\/[^/]+\.md$/u).length > 0 ? [{ at: 'docs/knowledge/' }] : [],
  judge: (_folder, { run }) => {
    const { status, output } = run('python3', READER);
    if (status === 0) {
      return READ_ENTRIES.test(output) ? HOLDS : declareUnreadable(`it answered ${output.trim()}`);
    }
    if (output.trim() === '') return declareUnreadable(`${READER.join(' ')} exited ${status}`);
    return judgeFindings([{ why: output.trim() }]);
  },
  advice:
    'Every knowledge entry declares the moments it applies to, so a hook can put it in front of the agent then. See docs/adr/2026-10-10T0122-knowledge-is-delivered-by-trigger.md.',
});
