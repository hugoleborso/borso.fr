export const meta = {
  name: 'feature-pipeline',
  description: 'Drive a ratified feature spec from its plan to an opened pull request',
  whenToUse:
    'A spec at docs/features/<app>/<slug>/spec/spec.md is ratified, its ADRs are committed and its branch is checked out. Pass the spec path as args.',
  phases: [
    {
      title: 'Start',
      detail: 'read the run state and print the blueprints of the layers the spec touches',
    },
    { title: 'Plan', detail: '/technical-conception, one agent' },
    {
      title: 'Implement',
      detail: 'one fresh agent per plan slice, one that grades them all, and one per fix round',
      model: 'opus',
    },
    {
      title: 'Validate (technical)',
      detail: 'technical-validator, two rounds, then what changed since',
    },
    { title: 'Validate (visual)', detail: 'visual-validator, once, with one re-run after a fix' },
    { title: 'Ship', detail: '/open-pr' },
  ],
};

const input = typeof args === 'string' ? { specPath: args } : args || {};
const specPath = input.specPath || '';
const featureDir = specPath.replace(/\/spec\/spec\.md$/, '');
const planPath = `${featureDir}/plan/plan.md`;
const goal = input.goal || `the ratified spec at ${specPath}`;
const directives = input.directives || [];
const app = featureDir.split('/')[2] || '';
const WORKSPACES = { infra: '@borso/infra', meta: '<the workspace of the files you change>' };
const workspace = WORKSPACES[app] || `@borso-app/${app}`;
const testsChangedSince = (base) =>
  WORKSPACES[app]
    ? `pnpm --filter ${workspace} exec vitest run --changed ${base} --coverage`
    : `pnpm --filter @borso-app/${app} run test:core --coverage --changed ${base}`;

if (featureDir === specPath || app === '') {
  return {
    outcome: 'spec-not-ready',
    reason: 'Which spec? Pass docs/features/<app>/<slug>/spec/spec.md as args.',
  };
}

const RUNS = {
  type: 'array',
  items: {
    type: 'object',
    properties: { command: { type: 'string' }, output: { type: 'string' } },
    required: ['command', 'output'],
  },
  description:
    'empty once your work is done. Otherwise what stops it: each command you ran with what it printed, or its exit code when it printed nothing. A run with an empty field counts for nothing. For a question, a plan flaw or a spec gap, the reads that print the two lines that disagree. Nothing else you write stops the run',
};
const VERDICT_FIELDS = {
  failingRuns: RUNS,
  summary: { type: 'string' },
  artifacts: { type: 'array', items: { type: 'string' } },
  next: {
    type: 'object',
    properties: {
      kind: { type: 'string', enum: ['validate', 'answer-needed', 'replan', 'escalate'] },
      question: { type: 'string' },
      options: { type: 'array', items: { type: 'string' } },
      scope: { type: 'string' },
      reason: { type: 'string' },
    },
  },
};
const VERDICT_REQUIRED = ['failingRuns', 'summary', 'artifacts'];

function verdictSchema(properties, required) {
  return {
    type: 'object',
    properties: { ...VERDICT_FIELDS, ...properties },
    required: [...VERDICT_REQUIRED, ...required],
  };
}

const LINES = { type: 'array', items: { type: 'string' } };
const REVIEW_STATE = {
  runs: { type: 'integer' },
  verdict: { type: 'string' },
  report: { type: 'string' },
  fixed: { type: 'boolean' },
  disclosures: LINES,
  findings: LINES,
  failingRuns: RUNS,
};

