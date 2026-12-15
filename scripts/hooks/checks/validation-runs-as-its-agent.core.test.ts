import { describe, expect, it } from 'vitest';
import { type HookInput, type HookWorld, PASS } from '../check.core.ts';
import { validationRunsAsItsAgent } from './validation-runs-as-its-agent.core.ts';

const WORLD: HookWorld = {
  projectDirectory: '/repository',
  readEnvironment: () => undefined,
  readText: () => null,
  run: () => ({ status: 0, stdout: '', stderr: '' }),
};

function buildInput(skill: unknown, agentId?: string): HookInput {
  return {
    hook_event_name: 'PreToolUse',
    tool_name: 'Skill',
    tool_input: { skill },
    ...(agentId === undefined ? {} : { agent_id: agentId }),
  };
}

// @FollowsBlueprint test-pure-unit
describe('validationRunsAsItsAgent', () => {
  it('answers Skill calls and the briefs of Agent and Task calls', () => {
    expect(validationRunsAsItsAgent.tools?.test('Skill')).toBe(true);
    expect(validationRunsAsItsAgent.tools?.test('Agent')).toBe(true);
    expect(validationRunsAsItsAgent.tools?.test('Task')).toBe(true);
    expect(validationRunsAsItsAgent.tools?.test('Bash')).toBe(false);
  });

  it('refuses a brief that hands /technical-validation to a subagent that is not its validator', () => {
    const input: HookInput = {
      hook_event_name: 'PreToolUse',
      tool_name: 'Agent',
      tool_input: { prompt: 'Fix round, then run /technical-validation on the spec.' },
    };
    expect(validationRunsAsItsAgent.run(input, WORLD)).toEqual({
      kind: 'refuse',
      rule: 'validation-runs-as-its-agent',
      summary:
        'a brief hands /technical-validation to a general-purpose subagent, which cannot dispatch',
      lines: [
        '[validation-runs-as-its-agent] /technical-validation dispatches the isolated technical-validator agent, and the subagent this brief starts has no Agent tool.',
        '[validation-runs-as-its-agent] On PR #494 such a subagent reviewed its own fixes, and two of its four reports were not isolated.',
        '[validation-runs-as-its-agent] Run /technical-validation here in the main session, or call Agent with subagent_type "technical-validator".',
        '[validation-runs-as-its-agent] A brief that only says the main session validates afterwards can say "validation" without naming the skill.',
      ],
    });
  });

  it('refuses a brief that names the skill without its slash, as on PR #493', () => {
    const input: HookInput = {
      hook_event_name: 'PreToolUse',
      tool_name: 'Agent',
      tool_input: { prompt: 'Then run the technical-validation skill on the branch.' },
    };
    expect(validationRunsAsItsAgent.run(input, WORLD)).toMatchObject({ kind: 'refuse' });
  });

  it('lets a brief through that only names the skill files or a report path', () => {
    const input: HookInput = {
      hook_event_name: 'PreToolUse',
      tool_name: 'Agent',
      tool_input: {
        prompt:
          'Edit .claude/skills/visual-validation/template.md and read validation/visual-validation-2026-12-15-1050.md.',
      },
    };
    expect(validationRunsAsItsAgent.run(input, WORLD)).toEqual({ kind: 'pass' });
  });

  it('lets a brief through that only says the main session validates afterwards', () => {
    const input: HookInput = {
      hook_event_name: 'PreToolUse',
      tool_name: 'Agent',
      tool_input: { prompt: 'Fix the findings; the main session runs validation afterwards.' },
    };
    expect(validationRunsAsItsAgent.run(input, WORLD)).toEqual({ kind: 'pass' });
  });

  it('names the subagent type and the visual validator for a /visual-validation brief', () => {
    const verdict = validationRunsAsItsAgent.run(
      {
        hook_event_name: 'PreToolUse',
        tool_name: 'Task',
        tool_input: { prompt: 'Then /visual-validation.', subagent_type: 'Explore' },
      },
      WORLD,
    );
    expect(verdict.kind === 'refuse' && verdict.summary).toBe(
      'a brief hands /visual-validation to a Explore subagent, which cannot dispatch',
    );
  });

  it.each([
    [
      'the validator itself',
      { prompt: 'Spec: /technical-validation', subagent_type: 'technical-validator' },
    ],
    ['a brief that names no validation skill', { prompt: 'Implement the plan, then stop.' }],
    ['a brief with no prompt text', { prompt: 3 }],
  ])('lets an Agent call through for %s', (_shape, toolInput) => {
    const input: HookInput = {
      hook_event_name: 'PreToolUse',
      tool_name: 'Agent',
      tool_input: toolInput,
    };
    expect(validationRunsAsItsAgent.run(input, WORLD)).toBe(PASS);
  });

  it('refuses /technical-validation in a subagent, which has no Agent tool to dispatch the isolated validator', () => {
    expect(
      validationRunsAsItsAgent.run(buildInput('technical-validation', 'agent-1'), WORLD),
    ).toEqual({
      kind: 'refuse',
      rule: 'validation-runs-as-its-agent',
      summary:
        'a subagent loaded /technical-validation, which needs the Agent tool it does not have',
      lines: [
        '[validation-runs-as-its-agent] /technical-validation dispatches the isolated technical-validator agent, and a subagent has no Agent tool.',
        '[validation-runs-as-its-agent] Validating here would run the review in a context that is not isolated.',
        '[validation-runs-as-its-agent] Stop, and return status blocked with next.kind escalate and reason validator-needs-dispatch.',
        '[validation-runs-as-its-agent] The main session then calls Agent with subagent_type "technical-validator" and the brief from .claude/skills/technical-validation/template.md.',
      ],
    });
  });

  it('names the visual validator for /visual-validation', () => {
    const verdict = validationRunsAsItsAgent.run(buildInput('visual-validation', 'agent-1'), WORLD);

    expect(verdict.kind === 'refuse' && verdict.lines.at(-1)).toBe(
      '[validation-runs-as-its-agent] The main session then calls Agent with subagent_type "visual-validator" and the brief from .claude/skills/visual-validation/template.md.',
    );
  });

  it.each([
    ['the main session, where agent_id is absent', 'technical-validation', undefined],
    ['an empty agent_id', 'visual-validation', ''],
    ['another skill in a subagent', 'open-pr', 'agent-1'],
    ['a skill name that is not text', 7, 'agent-1'],
  ])('lets %s through', (_shape, skill, agentId) => {
    expect(validationRunsAsItsAgent.run(buildInput(skill, agentId), WORLD)).toBe(PASS);
  });

  it('lets an Agent call with no input through', () => {
    const input: HookInput = { hook_event_name: 'PreToolUse', tool_name: 'Agent' };
    expect(validationRunsAsItsAgent.run(input, WORLD)).toBe(PASS);
  });

  it('lets a call with no input through', () => {
    expect(
      validationRunsAsItsAgent.run(
        { hook_event_name: 'PreToolUse', tool_name: 'Skill', agent_id: 'agent-1' },
        WORLD,
      ),
    ).toBe(PASS);
  });
});
