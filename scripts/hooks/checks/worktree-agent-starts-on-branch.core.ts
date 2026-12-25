// @FollowsBlueprint utils-pure-module
import { type Check, PASS, refuse } from '../check.core.ts';

const RULE = 'worktree-agent-starts-on-branch';

const GUARD_ADVICE = 'Run each git command alone on its line';

export const GUARD_RULE = `Claude Code's worktree guard reads the text of each Bash call and refuses one that mentions git beside anything else, such as a pipe, a loop, a heredoc or a second command. ${GUARD_ADVICE}, and put multi-step work in a script file you run with \`bash <file>\`.`;

const NAMED_RESET = /`git reset --hard ([^`\s]+)`/u;

export function describeBase(branch: string): string {
  return `Your worktree starts on main, not on this session's branch ${branch}. Before you read or change anything, run \`git reset --hard ${branch}\` in it. You then read the branch's files, and \`scripts/kaizen.sh log\` writes to that branch's log.`;
}

export const worktreeAgentStartsOnBranch: Check = {
  name: RULE,
  tools: /^(Agent|Task)$/u,
  run: (input, world) => {
    const { prompt, isolation, subagent_type: agentType } = input.tool_input ?? {};
    if (typeof prompt !== 'string' || isolation !== 'worktree') return PASS;
    const git = (...args: string[]) => world.run('git', ['-C', world.projectDirectory, ...args]);
    const branch = git('symbolic-ref', '--short', '-q', 'HEAD').stdout.trim();
    const base = NAMED_RESET.exec(prompt)?.[1] ?? null;
    const isValidator = String(agentType).endsWith('-validator');
    const status =
      isValidator && [null, branch].includes(base) ? git('status', '--porcelain').stdout : '';
    const unseen = status
      .split('\n')
      .filter((line) => line !== '' && !line.includes(' docs/kaizen/'));
    if (unseen.length > 0) {
      return refuse(RULE, 'a worktree agent would start without uncommitted changes', [
        `The agent's worktree is reset onto ${branch} and cannot see these changes. Commit them first, since a validator reviews only what is committed:`,
        ...unseen,
      ]);
    }
    const isOnBranch = !['', 'main'].includes(branch);
    const lines = [
      ...(isOnBranch && base === null ? [describeBase(branch)] : []),
      ...(prompt.includes(GUARD_ADVICE) ? [] : [GUARD_RULE]),
    ];
    if (lines.length === 0) return PASS;
    return refuse(RULE, 'a worktree brief lacks its base branch or the guard rule', [
      'A worktree agent starts on origin/main, and Claude Code refuses an Agent call whose input a hook changed. So append each line below to the prompt verbatim, without this tag:',
      ...lines,
    ]);
  },
};
