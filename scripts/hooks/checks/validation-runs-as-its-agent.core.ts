// @FollowsBlueprint utils-pure-module
import { dirname } from 'node:path';
import { type Check, type HookWorld, PASS, type Verdict, refuse } from '../check.core.ts';

const RULE = 'validation-runs-as-its-agent';
const VALIDATIONS = [
  { skill: 'technical-validation', validator: 'technical-validator' },
  { skill: 'visual-validation', validator: 'visual-validator' },
];

function refuseBriefThatValidates(prompt: string, agentType: string): Verdict {
  const validation = VALIDATIONS.find(({ skill }) =>
    new RegExp(String.raw`(^|[\s"'(\x60])/?${skill}(?![\w/-])`).test(prompt),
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

function refuseOtherTestData(prompt: string, folder: string, world: HookWorld): Verdict {
  const found = world.run('grep', ['-l', '^## Test data', '-r', folder]).stdout;
  const holders = found.split('\n').filter(Boolean).toSorted();
  const line = String(/test_data:.*/u.exec(prompt));
  if (holders.length === 0 || holders.some((holder) => line.includes(holder))) return PASS;
  return refuse(RULE, `a visual recheck in ${folder} does not name its test data`, [
    'The first run fixed the data every later run checks with. On PR #558 each run tried harder data than the last, and 123 reports followed.',
    `Add this line to the brief: test_data: ${String(holders[0])}`,
  ]);
}

function refuseSharedServer(prompt: string): Verdict | null {
  if (!/dev_url:/u.test(prompt)) return null;
  return refuse(RULE, 'a visual brief hands over a server that something else can change', [
    'On PR #582 validators sharing one server deleted each other’s rows, and an edit reloaded their pages.',
    'Replace the dev_url line with app: <folder under apps/>. The validator serves its own worktree.',
  ]);
}

function refuseUnboundedRecheck(prompt: string, world: HookWorld): Verdict {
  const reportPath = /report_path:\s*(\S+)/u.exec(prompt)?.[1];
  const rows = /rows_to_check:[ \t]*(\S+)/u.exec(prompt)?.[1] ?? 'all';
  if (reportPath === undefined) return PASS;
  const folder = dirname(reportPath);
  if (rows !== 'all') return refuseOtherTestData(prompt, folder, world);
  const reports = ['-maxdepth', '1', '-name', 'visual-validation-*.md'];
  if (world.run('find', [folder, ...reports]).stdout === '') return PASS;
  return refuse(RULE, `a full visual run is briefed into ${folder}, which holds a report`, [
    'A run after the first is a recheck. On PR #493, twelve full runs each walked 66 to 91 rows.',
    'Set rows_to_check to the FAIL and UNVERIFIABLE rows of the latest report, plus each row the change since it touched. Never ask the operator, who chose this on 2026-12-15.',
  ]);
}

export const validationRunsAsItsAgent: Check = {
  name: RULE,
  tools: /^(Skill|Agent|Task)$/u,
  run(input, world) {
    if (input.tool_name !== 'Skill') {
      const prompt = input.tool_input?.['prompt'];
      const agentType = input.tool_input?.['subagent_type'] ?? 'general-purpose';
      if (typeof prompt !== 'string') return PASS;
      return agentType === 'visual-validator'
        ? (refuseSharedServer(prompt) ?? refuseUnboundedRecheck(prompt, world))
        : refuseBriefThatValidates(prompt, String(agentType));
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
