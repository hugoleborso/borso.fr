// @FollowsBlueprint utils-pure-module
import { type Check, PASS } from '../check.core.ts';

export function describeBase(branch: string, commit: string): string {
  return `\nYour worktree starts on main, not on this session's branch ${branch}. Before you read or change anything, run \`git reset --hard ${commit}\` in it. You then read the branch's files, and \`scripts/kaizen.sh log\` writes to your worktree's own branch.`;
}

export const worktreeAgentStartsOnBranch: Check = {
  name: 'worktree-agent-starts-on-branch',
  tools: /^(Agent|Task)$/u,
  run: (input, world) => {
    const prompt = input.tool_input?.['prompt'];
    if (input.tool_input?.['isolation'] !== 'worktree' || typeof prompt !== 'string') return PASS;
    const git = (...args: string[]) => world.run('git', ['-C', world.projectDirectory, ...args]);
    const branch = git('symbolic-ref', '--short', '-q', 'HEAD').stdout.trim();
    const commit = git('rev-parse', 'HEAD').stdout.trim();
    if (['', 'main'].includes(branch) || commit === '' || prompt.includes(commit)) return PASS;
    return {
      kind: 'rewrite',
      updatedInput: { ...input.tool_input, prompt: `${prompt}\n${describeBase(branch, commit)}` },
      text: `[worktree-agent-starts-on-branch] The brief now tells the agent to reset its worktree onto ${commit}.`,
    };
  },
};