const START_SCHEMA = {
  type: 'object',
  properties: {
    failingRuns: RUNS,
    branch: { type: 'string' },
    headSha: { type: 'string' },
    checkout: { type: 'string' },
    runDir: { type: 'string' },
    stage: { type: 'string', enum: ['plan', 'implement', 'technical', 'visual', 'ship'] },
    slices: { type: 'array', items: { type: 'string' } },
    slicesDone: { type: 'integer' },
    counts: { type: 'object', additionalProperties: { type: 'integer' } },
    technical: {
      type: 'object',
      properties: REVIEW_STATE,
    },
    visual: {
      type: 'object',
      properties: REVIEW_STATE,
    },
    adrIds: { type: 'array', items: { type: 'string' } },
    blueprints: { type: 'string' },
    isUiInScope: { type: 'boolean' },
    hasDesignBundle: { type: 'boolean' },
  },
  required: [
    'failingRuns',
    'branch',
    'headSha',
    'checkout',
    'runDir',
    'stage',
    'slices',
    'slicesDone',
    'adrIds',
    'blueprints',
    'isUiInScope',
    'hasDesignBundle',
  ],
};
const PLAN_SCHEMA = verdictSchema(
  { sha: { type: 'string' }, slices: { type: 'array', items: { type: 'string' } } },
  ['sha', 'slices'],
);
const WORK_SCHEMA = verdictSchema({ sha: { type: 'string' } }, ['sha']);
const INTEGRATE_SCHEMA = verdictSchema({ sha: { type: 'string' }, stamp: { type: 'string' } }, [
  'sha',
  'stamp',
]);
const VISUAL_SETUP_SCHEMA = verdictSchema(
  {
    app: { type: 'string' },
    reportPath: { type: 'string' },
    evidenceDir: { type: 'string' },
    failUrl: { type: 'string' },
    rowsToCheck: { type: 'string' },
    testData: { type: 'string' },
    designPath: { type: 'string' },
  },
  ['app', 'reportPath', 'evidenceDir', 'failUrl', 'rowsToCheck'],
);
const REVIEW_SCHEMA = verdictSchema(
  {
    sha: { type: 'string' },
    verdict: { type: 'string', enum: ['PASS', 'PASS_EXCEPT_UNVERIFIABLE', 'FAIL'] },
    report: { type: 'string' },
    disclosures: LINES,
    findings: LINES,
  },
  ['sha', 'verdict', 'report', 'disclosures', 'findings'],
);
const SHIP_SCHEMA = verdictSchema({ url: { type: 'string' } }, ['url']);

const NO_VERDICT = {
  failingRuns: [{ command: 'agent()', output: 'null, the agent died or was stopped' }],
  summary: 'the agent returned no verdict',
  artifacts: [],
  next: { kind: 'escalate', reason: 'no-verdict' },
};
const ADR_TRIGGER = 'adr-trigger';
const STAGES = ['plan', 'implement', 'technical', 'visual', 'ship'];
const TWO_RUNS = 2;

const listShown = ({ failingRuns = [] }) =>
  failingRuns.filter(({ command, output }) => command.trim() !== '' && output.trim() !== '');
const isStopped = (answer) => listShown(answer).length > 0;

function exitFor(verdict, whenBlocked) {
  const next = verdict.next || {};
  if (!isStopped(verdict)) return null;
  if (next.kind === 'answer-needed') {
    return {
      outcome: 'needs-decision',
      question: next.question || verdict.summary,
      options: next.options || [],
    };
  }
  if (String(next.reason || '').startsWith(ADR_TRIGGER)) {
    return {
      outcome: 'needs-adr',
      trigger: next.reason,
      summary: verdict.summary,
    };
  }
  return { outcome: whenBlocked, report: verdict.artifacts[0] || '', summary: verdict.summary };
}

phase('Start');
const start = await agent(
  [
    `Read the state of the feature pipeline for ${specPath}. Write nothing and change no file.`,
    '',
    'Check each of these, and return in failingRuns the command that shows the first failure and what it printed. An empty failingRuns says the spec is ready:',
    `- ${specPath} exists, every perspective checkbox is ticked, and it carries no "> ⚠️ Missing" flag;`,
    '- its Needs from the operator section has a proof on every row, or says there is none, its Success table holds a query, a baseline, a threshold and a delay, and its Go section holds a dated answer;',
    '- every ADR its Architectural choices section names exists under docs/adr/;',
    '- the checked-out branch is not main, and `git status --porcelain` prints nothing.',
    '',
    'Then return:',
    '- branch, headSha (`git rev-parse HEAD`) and checkout (`git rev-parse --show-toplevel`);',
    `- the run. Run \`git fetch origin main\`. If ${featureDir}/runs/*/state.json exists and \`git diff --quiet origin/main -- <that file>\` exits 1, the run is not merged yet: return its folder as runDir and its stage, slices, slicesDone, counts, technical and visual. Otherwise runDir is ${featureDir}/runs/<stamp>-<slug>, the stamp printed by \`date -u +%Y-%m-%d-%H%M\`, stage is plan, slices is empty and slicesDone is 0;`,
    '- adrIds, the ADR ids of the Architectural choices section;',
    '- blueprints. Run `scripts/blueprint.sh list` for the layer names, then `scripts/blueprint.sh show <layer>...` with each layer the spec touches, and return what it prints, unedited;',
    '- isUiInScope, false only when the spec shows a user nothing on a screen;',
    `- hasDesignBundle, true when a design-bundle/ directory exists under ${featureDir}/spec/.`,
  ].join('\n'),
  { label: 'start', schema: START_SCHEMA, effort: 'low' },
);
if (!start)
  return { outcome: 'needs-main-session', report: '', summary: 'the start agent returned nothing' };
