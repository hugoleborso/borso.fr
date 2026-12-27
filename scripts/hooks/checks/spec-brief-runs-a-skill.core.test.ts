import { describe, expect, it } from 'vitest';
import { type HookInput, type HookWorld, PASS } from '../check.core.ts';
import { specBriefRunsASkill } from './spec-brief-runs-a-skill.core.ts';

const WORLD: HookWorld = {
  projectDirectory: '/repository',
  readEnvironment: () => undefined,
  readText: () => null,
  run: () => ({ status: 0, stdout: '', stderr: '' }),
};
const SPEC = 'docs/features/pragma/visitor-qr-code/spec/spec.md';
const PLAN = 'docs/features/pragma/visitor-qr-code/plan/plan.md';
const MOST_CHARACTERS = 2200;
const BRIEF_THAT_CHAINED_THE_ROBOTS = `Goal: a game of Archipel keeps moving without anyone babysitting it. Bots play their turns, a player who drops is replaced by an Amateur bot after a grace delay and takes the seat back on return, rush clocks and timers fire, and every mode's random outcomes are drawn by the server. Smallest change: slice G2 in \`apps/archipel/api/src/play/\` and its neighbours. Follow /implementation for docs/features/archipel/core-game/spec/spec.md and docs/features/archipel/core-game/plan/plan.md (slice G2 in the Slices table, the ADR docs/adr/2026-12-20T0958-archipel-clients-wake-the-server-at-deadlines.md, the risk register, and the spec row "Rules the plan had to settle").

What to build:
1. Outcome draws for every mode. Today the API draws classic outcomes only. Add: the rush roll (\`rush-rolled\` with dice, and with cities its event die and progress draws), the event die and progress card draws on a cities roll, hidden tile faces on a sea placement or ship move, every steal variant (pirate, levy cards if they draw), and anything else a reducer path requires in \`outcome\`. Find them all by reading where the domain calls \`requireOutcome\`. Hold it with one back-e2e game per mode driven through HTTP far enough to hit each draw, and a test that fails if a \`requireOutcome\` key has no drawer.
2. Deadlines the server fires on \`advance\` (clients wake the server, the server alone decides, and no recurring job exists): rush roll, build window, classic turn timer where the bot plays the turn at expiry as the spec default says, trade expiry, bot due, takeover. \`advance\` must be idempotent and safe under two phones calling at once (optimistic concurrency with \`retryOnConflictAbort\`, one applied and the other a no-op).
3. The bot driver: when the seat to act (or any seat owing a decision, or in rush any bot seat with something to do) is a bot, schedule a \`bot-due\` deadline about 2 s ahead as a named constant, and at expiry build that seat's view, call \`decideBotAction\`, and commit the action through the same path as a human action with actor bot. Chain bot moves within one request up to a bounded count, then leave the next deadline for the next wake. A game with only bots and no human connected does not advance, since the spec says it freezes with no human connected. A bot answers trade offers made to it. \`null\` from the bot means nothing to do.
4. Takeover: a human seat whose connections are all closed gets an absence. After the grace delay (30 s, a named constant) the seat is taken over by an Amateur bot (\`seat-taken-over\`), and the bot driver plays it. When the player reconnects, \`seat-resumed\` gives it back. Absences and connections are closed with a date and never deleted. Close the gap the previous slice noted: a 410 from the gateway closes the connection without opening an absence.
5. Quick reactions (the spec's "quick reactions only", spectators can react), spectators, rematch (same table, new game, same settings), host transfer when the host leaves the lobby or is absent. Read the spec rows and the D0 types and tables for each. Do not invent a chat.
6. Performance: \`listLegalActions\` costs about 1 to 2 ms per call and the state is rebuilt from the log on every request. Measure a request on a long game (700 records, sea board) locally and report the number. If it is over a few hundred milliseconds, read the snapshot instead of replaying the log, or cache within the request, and say what you did. State unknown production latencies as unknown.`;

