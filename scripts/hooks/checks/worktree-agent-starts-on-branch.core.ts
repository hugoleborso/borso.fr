// @FollowsBlueprint utils-pure-module
import { type Check, PASS } from '../check.core.ts';

const ISOLATED_AGENT_TYPES = new Set(['technical-validator']);

export const GUARD_RULE =
  "\nClaude Code's worktree guard reads the text of each Bash call and refuses one that mentions git beside anything else, such as a pipe, a loop, a heredoc or a second command. Run each git command alone on its line, and put multi-step work in a script file you run with `bash <file>`.";

export function describeBase(branch: string, commit: string): string {
  return `\nYour worktree starts on main, not on this session's branch ${branch}. Before you read or change anything, run \`git reset --hard ${commit}\` in it. You then read the branch's files, and \`scripts/kaizen.sh log\` writes to your worktree's own branch.`;
}

export const worktreeAgentStartsOnBranch: Check = {
  name: 'worktree-agent-starts-on-branch',
  tools: /^(Agent|Task)$/u,
  run: (input, world) => {
    const toolInput = input.tool_input ?? {};
    const prompt = toolInput['prompt'];
    if (typeof prompt !== 'string') return PASS;
    const isForced = ISOLATED_AGENT_TYPES.has(String(toolInput['subagent_type']));
    if (!isForced && toolInput['isolation'] !== 'worktree') return PASS;
    const git = (...args: string[]) => world.run('git', ['-C', world.projectDirectory, ...args]);
    const branch = git('symbolic-ref', '--short', '-q', 'HEAD').stdout.trim();
    const commit = git('rev-parse', 'HEAD').stdout.trim();
    const requiresBase = !['', 'main'].includes(branch) && !prompt.includes(commit);
    const additions = [
      requiresBase ? describeBase(branch, commit) : '',
      prompt.includes(GUARD_RULE) ? '' : GUARD_RULE,
    ].join('');
    if (additions === '' && toolInput['isolation'] === 'worktree') return PASS;
    return {
      kind: 'rewrite',
      updatedInput: { ...toolInput, isolation: 'worktree', prompt: `${prompt}${additions}` },
      text: `[worktree-agent-starts-on-branch] The agent runs in its own worktree${requiresBase ? `, reset onto ${commit}` : ''}, and its brief says how the worktree guard reads a Bash call.`,
    };
  },
};