if (isStopped(start)) {
  return { outcome: 'spec-not-ready', reason: listShown(start)[0].output };
}

const runDir = start.runDir;
const counts = { ...start.counts };
const reviews = { technical: start.technical || {}, visual: start.visual || {} };
const firstStage = STAGES.indexOf(start.stage);
const work = {
  head: start.headSha,
  slices: start.slices,
  isReviewed: !reviews.technical.fixed && !reviews.visual.fixed,
};

function labelFor(skill) {
  counts[skill] = (counts[skill] || 0) + 1;
  return `${skill}-${String(counts[skill]).padStart(2, '0')}`;
}

function standing(previousReport) {
  return [
    `Goal, in the operator's words: ${goal}`,
    `Spec: ${specPath}`,
    `Plan: ${planPath}`,
    `Directives the operator gave since, in order: ${directives.length === 0 ? 'none' : directives.map((directive, index) => `(${index + 1}) ${directive}`).join(' ')}`,
    `Previous report: ${previousReport || 'none'}`,
    `Branch ${start.branch}, commit ${work.head}. The shared checkout is ${start.checkout}.`,
  ].join('\n');
}

function inWorktree() {
  return [
    `You run in your own git worktree. Before you read or change anything, run \`git reset --hard ${work.head}\`.`,
    'Run `scripts/ensure-installed.sh worktree` before the first command that reads node_modules.',
    'Commit what you write in this worktree, with conventional commits. Never push. Return as sha the SHA of your last commit, or the one you started from when you committed nothing.',
  ].join('\n');
}

function record(label, skill, patch) {
  return [
    `Run record, under ${runDir}/ (create the folder, and state.json as {"pilotedByTechLead": true, "specPath": "${specPath}"}, when absent):`,
    `- when you start, append to journal.md.jsonl one line {"event":"dispatch","agent":"${label}","at":"<date -u +%Y-%m-%dT%H:%M:%SZ>"};`,
    `- when you finish, write agents/${label}.md opening with the block of "Verdict front matter" in .claude/commands/feature-pipeline.md, append {"event":"verdict","agent":"${label}","status":"<status>","at":"<same clock>"} and, when the stage changes, {"event":"transition","to":"<stage>"};`,
    `- then merge into state.json: ${JSON.stringify({ ...patch, counts: { [skill]: counts[skill] } })}.`,
    'Return the same summary, artifacts and next as your structured output. The status goes in the files alone: the run stops on failingRuns, never on a status.',
    `Scratch files go in <scratchpad>/${label}/. Log friction as you meet it with \`scripts/kaizen.sh log --from ${label} --where "<command, URL or file:line>" "<what you saw>"\`.`,
  ].join('\n');
}

async function integrate(phaseTitle) {
  const label = labelFor('integrate');
  const result = await agent(
    [
      `Bring branch ${start.branch}, in the shared checkout ${start.checkout}, onto commit ${work.head}, then push it.`,
      '',
      `- Run \`git merge --ff-only ${work.head}\`. When it refuses because the branch moved, cherry-pick onto the branch the commits of ${work.head} it lacks, oldest first.`,
      '- Run `git push -u origin HEAD` alone in its Bash call and read what pre-push prints. Return a refused push in failingRuns, with the gate and its message, and as summary. Fix nothing yourself.',
      '- Return sha (`git rev-parse HEAD`) and stamp (`date -u +%Y-%m-%d-%H%M`, printed, never typed).',
      'Add, commit and change no file.',
    ].join('\n'),
    { label, phase: phaseTitle, schema: INTEGRATE_SCHEMA, effort: 'low' },
  );
  const verdict = result || NO_VERDICT;
  if (!isStopped(verdict)) work.head = verdict.sha;
  return verdict;
}

