// @FollowsBlueprint utils-pure-module
import { ADDED_SPEC_PATTERN, listBranchAddedFiles } from '../branch-files.core.ts';
import {
  type Check,
  type HookInput,
  type HookWorld,
  PASS,
  refuse,
  VALIDATORS,
} from '../check.core.ts';
import { readPullRequestCall } from '../pull-request-call.core.ts';

const FRAMING_SKILL_IN_TRANSCRIPT =
  /"skill": ?"(route|specification|feature-pipeline|after-task-kaizen)"|<command-name>\/(route|specification|feature-pipeline|after-task-kaizen)<\/command-name>/u;

const COMMAND_NAMING_A_MERGE = /"command": ?"(?:[^"\\]|\\.)*\/merge\b(?:[^"\\]|\\.)*"/gu;

function findLastMerge(transcript: string, world: HookWorld): number | undefined {
  return [...transcript.matchAll(COMMAND_NAMING_A_MERGE)].findLast(([input]) => {
    const call = { tool_name: 'Bash', tool_input: JSON.parse(`{${input}}`) };
    return readPullRequestCall(call, world)?.kind === 'merge';
  })?.index;
}

function isSubagentFramed(input: HookInput, world: HookWorld): boolean {
  if (!input.agent_id) return false;
  const folder = String(input.transcript_path).replace(/\.jsonl$/u, '/subagents');
  const search = world.run('find', [folder, '-name', `agent-${input.agent_id}.jsonl`]);
  return FRAMING_SKILL_IN_TRANSCRIPT.test(String(world.readText(search.stdout.trim())));
}

const CHANGED_PATH = /^.. (.+)$/mu;

function readChangedAppFile(world: HookWorld): string | null {
  const { stdout } = world.run('git', ['status', '--porcelain', '--', 'apps/']);
  return CHANGED_PATH.exec(stdout)?.[1] ?? null;
}

export const agentAfterRoute: Check = {
  name: 'agent-after-route',
  tools: /^(Bash|Write|Edit|MultiEdit)$/u,
  run: (input, world) => {
    const appFile = readChangedAppFile(world);
    if (appFile === null || VALIDATORS.has(String(input.agent_type))) return PASS;
    // Stryker disable next-line StringLiteral: equivalent mutant, an unreadable transcript stands in as text the framing pattern never matches, and Stryker's placeholder text matches it no more than the empty string does.
    const transcript = (input.transcript_path ? world.readText(input.transcript_path) : '') ?? '';
    if (isSubagentFramed(input, world)) return PASS;
    const lastMerge = findLastMerge(transcript, world);
    if (FRAMING_SKILL_IN_TRANSCRIPT.test(transcript.slice(lastMerge))) return PASS;
    if (lastMerge !== undefined) world.run('git', ['fetch', '-q', 'origin', 'main']);
    if (listBranchAddedFiles(world, ADDED_SPEC_PATTERN).length > 0) return PASS;
    return refuse('agent-after-route', `${appFile} changed before /route ran`, [
      'This session has not run /route, and its branch adds no spec.md.',
      'Size the work before the first change to an app: run /route. A one-file fix comes back Tier 0.',
      'A Tier 2 feature shows the operator mockups and a spec before any code.',
    ]);
  },
};
