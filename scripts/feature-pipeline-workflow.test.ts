import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { describe, expect, it } from 'vitest';

type Answer = Readonly<Record<string, unknown>> | null | undefined;

interface Dispatch {
  readonly label: string;
  readonly prompt: string;
  readonly options: Readonly<Record<string, unknown>>;
}

interface Replay {
  readonly outcome: unknown;
  readonly dispatches: readonly Dispatch[];
  readonly labels: readonly string[];
  readonly phases: readonly string[];
}

type Workflow = (
  agent: (prompt: string, options: Readonly<Record<string, unknown>>) => Promise<unknown>,
  phase: (title: string) => void,
  log: (message: string) => void,
  args: unknown,
) => Promise<unknown>;

const SCRIPT_PATH = '.claude/workflows/feature-pipeline.js';
const SPEC = 'docs/features/pragma/sign-up/spec/spec.md';
const BODY_START = '\nconst input';
const source = readFileSync(SCRIPT_PATH, 'utf8');

interface WorkflowModule {
  readonly meta: unknown;
  readonly run: Workflow;
}

function isWorkflowModule(loaded: unknown): loaded is WorkflowModule {
  return typeof loaded === 'object' && loaded !== null && 'meta' in loaded && 'run' in loaded;
}

async function loadWorkflow(): Promise<WorkflowModule> {
  const bodyStart = source.indexOf(BODY_START);
  const modulePath = join(mkdtempSync(join(tmpdir(), 'feature-pipeline-')), 'workflow.mjs');
  writeFileSync(
    modulePath,
    `${source.slice(0, bodyStart)}\nexport async function run(agent, phase, log, args) {${source.slice(bodyStart)}}\n`,
  );
  const loaded: unknown = await import(pathToFileURL(modulePath).href);
  if (!isWorkflowModule(loaded)) throw new Error(`${SCRIPT_PATH} no longer opens with its meta`);
  return loaded;
}

const workflow = await loadWorkflow();

const START = {
  failingRuns: [],
  branch: 'claude/topic',
  headSha: 'h0',
  checkout: '/repository',
  runDir: 'docs/features/pragma/sign-up/runs/2026-12-13-1700-sign-up',
  stage: 'plan',
  slices: [],
  slicesDone: 0,
  adrIds: ['ADR-2026-12-01T0000'],
  blueprints: 'BLUEPRINTS AS PRINTED',
  isUiInScope: true,
  hasDesignBundle: true,
};

const DISAGREEING_LINES = [
  { command: 'sed -n 12p spec.md', output: 'a member signs up with an email' },
  { command: 'sed -n 40p plan.md', output: 'a member signs up with a phone number' },
];

function finish(extra: Readonly<Record<string, unknown>>): Answer {
  return { failingRuns: [], summary: 'finished', artifacts: [], ...extra };
}

function fail(report: string, extra: Readonly<Record<string, unknown>> = {}): Answer {
  return {
    summary: 'blocking findings',
    artifacts: [],
    sha: `after-${report}`,
    verdict: 'FAIL',
    report,
    disclosures: [],
    findings: [],
    failingRuns: [{ command: 'A01: POST /api/members', output: '500 instead of 201' }],
    ...extra,
  };
}

function answerByDefault(label: string, count: number): Answer {
  if (label === 'start') return START;
  if (label.startsWith('integrate')) {
    return finish({
      sha: `integrated-${String(count)}`,
      stamp: '2026-12-13-1700',
    });
  }
  if (label.startsWith('technical-conception'))
    return finish({ sha: 'planned', slices: ['one', 'two'] });
  if (label.startsWith('implementation')) return finish({ sha: `${label}-sha` });
  if (label.endsWith('-setup')) {
    return finish({
      app: 'pragma',
      reportPath: 'docs/features/pragma/sign-up/validation/visual-validation-2026-12-13-1701.md',
      evidenceDir: 'docs/features/pragma/sign-up/validation/.pending-upload/2026-12-13-1701',
      rowsToCheck: 'all',
      testData: 'round-0.md',
      failUrl: 'https://fail',
    });
  }
  if (label.endsWith('-record')) {
    return finish({
      sha: `${label}-sha`,
      verdict: 'PASS',
      report: `${label}.md`,
      disclosures: [],
      findings: [],
      failingRuns: [],
    });
  }
  if (label.startsWith('open-pr')) {
    return finish({ url: 'https://github.com/o/r/pull/1' });
  }
  return undefined;
}