async function implement(task, previousReport, patch, gradedFrom) {
  const label = labelFor('implementation');
  const result = await agent(
    [
      task,
      '',
      standing(previousReport),
      '',
      inWorktree(),
      '',
      'The spec and the plan say what to build, so this brief restates neither. What no gate holds:',
      '- before writing code, name the goal, the smallest change that meets it, and the data shape with its organising structure;',
      '- before a new file, run `scripts/blueprint.sh show <id>` with the blueprint id the plan names for it, copy that shape and mark the code `// @FollowsBlueprint <id>`. The commit refuses a new unmarked file under apps/ in a layer whose files mostly carry a marker;',
      '- a hook checks the page after each `agent-browser screenshot` of changed UI. When it prints `[page-health]`, the slice is not done;',
      `- test only what changed, with \`${testsChangedSince(work.head)}\`, for an api/ or domain/ change \`pnpm --filter ${workspace} run test:e2e --changed ${work.head}\`, and for a screen that a file of the app's browser/ folder measures, \`pnpm --filter ${workspace} run test:browser <that file>\`;`,
      '- to pick a number, such as a size, a scale or a weight, compute what every candidate gives in one script, then run the test once, on the one you keep;',
      ...(gradedFrom
        ? [
            `- kill each survivor of \`scripts/mutate-changed.sh ${gradedFrom}\`, run with run_in_background.`,
          ]
        : []),
      '',
      `A structural decision the spec does not hold stops you, because the main session writes its ADR first: a new external service, a new secret, a new obligation to a third party visible in prod, or a schema column driven by an external service. Commit what is done, write the trigger to state.json as pendingAdr, and return next.kind escalate, next.reason "${ADR_TRIGGER}: <the decision>", and in failingRuns the read of the line that needs it and the search of docs/adr/ that finds no ADR.`,
      'A library the spec did not foresee does not stop you. Code of our own for a problem a library already solves is what needs a reason, in an ADR. Pick the library, check it against the threshold of docs/standards/13-dependencies.md, add it, and write its ADR from `scripts/adr.sh new <slug>` and its row under "Decided after the go" in the spec. Never add one under the threshold.',
      'The operator has left, so a product call the spec leaves open is yours. Take the option closest to the spec, its mockup and the standards, add it as a row under "Decided after the go" in the spec, and go on. Add no scope the spec does not hold.',
      '',
      record(label, 'implementation', patch),
    ].join('\n'),
    { label, phase: 'Implement', schema: WORK_SCHEMA, model: 'opus', isolation: 'worktree' },
  );
  const verdict = result || NO_VERDICT;
  if (verdict.sha) work.head = verdict.sha;
  return verdict;
}

async function leave(exit, phaseTitle) {
  await integrate(phaseTitle);
  return exit;
}

if (firstStage <= STAGES.indexOf('plan')) {
  phase('Plan');
  const label = labelFor('technical-conception');
  const plan =
    (await agent(
      [
        `Run /technical-conception on ${specPath}. Its standard.md is the contract. The plan references every ADR of the spec: ${start.adrIds.join(', ') || 'none'}.`,
        '',
        standing(''),
        '',
        inWorktree(),
        '',
        `Write ${planPath}. For each new file, the plan names the blueprint id it follows. These are the blueprints of the layers the spec touches, as \`scripts/blueprint.sh show\` printed them:`,
        '',
        start.blueprints,
        '',
        'The operator has left. Decide an ambiguous spec decision yourself, by the option closest to the spec, its mockup and the standards, and add it as a row under "Decided after the go" in the spec. For a spec too thin to plan from, return in failingRuns the read of each line that leaves the plan open.',
        'Return as slices the titles of the implementation slices of the plan, in order, each one small enough for one agent. A plan that names none is one slice.',
        '',
        record(label, 'technical-conception', {
          stage: 'implement',
          slices: '<the slices you return>',
          slicesDone: 0,
        }),
      ].join('\n'),
      { label, schema: PLAN_SCHEMA, isolation: 'worktree' },
    )) || NO_VERDICT;
  if (plan.sha) work.head = plan.sha;
  const exit = exitFor(plan, 'spec-thin-on-tech-surface');
  if (exit) return leave(exit, 'Plan');
  work.slices = plan.slices;
}

