// @FollowsBlueprint utils-pure-module
import { type Check, PASS, refuse, type Verdict, VALIDATORS } from '../check.core.ts';
import { READ_ONLY_AGENTS } from './agent-runs-in-worktree.core.ts';

const RULE = 'spec-brief-runs-a-skill';
const SPEC_PATH = /docs\/features\/[^/\s]+\/[^/\s]+\/spec\/spec\.md/u;
const PLAN_PATH = /docs\/features\/[^/\s]+\/[^/\s]+\/plan\/plan\.md/u;
const SKILL_NAMED =
  /\/(specification|technical-conception|feature-pipeline|after-task-kaizen|dantotsu|technical-validation|visual-validation)\b/u;
const BEHAVIOURS_WALK = /\bBehaviours\b/u;
const ADR_SCRIPT = /scripts\/adr\.sh\b/u;
const PLAN_WRITTEN_FIXED_OR_MERGED =
  /\/(technical-conception|after-task-kaizen|dantotsu)\b|\b(validation|review)[\w-]*\.md\b|\bgit merge /u;
const MOST_CHARACTERS_BESIDE_A_PLAN = 2200;

function refuseSecondPlan(length: number): Verdict {
  return refuse(RULE, 'a brief that builds from a plan is long enough to restate it', [
    `This brief builds from a plan and is ${length} characters long. The most is ${MOST_CHARACTERS_BESIDE_A_PLAN}.`,
    'The plan says what to build, and the agent follows the brief over it. One brief restated a slice and contradicted its plan on one line, and players saw eleven robot moves in 0.7 s.',
    'Write "Implement slice <name> of docs/features/<app>/<slug>/plan/plan.md, and nothing beyond it. Where the plan, the spec, this brief and the code disagree, stop on that point and report it."',
    'Add only what the plan cannot know: the goal, the setup, the folders other agents are writing, the hand-back, the work folder and the kaizen line.',
    'A detail the plan lacks goes into the plan, never into the brief.',
    'A fix round names the validation report it answers, and then has no limit.',
  ]);
}

export const specBriefRunsASkill: Check = {
  name: RULE,
  tools: /^(Agent|Task)$/u,
  run(input) {
    const prompt = String(input.tool_input?.['prompt']);
    const agentType = String(input.tool_input?.['subagent_type']);
    if (VALIDATORS.has(agentType)) return PASS;
    if (PLAN_PATH.test(prompt)) {
      const isBuildingFromPlan =
        !READ_ONLY_AGENTS.has(agentType) && !PLAN_WRITTEN_FIXED_OR_MERGED.test(prompt);
      const isTooLong = prompt.length > MOST_CHARACTERS_BESIDE_A_PLAN;
      return isBuildingFromPlan && isTooLong ? refuseSecondPlan(prompt.length) : PASS;
    }
    if (!SPEC_PATH.test(prompt) || agentType === 'Explore') return PASS;
    const walks = [SKILL_NAMED, BEHAVIOURS_WALK, ADR_SCRIPT];
    if (walks.some((walk) => walk.test(prompt))) return PASS;
    return refuse(RULE, 'a brief names a spec but not what to walk in it', [
      'This brief hands an agent a spec and tells it what to build in its own words.',
      'The agent follows the brief over the spec, so each restated detail is a second contract.',
      'PR #421 shipped two such details, and each cost a validation round.',
      'Name the plan beside it instead, docs/features/<app>/<slug>/plan/plan.md, or the skill that reads the spec, for example "/technical-conception docs/features/<app>/<slug>/spec/spec.md".',
      'A /route Tier 1 change has no plan. Its brief says "Walk the Behaviours of <spec path> in place of a plan, one test per behaviour that fails when the behaviour is false."',
      'The brief keeps the goal, the work folder and the kaizen line, and leaves behaviour to the spec and the plan.',
      'A brief that writes an ADR builds nothing from the spec. It names `scripts/adr.sh new <slug>`, which starts the file.',
    ]);
  },
};