function padTo(length: number, start: string): string {
  return start.padEnd(length, ' and more');
}

function buildInput(prompt: unknown, subagentType?: string): HookInput {
  return {
    hook_event_name: 'PreToolUse',
    tool_name: 'Agent',
    tool_input: { prompt, ...(subagentType === undefined ? {} : { subagent_type: subagentType }) },
  };
}

// @FollowsBlueprint test-pure-unit
describe('specBriefRunsASkill', () => {
  it('answers Agent and Task calls only', () => {
    expect(specBriefRunsASkill.tools?.test('Agent')).toBe(true);
    expect(specBriefRunsASkill.tools?.test('Task')).toBe(true);
    expect(specBriefRunsASkill.tools?.test('Skill')).toBe(false);
  });

  it.each([
    ['restates it instead of naming a skill', `Spec: ${SPEC}. Use className="w-full max-w-80".`],
    ['names a skill this repository deleted', `/implementation ${SPEC}`],
    ['names a plan outside docs/features', `Spec: ${SPEC}. Plan: notes/plan/plan.md.`],
    ['writes behaviours without naming the section', `Spec: ${SPEC}. Its behaviours: a w-80 cap.`],
    ['hides the section name inside a word', `Spec: ${SPEC}. See MisBehaviours and Behavioursome.`],
  ])('refuses a brief that names a spec and %s', (_shape, prompt) => {
    const verdict = specBriefRunsASkill.run(buildInput(prompt, 'general-purpose'), WORLD);

    expect(verdict).toEqual({
      kind: 'refuse',
      rule: 'spec-brief-runs-a-skill',
      summary: 'a brief names a spec but not what to walk in it',
      lines: [
        '[spec-brief-runs-a-skill] This brief hands an agent a spec and tells it what to build in its own words.',
        '[spec-brief-runs-a-skill] The agent follows the brief over the spec, so each restated detail is a second contract.',
        '[spec-brief-runs-a-skill] PR #421 shipped two such details, and each cost a validation round.',
        '[spec-brief-runs-a-skill] Name the plan beside it instead, docs/features/<app>/<slug>/plan/plan.md, or the skill that reads the spec, for example "/technical-conception docs/features/<app>/<slug>/spec/spec.md".',
        '[spec-brief-runs-a-skill] A /route Tier 1 change has no plan. Its brief says "Walk the Behaviours of <spec path> in place of a plan, one test per behaviour that fails when the behaviour is false."',
        '[spec-brief-runs-a-skill] The brief keeps the goal, the work folder and the kaizen line, and leaves behaviour to the spec and the plan.',
        '[spec-brief-runs-a-skill] A brief that writes an ADR builds nothing from the spec. It names `scripts/adr.sh new <slug>`, which starts the file.',
      ],
    });
  });

  it.each([
    ['a brief that runs /technical-conception', `/technical-conception ${SPEC}`, undefined],
    [
      'a brief that writes an ADR of the spec',
      `Start the ADR with scripts/adr.sh new keeps-a-token, from the decisions of ${SPEC}.`,
      'general-purpose',
    ],
    [
      'an implementer brief that names the plan',
      `Implement ${PLAN} for ${SPEC}.`,
      'general-purpose',
    ],
    [
      'a Tier 1 implementer brief that walks the Behaviours of a spec with no plan',
      `Walk the Behaviours of ${SPEC} in place of a plan, one test per behaviour that fails when the behaviour is false.`,
      'general-purpose',
    ],
    ['a brief that runs /dantotsu', `/dantotsu on ${SPEC}`, 'general-purpose'],
    ['the technical validator', `spec_path: ${SPEC}`, 'technical-validator'],
    ['the visual validator', `spec_path: ${SPEC}`, 'visual-validator'],
    ['a search agent, which reads the spec and builds nothing', `Read ${SPEC} whole.`, 'Explore'],
    ['a brief that names no spec', 'Fix the tests the report names.', 'general-purpose'],
    ['a prompt that is not text', 7, undefined],
  ])('lets %s through', (_shape, prompt, subagentType) => {
    expect(specBriefRunsASkill.run(buildInput(prompt, subagentType), WORLD)).toBe(PASS);
  });

  it('refuses the brief that restated a slice and chained the robots against its plan', () => {
    const verdict = specBriefRunsASkill.run(
      buildInput(BRIEF_THAT_CHAINED_THE_ROBOTS, 'general-purpose'),
      WORLD,
    );

    expect(verdict).toEqual({
      kind: 'refuse',
      rule: 'spec-brief-runs-a-skill',
      summary: 'a brief that builds from a plan is long enough to restate it',
      lines: [
        `[spec-brief-runs-a-skill] This brief builds from a plan and is ${BRIEF_THAT_CHAINED_THE_ROBOTS.length} characters long. The most is 2200.`,
        '[spec-brief-runs-a-skill] The plan says what to build, and the agent follows the brief over it. One brief restated a slice and contradicted its plan on one line, and players saw eleven robot moves in 0.7 s.',
        '[spec-brief-runs-a-skill] Write "Implement slice <name> of docs/features/<app>/<slug>/plan/plan.md, and nothing beyond it. Where the plan, the spec, this brief and the code disagree, stop on that point and report it."',
        '[spec-brief-runs-a-skill] Add only what the plan cannot know: the goal, the setup, the folders other agents are writing, the hand-back, the work folder and the kaizen line.',
        '[spec-brief-runs-a-skill] A detail the plan lacks goes into the plan, never into the brief.',
        '[spec-brief-runs-a-skill] A fix round names the validation report it answers, and then has no limit.',
      ],
    });
  });

  it.each([
    ['names the plan and no spec', `Implement slice G2 of ${PLAN}.`],
    ['names a skill that reviews', `Implement ${PLAN}. /technical-validation comes after.`],
    ['walks the Behaviours too', `Implement ${PLAN}. Walk the Behaviours of ${SPEC}.`],
    ['speaks of a review without its file', `Implement ${PLAN} before the review.`],
  ])('refuses one character too many in a brief that %s', (_shape, start) => {
    const atLimit = buildInput(padTo(MOST_CHARACTERS, start), 'general-purpose');
    const overLimit = buildInput(padTo(MOST_CHARACTERS + 1, start), 'general-purpose');

    expect(specBriefRunsASkill.run(atLimit, WORLD)).toBe(PASS);
    expect(specBriefRunsASkill.run(overLimit, WORLD).kind).toBe('refuse');
  });

  it.each([
    [
      'a fix round that names its report',
      `${PLAN}, validation/technical-validation-01.md`,
      'general-purpose',
    ],
    ['a fix round that names a review', `${PLAN}, review-of-the-merge.md`, 'general-purpose'],
    ['the merge of two features', `${PLAN}. Run git merge origin/main.`, 'general-purpose'],
    ['the agent that writes the plan', `/technical-conception writes ${PLAN}`, 'general-purpose'],
    ['a dantotsu that cites the plan', `/dantotsu on ${PLAN}`, 'general-purpose'],
    ['a kaizen that cites the plan', `/after-task-kaizen on ${PLAN}`, 'general-purpose'],
    ['a search', `Find who decided ${PLAN}`, 'Explore'],
    ['a validator', `plan_path: ${PLAN}`, 'technical-validator'],
  ])('sets no limit on %s', (_shape, start, subagentType) => {
    const prompt = padTo(2 * MOST_CHARACTERS, start);

    expect(specBriefRunsASkill.run(buildInput(prompt, subagentType), WORLD)).toBe(PASS);
  });

  it('lets a call with no input through', () => {
    expect(
      specBriefRunsASkill.run({ hook_event_name: 'PreToolUse', tool_name: 'Agent' }, WORLD),
    ).toBe(PASS);
  });
});
