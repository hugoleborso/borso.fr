// @FollowsBlueprint utils-pure-module
import { type Check, PASS, type Verdict, refuse } from '../check.core.ts';

const RULE = 'validation-runs-as-its-agent';
const VALIDATIONS = [
  { skill: 'technical-validation', validator: 'technical-validator' },
  { skill: 'visual-validation', validator: 'visual-validator' },
];

function refuseBriefThatValidates(prompt: string, agentType: string): Verdict {
  const validation = VALIDATIONS.find(({ skill }) =>
    new RegExp(String.raw`(^|[\s"'(\x60])/?${skill}(?![\w/-])`, 'u').test(prompt),
  );
  const isValidator = VALIDATIONS.some(({ validator }) => validator === agentType);
  if (validation === undefined || isValidator) return PASS;
  const { skill, validator } = validation;
  return refuse(RULE, `a brief hands /${skill} to a ${agentType} subagent, which cannot dispatch`, [
    `/${skill} dispatches the isolated ${validator} agent, and the subagent this brief starts has no Agent tool.`,
    'On PR #494 such a subagent reviewed its own fixes, and two of its four reports were not isolated.',
    `Run /${skill} here in the main session, or call Agent with subagent_type "${validator}".`,
    'A brief that only says the main session validates afterwards can say "validation" without naming the skill.',
  ]);
}

export const validationRunsAsItsAgent: Check = {
  name: RULE,
  tools: /^(Skill|Agent|Task)$/u,
  run(input) {
    if (input.tool_name !== 'Skill') {
      const prompt = input.tool_input?.['prompt'];
      const agentType = input.tool_input?.['subagent_type'] ?? 'general-purpose';
      return typeof prompt === 'string'
        ? refuseBriefThatValidates(prompt, String(agentType))
        : PASS;
    }
    const requested = input.tool_input?.['skill'];
    const validation = VALIDATIONS.find(({ skill }) => skill === requested);
    const isSubagent = input.agent_id !== undefined && input.agent_id !== '';
    if (validation === undefined || !isSubagent) return PASS;
    const { skill, validator } = validation;
    return refuse(
      RULE,
      `a subagent loaded /${skill}, which needs the Agent tool it does not have`,
      [
        `/${skill} dispatches the isolated ${validator} agent, and a subagent has no Agent tool.`,
        'Validating here would run the review in a context that is not isolated.',
        'Stop, and return status blocked with next.kind escalate and reason validator-needs-dispatch.',
        `The main session then calls Agent with subagent_type "${validator}" and the brief from .claude/skills/${skill}/template.md.`,
      ],
    );
  },
};