if (firstStage <= STAGES.indexOf('implement')) {
  phase('Implement');
  const done = firstStage === STAGES.indexOf('implement') ? start.slicesDone : 0;
  for (let index = done; index < work.slices.length; index += 1) {
    const verdict = await implement(
      `Implement slice ${index + 1} of ${work.slices.length} of the plan, and nothing beyond it: ${work.slices[index]}`,
      '',
      { slicesDone: index + 1, stage: 'implement' },
    );
    log(
      `slice ${index + 1}/${work.slices.length}: ${isStopped(verdict) ? 'stopped' : 'done'}, ${verdict.summary}`,
    );
    const exit = exitFor(verdict, 'needs-main-session');
    if (exit) return leave(exit, 'Implement');
  }
  const graded = await implement(
    'Every slice of the plan is built, and none has run the mutation tests. Run them on the whole branch, as the last point of the list below says, and change nothing else.',
    '',
    { stage: 'technical' },
    'origin/main',
  );
  const exit = exitFor(graded, 'needs-main-session');
  if (exit) return leave(exit, 'Implement');
}

const VALIDATIONS = {
  technical: {
    phaseTitle: 'Validate (technical)',
    skill: 'technical-validation',
    agentType: 'technical-validator',
    nextStage: start.isUiInScope ? 'visual' : 'ship',
  },
  visual: {
    phaseTitle: 'Validate (visual)',
    skill: 'visual-validation',
    agentType: 'visual-validator',
    nextStage: 'ship',
  },
};

