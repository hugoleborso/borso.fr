// @FollowsBlueprint utils-pure-module
import { type Check, PASS, refuse } from '../check.core.ts';

const RULE = 'worktree-agent-starts-on-branch';

export const GUARD_RULE =
  "Claude Code's worktree guard reads the text of each Bash call and refuses one that mentions git beside anything else, such as a pipe, a loop, a heredoc or a second command. Run each git command alone on its line, and put multi-step work in a script file you run with `bash <file>`.";

export function describeBase(branch: string, commit: string): string {
  return `Your worktree starts on main, not on this session's branch ${branch}. Before you read or change anything, run \`git reset --hard ${commit}\` in it. You then read the branch's files, and \`scripts/kaizen.sh log\` writes to that branch's log in the main checkout.`;
}

function listUncommitted(status: string): string[] {
  return status.split('\n').filter((line) => line !== '' && !line.includes(' docs/kaizen/'));
}

export const worktreeAgentStartsOnBranch: Check = {
  name: RULE,
  tools: /^(Agent|Task)$/u,
  run: (input, world) => {
    const toolInput = input.tool_input ?? {};
    const prompt = toolInput['prompt'];
    if (typeof prompt !== 'string' || toolInput['isolation'] !== 'worktree') return PASS;
    const git = (...args: string[]) => world.run('git', ['-C', world.projectDirectory, ...args]);
    const branch = git('symbolic-ref', '--short', '-q', 'HEAD').stdout.trim();
    const commit = git('rev-parse', 'HEAD').stdout.trim();
    const isValidator = String(toolInput['subagent_type']).endsWith('-validator');
    const unseen = isValidator ? listUncommitted(git('status', '--porcelain').stdout) : [];
    if (unseen.length > 0) {
      return refuse(RULE, 'a worktree agent would start without uncommitted changes', [
        `The agent's worktree is reset onto ${commit} and cannot see these changes. Commit them first, since a validator reviews only what is committed:`,
        ...unseen,
      ]);
    }
    const base = describeBase(branch, commit);
    const requiresBase = !['', 'main'].includes(branch) && commit !== '' && !prompt.includes(base);
    const missing = [requiresBase && base, !prompt.includes(GUARD_RULE) && GUARD_RULE];
    const lines = missing.filter((line) => line !== false);
    if (lines.length === 0) return PASS;
    return refuse(RULE, 'a worktree brief lacks its base commit or the guard rule', [
      'A worktree agent starts on origin/main, and Claude Code refuses an Agent call whose input a hook changed.',
      'So the brief carries these lines itself. Append each one to the prompt verbatim, without this tag:',
      ...lines,
    ]);
  },
};
