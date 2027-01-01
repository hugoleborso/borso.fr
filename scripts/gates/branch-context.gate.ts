import { defineGate, HOLDS, NOT_JUDGED, refuseAs } from './runner.core.ts';

const AGENT_BRANCH = /^claude\//u;

export const gate = defineGate({
  judgedOn: 'session',
  scope: /^$/u,
  subjects: ({ readBranch }) => {
    const branch = readBranch();
    return [{ at: branch.name, branch }];
  },
  judge: ({ branch }) => {
    if (!AGENT_BRANCH.test(branch.name)) return NOT_JUDGED;
    return branch.hasShipped
      ? refuseAs('is fully merged into origin/main, so its pull request is probably closed')
      : HOLDS;
  },
  mayJudgeNone: 'the branch may be one no agent was given',
  advice:
    'Confirm with the user that this is the intended branch before you commit, or the commits land on a dead branch. If you restart it from main (git checkout -B <branch> origin/main), run `pnpm install` and `scripts/reports.sh index` again, because this session prepared the old tree. See docs/dantotsus/designated-branch-was-a-merged-pr-head.md.',
});
