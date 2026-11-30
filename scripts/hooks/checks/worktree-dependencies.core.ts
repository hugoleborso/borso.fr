// @FollowsBlueprint utils-pure-module
import { type Check, PASS } from '../check.core.ts';

export const AGENT_WORKTREE_ROOT = /^(.*\/\.claude\/worktrees\/[^/]+)(?:\/|$)/u;

export const worktreeDependencies: Check = {
  name: 'worktree-dependencies',
  tools: /^Bash$/u,
  run(input, world) {
    const root = AGENT_WORKTREE_ROOT.exec(String(input.cwd))?.[1];
    if (root === undefined) return PASS;
    const install = world.run('bash', [`${root}/scripts/ensure-installed.sh`, 'worktree']);
    const text = `${install.stdout}${install.stderr}`;
    return text === '' ? PASS : { kind: 'context', text };
  },
};
