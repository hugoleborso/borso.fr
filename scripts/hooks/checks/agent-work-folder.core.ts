// @FollowsBlueprint utils-pure-module
import { type Check, PASS, refuse } from '../check.core.ts';

const RULE = 'agent-work-folder';
const SCRATCHPAD_WORK_FOLDER =
  /\/tmp\/claude-[0-9]+\/[^/\s]+\/[^/\s]+\/scratchpad\/[A-Za-z0-9_][A-Za-z0-9._-]*/gu;
const LABELLED_PLACEHOLDER = /<scratchpad>\/\w/u;

export function listWorkFolders(prompt: string): string[] {
  return [...new Set(prompt.match(SCRATCHPAD_WORK_FOLDER))].toSorted();
}

export const agentWorkFolder: Check = {
  name: RULE,
  tools: /^(Agent|Task)$/u,
  run: (input, world) => {
    const prompt = input.tool_input?.['prompt'];
    if (typeof prompt !== 'string') return PASS;
    const folders = listWorkFolders(prompt);
    if (folders.length > 0) world.run('mkdir', ['-p', ...folders]);
    const isValidator = String(input.tool_input?.['subagent_type']).endsWith('-validator');
    if (!isValidator || folders.length > 0 || LABELLED_PLACEHOLDER.test(prompt)) return PASS;
    return refuse(RULE, 'a validator brief names no work folder of its own', [
      'Validators share the scratchpad. On PR #558 seven reports of theirs read a core.log another validator had written.',
      'Add the work_dir line of the skill template: your scratchpad, then a label no other agent has, such as technical-pragma-<stamp>.',
    ]);
  },
};