async function review(kind, run, previousReport) {
  const { phaseTitle, skill, agentType, nextStage } = VALIDATIONS[kind];
  const integrated = await integrate(phaseTitle);
  if (isStopped(integrated)) return integrated;
  if (kind === 'technical') work.isReviewed = true;
  const label = labelFor(skill);
  const validationDir = `${featureDir}/validation`;
  const technicalReport = `${validationDir}/technical-validation-${integrated.stamp}.md`;
  let inputs = [
    `- spec_path: ${specPath}`,
    `- plan_path: ${planPath}`,
    `- app_pkg: ${workspace}`,
    `- report_path: ${technicalReport}`,
    `- work_dir: <scratchpad>/${label}`,
  ];
  let found = `the report is in the validator's worktree, which \`git worktree list\` names, at ${technicalReport}. Copy it to the same path in yours.`;
  if (kind === 'visual') {
    const setup =
      (await agent(
        [
          `Prepare the visual validation of ${specPath}, in the shared checkout ${start.checkout}. Follow steps 2 and 3 of .claude/skills/visual-validation/SKILL.md and dispatch nothing.`,
          '',
          '- Return as app the folder under apps/ of each app the spec asserts on. Start none of them.',
          `- Build the run paths under ${validationDir} with a stamp printed by \`date -u +%Y-%m-%d-%H%M\`. Return reportPath and evidenceDir relative to the repository root, and failUrl. Create neither: the validator writes them in its own worktree.`,
          `- Return rowsToCheck. It is \`all\` when ${validationDir} holds no visual-validation-*.md at ${work.head}. Otherwise derive the rows as "One full run, then rechecks" of that skill says, and ask nobody. Then also return testData, the report under ${validationDir} that holds a "## Test data" section.`,
          '- When the spec links a design artifact, save it and return designPath.',
          'Commit nothing.',
        ].join('\n'),
        { label: `${label}-setup`, phase: phaseTitle, schema: VISUAL_SETUP_SCHEMA, effort: 'low' },
      )) || NO_VERDICT;
    if (isStopped(setup)) return setup;
    inputs = [
      `- spec_path: ${specPath}`,
      `- app: ${setup.app}`,
      `- report_path: ${setup.reportPath}`,
      `- evidence_dir: ${setup.evidenceDir}`,
      `- work_dir: <scratchpad>/${label}`,
      `- fail_url: ${setup.failUrl}`,
      `- rows_to_check: ${setup.rowsToCheck}`,
      ...(setup.testData ? [`- test_data: ${setup.testData}`] : []),
      ...(setup.designPath ? [`- design_path: ${setup.designPath}`] : []),
      ...(start.hasDesignBundle
        ? [
            'Design-bundle fidelity, row 0 of your list, is mandatory: the spec has a design-bundle/ directory.',
          ]
        : []),
    ];
    found = `the report and its screenshots are in the validator's worktree, which \`git worktree list\` names. Copy ${setup.reportPath} to the same path in yours, and move ${setup.evidenceDir} to the same path under ${start.checkout}, where it is gitignored. Publish nothing: the agent that opens the pull request does, from that checkout.`;
  }
  await agent(
    [
      `Your brief is the dispatch-brief template in .claude/skills/${skill}/template.md, section 1, with these inputs:`,
      ...inputs,
      '',
      inWorktree(),
      'Commit nothing: write the report and return its path.',
    ].join('\n'),
    { label, phase: phaseTitle, agentType, isolation: 'worktree' },
  );
  const isLastRun = run >= TWO_RUNS;
  const closed = (await agent(
    [
      `Record the ${skill} report of run ${run} on the branch. Read its verdict and its lists of findings, and nothing else of it.`,
      '',
      standing(previousReport),
      '',
      inWorktree(),
      '',
      `Where it is: ${found}`,
      "Copy each file `git status --porcelain -- docs/kaizen` prints in the validator's worktree to the same path in yours, and commit it with the report. It holds the friction the validator logged, and the worktree is thrown away.",
      `Return verdict (PASS, PASS_EXCEPT_UNVERIFIABLE or FAIL), report (its repository path), disclosures (each UNVERIFIABLE row) and findings (each non-blocking finding, and each defect or question its Notes hold), each as one line with its row number, its text and the report path. Return in failingRuns what each blocking FAIL row shows: as command its row number with the command, the gesture, the request or the file:line to open, and as output the wrong result it gives. A plan flaw or a spec gap shows two reads there, the line of the spec or the plan and the line it disagrees with. A FAIL row that shows none is a finding, whatever it asks. When no report exists, return verdict FAIL, next.kind escalate with reason "validator-crash", and in failingRuns the \`ls\` that does not find it.`,
      `Map the verdict to next, and to the status of the run record, with the table "Verdict émis" of .claude/skills/technical-validation/SKILL.md.`,
      '',
      record(label, skill, {
        [kind]: {
          runs: run,
          verdict: '<verdict>',
          report: '<report>',
          fixed: false,
          disclosures: '<the disclosures you return>',
          findings: '<the findings you return>',
          failingRuns: '<the failingRuns you return>',
        },
        stage: `<${nextStage} when the verdict is not FAIL, else ${kind}>`,
      }),
      ...(isLastRun
        ? []
        : [
            'A failing run here starts one fix round and one more run, the last. A FAIL that shows none gets its fix, and the review of what changed.',
          ]),
    ].join('\n'),
    {
      label: `${label}-record`,
      phase: phaseTitle,
      schema: REVIEW_SCHEMA,
      effort: 'low',
      isolation: 'worktree',
    },
  )) || {
    ...NO_VERDICT,
    verdict: 'FAIL',
    report: '',
    disclosures: [],
    findings: [],
  };
  if (closed.sha) work.head = closed.sha;
  return closed;
}

const isForTheMainSession = (reviewed) =>
  isStopped(reviewed) && ['escalate', 'replan'].includes(reviewed.next?.kind);

function hasOpenWork(reviewed) {
  return reviewed.verdict === 'FAIL' || (reviewed.findings || []).length > 0;
}

async function fix(kind, reviewed, patch) {
  work.isReviewed = false;
  const round = await implement(
    `Fix round after the ${kind} validation. Take each FAIL row, each finding and each question of the report. Fix it, or dismiss it with a concrete reason in a commit message. The spec, the plan and the gates answer most questions, and you decide the others. Before editing a file, read that file against the \`reviewer\` bullets of docs/standards/ and fix what else you find, because the next run reads only the commits after this one.`,
    reviewed.report,
    { [kind]: { ...reviewed, ...patch } },
    work.head,
  );
  return exitFor(round, 'needs-main-session');
}