async function replay(
  args: unknown,
  answers: Readonly<Record<string, Answer>> = {},
): Promise<Replay> {
  const dispatches: Dispatch[] = [];
  const phases: string[] = [];
  const outcome = await workflow.run(
    async (prompt, options) => {
      const label = String(options['label']);
      dispatches.push({ label, prompt, options });
      const answer = label in answers ? answers[label] : answerByDefault(label, dispatches.length);
      return await Promise.resolve(answer === undefined ? 'report path' : answer);
    },
    (title) => phases.push(title),
    () => undefined,
    args,
  );
  return { outcome, dispatches, labels: dispatches.map((dispatch) => dispatch.label), phases };
}

function find(run: Replay, label: string): Dispatch {
  const dispatch = run.dispatches.find((candidate) => candidate.label === label);
  if (dispatch === undefined) throw new Error(`no dispatch labelled ${label}`);
  return dispatch;
}

describe('the feature-pipeline workflow script', () => {
  it('opens with a literal meta and calls nothing the runtime refuses', () => {
    expect(source.startsWith('export const meta = {')).toBe(true);
    expect(source).not.toMatch(/Date\.now|Math\.random|new Date\(\)|require\(|^import /mu);
  });

  it('declares every phase it enters', async () => {
    const run = await replay(SPEC);

    expect(run.phases).toEqual([
      'Start',
      'Plan',
      'Implement',
      'Validate (technical)',
      'Validate (visual)',
      'Ship',
    ]);
    expect(workflow.meta).toMatchObject({
      name: 'feature-pipeline',
      phases: run.phases.map((title) => ({ title })),
    });
  });

  it('drives a spec from plan to a pull request that is ready, whatever a validator could not verify', async () => {
    const run = await replay(SPEC, {
      'visual-validation-01-record': finish({
        sha: 'visual',
        verdict: 'PASS_EXCEPT_UNVERIFIABLE',
        report: 'v.md',
        disclosures: ['row 3 unverifiable'],
        findings: [],
      }),
    });

    expect(run.outcome).toEqual({
      outcome: 'pr-opened',
      url: 'https://github.com/o/r/pull/1',
    });
    expect(run.labels).toEqual([
      'start',
      'technical-conception-01',
      'implementation-01',
      'implementation-02',
      'implementation-03',
      'integrate-01',
      'technical-validation-01',
      'technical-validation-01-record',
      'integrate-02',
      'visual-validation-01-setup',
      'visual-validation-01',
      'visual-validation-01-record',
      'integrate-03',
      'open-pr-01',
    ]);
    expect(find(run, 'open-pr-01').prompt).toContain('row 3 unverifiable');
    expect(find(run, 'open-pr-01').prompt).toContain('Open it ready for review');
    expect(find(run, 'open-pr-01').prompt).not.toContain('journal.md.jsonl');
  });

  it('tells a run still open from a merged one by its record against main, since no agent writes an outcome', async () => {
    const { prompt } = find(await replay(SPEC), 'start');

    expect(prompt).toContain(
      'runs/*/state.json exists and `git diff --quiet origin/main -- <that file>` exits 1, the run is not merged yet',
    );
    expect(prompt).not.toContain('outcome');
  });

  it('leaves the FAIL screenshots to the agent that opens the pull request, which writes no tracked file first', async () => {
    const run = await replay(SPEC);
    const recorder = find(run, 'visual-validation-01-record').prompt;
    expect(recorder).toContain('git status --porcelain -- docs/kaizen');
    const opener = find(run, 'open-pr-01').prompt;

    expect(recorder).toContain('Publish nothing: the agent that opens the pull request does');
    expect(recorder).not.toContain('step 6');
    expect(opener).toContain(
      'First run step 6 of .claude/skills/visual-validation/SKILL.md for each visual report of this feature whose FAIL rows cite a screenshot.',
    );
    expect(opener).toContain(
      'Write no tracked file before the create call, a friction line included',
    );
  });

  it('fixes the finding of a PASS before the next validation, and has the fix reviewed once', async () => {
    const run = await replay(SPEC, {
      'technical-validation-01-record': finish({
        sha: 'reviewed',
        verdict: 'PASS',
        report: 'round-1.md',
        disclosures: ['row 9 unverifiable in round 1'],
        findings: ['B03 a type written twice'],
        failingRuns: [],
      }),
    });

    expect(run.labels.slice(7)).toEqual([
      'technical-validation-01-record',
      'implementation-04',
      'integrate-02',
      'visual-validation-01-setup',
      'visual-validation-01',
      'visual-validation-01-record',
      'integrate-03',
      'technical-validation-02',
      'technical-validation-02-record',
      'integrate-04',
      'open-pr-01',
    ]);
    expect(find(run, 'implementation-04').prompt).toContain('each question of the report');
    expect(find(run, 'open-pr-01').prompt).toContain('- nothing to disclose');
  });

  it('closes what the second run leaves open before the pull request, and asks a product call', async () => {
    const leftOpen = finish({
      sha: 'visual-2',
      verdict: 'PASS_EXCEPT_UNVERIFIABLE',
      report: 'visual-2.md',
      disclosures: ['row 28 unverifiable'],
      findings: ['Question: should the page stay still?'],
    });
    const answers = {
      'visual-validation-01-record': fail('visual-1.md', { disclosures: ['row 34 unverifiable'] }),
      'visual-validation-02-record': leftOpen,
    };
    const closed = await replay(SPEC, answers);
    const asked = await replay(SPEC, {
      ...answers,
      'implementation-05': {
        failingRuns: DISAGREEING_LINES,
        summary: 'q',
        artifacts: [],
        sha: 'h4',
        next: { kind: 'answer-needed', question: 'Still or not?', options: ['Still', 'Not'] },
      },
    });

    expect(closed.labels.slice(-6)).toEqual([
      'implementation-05',
      'integrate-04',
      'technical-validation-02',
      'technical-validation-02-record',
      'integrate-05',
      'open-pr-01',
    ]);
    expect(find(closed, 'implementation-05').prompt).toContain('Previous report: visual-2.md');
    expect(find(closed, 'open-pr-01').prompt).toContain('- row 28 unverifiable');
    expect(find(closed, 'open-pr-01').prompt).not.toContain('row 34');
    expect(find(closed, 'open-pr-01').prompt).not.toContain('Question:');
    expect(asked.outcome).toEqual({
      outcome: 'needs-decision',
      question: 'Still or not?',
      options: ['Still', 'Not'],
    });
    expect(asked.labels).not.toContain('open-pr-01');
  });

  it('pastes the printed blueprints and the ADR ids into the planner brief', async () => {
    const planner = find(await replay(SPEC), 'technical-conception-01');

    expect(planner.prompt).toContain('BLUEPRINTS AS PRINTED');
    expect(planner.prompt).toContain('ADR-2026-12-01T0000');
    expect(planner.options).toMatchObject({ isolation: 'worktree' });
  });

  it('pins the model and the isolation of every implementation agent, and leaves lint to the commit', async () => {
    const run = await replay(SPEC);

    for (const label of ['implementation-01', 'implementation-02']) {
      expect(find(run, label).options).toMatchObject({ model: 'opus', isolation: 'worktree' });
      expect(find(run, label).prompt).not.toMatch(/oxlint|oxfmt/u);
      expect(find(run, label).prompt).toContain(`scripts/kaizen.sh log --from ${label}`);
    }
  });

  it('starts each agent from the commit the one before it returned', async () => {
    const run = await replay(SPEC);

    expect(find(run, 'implementation-01').prompt).toContain('git reset --hard planned');
    expect(find(run, 'implementation-02').prompt).toContain(
      'git reset --hard implementation-01-sha',
    );
    expect(find(run, 'integrate-01').prompt).toContain('git merge --ff-only implementation-03-sha');
  });

  it('spawns each validator as its own agent type, with the inputs of its skill template', async () => {
    const run = await replay(SPEC);
    const technical = find(run, 'technical-validation-01');
    const visual = find(run, 'visual-validation-01');

    expect(technical.options).toMatchObject({
      agentType: 'technical-validator',
      isolation: 'worktree',
    });
    expect(technical.options['schema']).toBeUndefined();
    expect(technical.prompt).toContain('.claude/skills/technical-validation/template.md');
    expect(technical.prompt).toContain('validation/technical-validation-2026-12-13-1700.md');
    expect(technical.prompt).toContain('- work_dir: <scratchpad>/technical-validation-01');
    expect(visual.prompt).toContain('- work_dir: <scratchpad>/visual-validation-01');
    expect(visual.options).toMatchObject({ agentType: 'visual-validator', isolation: 'worktree' });
    expect(visual.prompt).toContain('- rows_to_check: all\n- test_data: round-0.md');
    expect(visual.prompt).toContain(
      '- report_path: docs/features/pragma/sign-up/validation/visual-validation-2026-12-13-1701.md',
    );
    expect(visual.prompt).toContain('git reset --hard');
    expect(visual.prompt).toContain('- app: pragma');
    expect(visual.prompt).toContain('row 0');
  });

  it('runs the mutation tests once on the finished work, and then on the lines of each fix', async () => {
    const run = await replay(SPEC, { 'technical-validation-01-record': fail('round-1.md') });

    expect(find(run, 'implementation-01').prompt).not.toContain('mutate-changed');
    expect(find(run, 'implementation-02').prompt).not.toContain('mutate-changed');
    expect(find(run, 'implementation-02').prompt).toContain('"stage":"implement"');
    expect(find(run, 'implementation-03').prompt).toContain(
      'scripts/mutate-changed.sh origin/main',
    );
    expect(find(run, 'implementation-03').prompt).toContain('"stage":"technical"');
    expect(find(run, 'implementation-04').prompt).toContain(
      'scripts/mutate-changed.sh after-round-1.md',
    );
  });

  it('tells the recorder where the technical report is, and each slice to test what it changed', async () => {
    const run = await replay(SPEC);

    expect(find(run, 'technical-validation-01-record').prompt).toContain(
      'at docs/features/pragma/sign-up/validation/technical-validation-2026-12-13-1700.md',
    );
    expect(find(run, 'implementation-02').prompt).toContain(
      'pnpm --filter @borso-app/pragma run test:core --coverage --changed implementation-01-sha',
    );
    expect(find(run, 'implementation-02').prompt).toContain('run test:browser <that file>');
  });

  it('runs one fix round and a second technical round after a FAIL, then ships', async () => {
    const run = await replay(
      { specPath: SPEC, goal: 'let a member sign up', directives: ['keep the form to one field'] },
      {
        start: { ...START, isUiInScope: false },
        'technical-validation-01-record': fail('round-1.md'),
      },
    );
    const fix = find(run, 'implementation-04');

    expect(run.outcome).toEqual({ outcome: 'pr-opened', url: 'https://github.com/o/r/pull/1' });
    expect(run.labels.slice(7)).toEqual([
      'technical-validation-01-record',
      'implementation-04',
      'integrate-02',
      'technical-validation-02',
      'technical-validation-02-record',
      'integrate-03',
      'open-pr-01',
    ]);
    expect(fix.options).toMatchObject({ model: 'opus', isolation: 'worktree' });
    expect(fix.prompt).toContain('Previous report: round-1.md');
    expect(fix.prompt).toContain('let a member sign up');
    expect(fix.prompt).toContain('(1) keep the form to one field');
    expect(find(run, 'open-pr-01').prompt).toContain('not-applicable');
  });

  it('hands a FAIL on the second technical round to the main session, and never runs a third', async () => {
    const run = await replay(SPEC, {
      'technical-validation-01-record': fail('round-1.md'),
      'technical-validation-02-record': fail('round-2.md'),
    });

    expect(run.outcome).toEqual({
      outcome: 'needs-main-session',
      report: 'round-2.md',
      summary: 'blocking findings',
    });
    expect(run.labels.at(-1)).toBe('integrate-03');
    expect(
      run.labels.filter((label) => /^(technical-validation-03|visual|open-pr)/u.test(label)),
    ).toEqual([]);
  });

  it('starts no fix round for a FAIL the validator escalates', async () => {
    const run = await replay(SPEC, {
      'technical-validation-01-record': fail('round-1.md', {
        next: { kind: 'escalate', reason: 'spec-gap-x' },
      }),
    });

    expect(run.outcome).toMatchObject({ outcome: 'needs-main-session', report: 'round-1.md' });
    expect(run.labels).not.toContain('implementation-04');
  });

  it.each(['escalate', 'replan'])(
    'goes on when a validator asks to %s and shows no lines that disagree',
    async (kind) => {
      const words = { failingRuns: [], next: { kind, reason: 'spec-gap-x' } };
      const run = await replay(SPEC, {
        'technical-validation-01-record': fail('round-1.md', words),
        'technical-validation-02-record': fail('round-2.md', words),
      });

      expect(run.outcome).toMatchObject({ outcome: 'pr-opened' });
      expect(find(run, 'technical-validation-01-record').prompt).toContain(
        'A plan flaw or a spec gap shows two reads there',
      );
    },
  );

  it('re-runs the visual validation once after one fix', async () => {
    const run = await replay(SPEC, { 'visual-validation-01-record': fail('visual-1.md') });

    expect(run.outcome).toMatchObject({ outcome: 'pr-opened' });
    expect(run.labels).toContain('visual-validation-02');
    expect(run.labels).not.toContain('visual-validation-03');
  });

  it('has the code a visual fix changed reviewed before the pull request, and not twice', async () => {
    const run = await replay(SPEC, { 'visual-validation-01-record': fail('visual-1.md') });
    const untouched = await replay(SPEC);

    expect(run.labels.slice(-4)).toEqual([
      'technical-validation-02',
      'technical-validation-02-record',
      'integrate-05',
      'open-pr-01',
    ]);
    expect(untouched.labels).not.toContain('technical-validation-02');
  });

  it('hands the run to the main session when the review of the last changes fails', async () => {
    const run = await replay(SPEC, {
      'visual-validation-01-record': fail('visual-1.md'),
      'technical-validation-02-record': fail('last.md'),
    });

    expect(run.outcome).toMatchObject({ outcome: 'needs-main-session', report: 'last.md' });
  });

  it('opens the pull request after a last review that only leaves a finding, and says who read its fix', async () => {
    const finding = finish({
      verdict: 'PASS',
      report: 'last.md',
      disclosures: [],
      findings: ['B01'],
      failingRuns: [],
      sha: 's',
    });
    const run = await replay(SPEC, {
      'visual-validation-01-record': fail('visual-1.md'),
      'technical-validation-02-record': finding,
    });

    expect(run.outcome).toMatchObject({ outcome: 'pr-opened' });
    expect(run.labels).not.toContain('technical-validation-03');
    expect(find(run, 'open-pr-01').prompt).toContain(
      '- last.md: no reviewer read the fix of its last non-blocking findings',
    );
  });

  it('never stops on a FAIL that shows no failing run', async () => {
    const remark = { failingRuns: [] };
    const run = await replay(SPEC, {
      'technical-validation-01-record': fail('round-1.md', remark),
      'technical-validation-02-record': fail('round-2.md', remark),
    });

    expect(run.outcome).toMatchObject({ outcome: 'pr-opened' });
    expect(find(run, 'implementation-04').prompt).toContain('Previous report: round-1.md');
  });

  it.each([
    ['command', { command: ' ', output: '500 instead of 201' }],
    ['output', { command: 'A01: POST /api/members', output: '' }],
  ])('never stops on a failing run with an empty %s', async (_field, hollow) => {
    const run = await replay(SPEC, {
      start: { ...START, failingRuns: [hollow] },
      'technical-validation-01-record': fail('round-1.md', { failingRuns: [hollow] }),
    });

    expect(run.outcome).toMatchObject({ outcome: 'pr-opened' });
  });

  it('fixes a FAIL that shows no failing run, and reviews only what that fix changed', async () => {
    const run = await replay(SPEC, {
      'technical-validation-01-record': fail('round-1.md', { failingRuns: [] }),
    });

    expect(run.labels.slice(7)).toEqual([
      'technical-validation-01-record',
      'implementation-04',
      'integrate-02',
      'visual-validation-01-setup',
      'visual-validation-01',
      'visual-validation-01-record',
      'integrate-03',
      'technical-validation-02',
      'technical-validation-02-record',
      'integrate-04',
      'open-pr-01',
    ]);
  });

  it('still reviews the fix of a finding when the run resumes before that review', async () => {
    const run = await replay(SPEC, {
      start: {
        ...START,
        stage: 'visual',
        technical: { runs: 1, verdict: 'PASS', report: 'round-1.md', findings: [], fixed: true },
      },
    });

    expect(run.labels).toContain('technical-validation-01');
  });

  it.each([
    [
      'a blocked plan',
      { failingRuns: DISAGREEING_LINES, summary: 'thin', artifacts: [], sha: 'h0', slices: [] },
      { outcome: 'spec-thin-on-tech-surface' },
    ],
    [
      'a planner question',
      {
        failingRuns: DISAGREEING_LINES,
        summary: 'q',
        artifacts: [],
        sha: 'h0',
        slices: [],
        next: { kind: 'answer-needed', question: 'A or B?', options: ['A', 'B'] },
      },
      { outcome: 'needs-decision', question: 'A or B?', options: ['A', 'B'] },
    ],
  ])('exits on %s', async (_shape, plan, outcome) => {
    const run = await replay(SPEC, { 'technical-conception-01': plan });

    expect(run.outcome).toMatchObject(outcome);
    expect(run.labels).not.toContain('implementation-01');
  });

  it('lets an implementer add a library that passes the threshold, and stops it on a service or a secret', async () => {
    const { prompt } = find(await replay(SPEC), 'implementation-01');

    expect(prompt).toContain('A library the spec did not foresee does not stop you');
    expect(prompt).toContain('docs/standards/13-dependencies.md');
    expect(prompt).toContain('writes its ADR first: a new external service, a new secret');
  });

  it('starts no run on a spec whose success figure was never read', async () => {
    expect(find(await replay(SPEC), 'start').prompt).toContain(
      'its Success table holds a query, a baseline, a threshold and a delay',
    );
  });

  it('lands the commits before it exits on a structural decision with no ADR', async () => {
    const run = await replay(SPEC, {
      'implementation-02': {
        failingRuns: [{ command: 'grep -ril payment docs/adr', output: 'exit 1' }],
        summary: 'needs a payment provider',
        artifacts: [],
        sha: 'partial',
        next: { kind: 'escalate', reason: 'adr-trigger: a new external service' },
      },
    });

    expect(run.outcome).toEqual({
      outcome: 'needs-adr',
      trigger: 'adr-trigger: a new external service',
      summary: 'needs a payment provider',
    });
    expect(run.labels.at(-1)).toBe('integrate-01');
    expect(find(run, 'integrate-01').prompt).toContain('git merge --ff-only partial');
  });

  it('resumes at the recorded stage, and its labels go on counting', async () => {
    const resumed = { ...START, isUiInScope: false, slices: ['one', 'two'], slicesDone: 2 };
    const afterFix = await replay(SPEC, {
      start: {
        ...resumed,
        stage: 'technical',
        counts: { integrate: 1, 'technical-validation': 1 },
        technical: { runs: 1, verdict: 'FAIL', report: 'round-1.md', fixed: true },
      },
    });
    const midway = await replay(SPEC, {
      start: { ...resumed, stage: 'implement', slicesDone: 1, counts: { implementation: 1 } },
    });

    expect(afterFix.labels).toEqual([
      'start',
      'integrate-02',
      'technical-validation-02',
      'technical-validation-02-record',
      'integrate-03',
      'open-pr-01',
    ]);
    const ungraded = await replay(SPEC, {
      start: { ...resumed, stage: 'implement', counts: { implementation: 2 } },
    });

    expect(midway.labels.slice(0, 4)).toEqual([
      'start',
      'implementation-02',
      'implementation-03',
      'integrate-01',
    ]);
    expect(ungraded.labels.slice(0, 3)).toEqual(['start', 'implementation-03', 'integrate-01']);
  });

  it.each([
    ['no spec path', undefined, {}, 0],
    ['a path that is not a spec', 'docs/readme.md', {}, 0],
    [
      'a spec that is not ready',
      SPEC,
      { start: { ...START, failingRuns: [{ command: 'grep', output: 'a perspective is open' }] } },
      1,
    ],
  ])('refuses to start when it gets %s', async (_shape, args, answers, dispatched) => {
    const run = await replay(args, answers);

    expect(run.outcome).toMatchObject({ outcome: 'spec-not-ready' });
    expect(run.dispatches).toHaveLength(dispatched);
  });

  it.each(['start', 'implementation-01', 'technical-validation-01-record', 'open-pr-01'])(
    'hands the run to the main session when %s returns nothing',
    async (label) => {
      expect((await replay(SPEC, { [label]: null })).outcome).toMatchObject({
        outcome: 'needs-main-session',
      });
    },
  );

  it('hands a refused push to the main session with the message of the gate', async () => {
    const run = await replay(SPEC, {
      'integrate-01': {
        failingRuns: [{ command: 'git push', output: 'pre-push: knip' }],
        summary: 'pre-push: knip',
        artifacts: [],
        sha: '',
        stamp: '',
      },
    });

    expect(run.outcome).toEqual({
      outcome: 'needs-main-session',
      report: '',
      summary: 'pre-push: knip',
    });
    expect(run.labels).not.toContain('technical-validation-01');
  });
});
