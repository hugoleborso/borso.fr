// @FollowsBlueprint utils-pure-module
import { type Check, PASS, refuse } from '../check.core.ts';

const RULE = 'worktree-agent-starts-on-branch';

export const GUARD_RULE =
  "Claude Code's worktree guard reads the text of each Bash call and refuses one that mentions git beside anything else, such as a pipe, a loop, a heredoc or a second command. Run each git command alone on its line, and put multi-step work in a script file you run with `bash <file>`.";

export function describeBase(branch: string): string {
  return `Your worktree starts on main, not on this session's branch ${branch}. Before you read or change anything, run \`git reset --hard ${branch}\` in it. You then read the branch's files, and \`scripts/kaizen.sh log\` writes to that branch's log in the main checkout.`;
}

function listUncommitted(status: string): string[] {
  return status.split('\n').filter((line) => line !== '' && !line.includes(' docs/kaizen/'));
}

export const worktreeAgentStartsOnBranch: Check = {
  name: RULE,
  tools: /^(Agent|Task)$/u,
  run: (input, world) => {
    const { prompt, isolation, subagent_type: agentType } = input.tool_input ?? {};
    if (typeof prompt !== 'string' || isolation !== 'worktree') return PASS;
    const git = (...args: string[]) => world.run('git', ['-C', world.projectDirectory, ...args]);
    const branch = git('symbolic-ref', '--short', '-q', 'HEAD').stdout.trim();
    const isValidator = String(agentType).endsWith('-validator');
    const unseen = isValidator ? listUncommitted(git('status', '--porcelain').stdout) : [];
    if (unseen.length > 0) {
      return refuse(RULE, 'a worktree agent would start without uncommitted changes', [
        `The agent's worktree is reset onto ${branch} and cannot see these changes. Commit them first, since a validator reviews only what is committed:`,
        ...unseen,
      ]);
    }
    const isOnBranch = !['', 'main'].includes(branch);
    const wanted = isOnBranch ? [describeBase(branch), GUARD_RULE] : [GUARD_RULE];
    const lines = wanted.filter((line) => !prompt.includes(line));
    if (lines.length === 0) return PASS;
    return refuse(RULE, 'a worktree brief lacks its base branch or the guard rule', [
      'A worktree agent starts on origin/main, and Claude Code refuses an Agent call whose input a hook changed. So append each line below to the prompt verbatim, without this tag:',
      ...lines,
    ]);
  },
};