async function validate(kind) {
  const { phaseTitle } = VALIDATIONS[kind];
  phase(phaseTitle);
  let last = reviews[kind];
  let runs = last.runs || 0;
  while (runs < TWO_RUNS) {
    if (runs === 1 && !isStopped(last)) break;
    if (runs === 1 && !last.fixed) {
      const fixExit = await fix(kind, last, { fixed: true });
      if (fixExit) return leave(fixExit, phaseTitle);
    }
    runs += 1;
    last = await review(kind, runs, runs === 1 ? '' : last.report);
    log(`${kind} validation, run ${runs}: ${last.verdict || 'stopped'}, ${last.summary}`);
    if (!last.verdict) return exitFor(last, 'needs-main-session');
    if (isForTheMainSession(last)) break;
  }
  return conclude(kind, last);
}

async function conclude(kind, last) {
  const { phaseTitle } = VALIDATIONS[kind];
  reviews[kind] = last;
  if (isStopped(last)) {
    return leave(
      { outcome: 'needs-main-session', report: last.report, summary: last.summary },
      phaseTitle,
    );
  }
  if (last.fixed || !hasOpenWork(last)) return null;
  const closeExit = await fix(kind, last, { findings: [], fixed: true });
  return closeExit && leave(closeExit, phaseTitle);
}

if (firstStage <= STAGES.indexOf('technical')) {
  const exit = await validate('technical');
  if (exit) return exit;
}

if (start.isUiInScope && firstStage <= STAGES.indexOf('visual')) {
  const exit = await validate('visual');
  if (exit) return exit;
}

if (!work.isReviewed) {
  const last = await review('technical', TWO_RUNS + 1, reviews.technical.report);
  if (!last.verdict) return exitFor(last, 'needs-main-session');
  const exit = await conclude('technical', last);
  if (exit) return exit;
}

phase('Ship');
const integrated = await integrate('Ship');
if (isStopped(integrated)) {
  return { outcome: 'needs-main-session', report: '', summary: integrated.summary };
}
const disclosures = [
  ...(reviews.technical.disclosures || []),
  ...(reviews.visual.disclosures || []),
  ...(work.isReviewed
    ? []
    : [`${reviews.technical.report}: no reviewer read the fix of its last non-blocking findings`]),
];
const shipLabel = labelFor('open-pr');
const shipped =
  (await agent(
    [
      `Run /open-pr for branch ${start.branch}, from the shared checkout ${start.checkout}. The branch is pushed at ${work.head}. When a pull request already exists for it, update its body and return its URL.`,
      '',
      standing(reviews.visual.report || reviews.technical.report),
      '',
      'Open it ready for review. Write no tracked file before the create call, a friction line included: the call is refused over an uncommitted change, and you cannot commit in the shared checkout. First run step 6 of .claude/skills/visual-validation/SKILL.md for each visual report of this feature whose FAIL rows cite a screenshot. It changes no tracked file.',
      `Validation reports: technical ${reviews.technical.report || 'none'} (${reviews.technical.verdict || 'not run'}), visual ${reviews.visual.report || 'none'} (${start.isUiInScope ? reviews.visual.verdict || 'not run' : 'not-applicable, the spec shows the user nothing'}).`,
      'The body carries each of these, as /open-pr places them:',
      ...(disclosures.length === 0
        ? ['- nothing to disclose']
        : disclosures.map((line) => `- ${line}`)),
      'Return url, the URL of the pull request.',
      `Scratch files go in <scratchpad>/${shipLabel}/. Once the pull request is open, log friction with \`scripts/kaizen.sh log --from ${shipLabel} --where "<command, URL or file:line>" "<what you saw>"\`.`,
    ].join('\n'),
    { label: shipLabel, schema: SHIP_SCHEMA },
  )) || NO_VERDICT;

return exitFor(shipped, 'needs-main-session') || { outcome: 'pr-opened', url: shipped.url };
