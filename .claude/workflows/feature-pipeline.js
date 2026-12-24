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
      detail: 'one fresh agent per plan slice, and one per fix round',
      model: 'opus',
    },
    { title: 'Validate (technical)', detail: 'technical-validator, two rounds at most' },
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

if (featureDir === specPath || app === '') {
  return {
    outcome: 'needs-human-input',
    question: 'Which spec? Pass docs/features/<app>/<slug>/spec/spec.md as args.',
    options: [],
  };
}

const VERDICT_FIELDS = {
  status: { type: 'string', enum: ['done', 'question', 'blocked', 'failed'] },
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
const VERDICT_REQUIRED = ['status', 'summary', 'artifacts'];

function verdictSchema(properties, required) {
  return {
    type: 'object',
    properties: { ...VERDICT_FIELDS, ...properties },
    required: [...VERDICT_REQUIRED, ...required],
  };
}

const START_SCHEMA = {
  type: 'object',
  properties: {
    ready: { type: 'boolean' },
    reason: { type: 'string' },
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
      properties: {
        runs: { type: 'integer' },
        verdict: { type: 'string' },
        report: { type: 'string' },
        fixed: { type: 'boolean' },
      },
    },
    visual: {
      type: 'object',
      properties: {
        runs: { type: 'integer' },
        verdict: { type: 'string' },
        report: { type: 'string' },
        fixed: { type: 'boolean' },
      },
    },
    disclosures: { type: 'array', items: { type: 'string' } },
    adrIds: { type: 'array', items: { type: 'string' } },
    blueprints: { type: 'string' },
    isUiInScope: { type: 'boolean' },
    hasDesignBundle: { type: 'boolean' },
  },
  required: [
    'ready',
    'reason',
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
    devUrl: { type: 'string' },
    reportPath: { type: 'string' },
    evidenceDir: { type: 'string' },
    failUrl: { type: 'string' },
    rowsToCheck: { type: 'string' },
    testData: { type: 'string' },
    designPath: { type: 'string' },
  },
  ['devUrl', 'reportPath', 'evidenceDir', 'failUrl', 'rowsToCheck'],
);
const REVIEW_SCHEMA = verdictSchema(
  {
    sha: { type: 'string' },
    verdict: { type: 'string', enum: ['PASS', 'PASS_EXCEPT_UNVERIFIABLE', 'FAIL'] },
    report: { type: 'string' },
    disclosures: { type: 'array', items: { type: 'string' } },
  },
  ['sha', 'verdict', 'report', 'disclosures'],
);
const SHIP_SCHEMA = verdictSchema({ url: { type: 'string' } }, ['url']);

const NO_VERDICT = {
  status: 'blocked',
  summary: 'the agent returned no verdict',
  artifacts: [],
  next: { kind: 'escalate', reason: 'no-verdict' },
};
const ADR_TRIGGER = 'adr-trigger';
const STAGES = ['plan', 'implement', 'technical', 'visual', 'ship'];
const TWO_RUNS = 2;

function exitFor(verdict, whenBlocked) {
  const next = verdict.next || {};
  if (verdict.status === 'done') return null;
  if (verdict.status === 'question') {
    return {
      outcome: 'needs-human-input',
      question: next.question || verdict.summary,
      options: next.options || [],
    };
  }
  if (String(next.reason || '').startsWith(ADR_TRIGGER)) {
    return {
      outcome: 'needs-human-adr-ratification',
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
    'Check, and answer ready: false with the first failure as reason:',
    `- ${specPath} exists, every perspective checkbox is ticked, and it carries no "> ⚠️ Missing" flag;`,
    '- every ADR its Architectural choices section names exists under docs/adr/;',
    '- the checked-out branch is not main, and `git status --porcelain` prints nothing.',
    '',
    'Then return:',
    '- branch, headSha (`git rev-parse HEAD`) and checkout (`git rev-parse --show-toplevel`);',
    `- the run. If ${featureDir}/runs/*/state.json exists with no outcome set, return its folder as runDir and its stage, slices, slicesDone, counts, technical, visual and disclosures. Otherwise runDir is ${featureDir}/runs/<stamp>-<slug>, the stamp printed by \`date -u +%Y-%m-%d-%H%M\`, stage is plan, slices is empty and slicesDone is 0;`,
    '- adrIds, the ADR ids of the Architectural choices section;',
    '- blueprints. Run `scripts/blueprint.sh list` for the layer names, then `scripts/blueprint.sh show <layer>...` with each layer the spec touches, and return what it prints, unedited;',
    '- isUiInScope, false when the section "What the user sees / does" is absent or empty;',
    `- hasDesignBundle, true when a design-bundle/ directory exists under ${featureDir}/spec/.`,
  ].join('\n'),
  { label: 'start', schema: START_SCHEMA, effort: 'low' },
);
if (!start)
  return { outcome: 'needs-operator', report: '', summary: 'the start agent returned nothing' };
if (!start.ready) return { outcome: 'needs-human-input', question: start.reason, options: [] };

const runDir = start.runDir;
const counts = { ...start.counts };
const disclosures = [...(start.disclosures || [])];
const reviews = { technical: start.technical || {}, visual: start.visual || {} };
const firstStage = STAGES.indexOf(start.stage);
const work = { head: start.headSha, slices: start.slices };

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
    `You run in your own git worktree, which may start on main. Before you read or change anything, run \`git reset --hard ${work.head}\`.`,
    'Run each git command alone in its Bash call, with no pipe, loop, heredoc or second command, and put multi-step git work in a script file you run with `bash <file>`.',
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
    'Return the same status, summary, artifacts and next as your structured output.',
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
      '- Run `git push -u origin HEAD` alone in its Bash call and read what pre-push prints. A refused push is status failed, with the gate and its message as summary. Fix nothing yourself.',
      '- Return sha (`git rev-parse HEAD`) and stamp (`date -u +%Y-%m-%d-%H%M`, printed, never typed).',
      'Add, commit and change no file.',
    ].join('\n'),
    { label, phase: phaseTitle, schema: INTEGRATE_SCHEMA, effort: 'low' },
  );
  const verdict = result || NO_VERDICT;
  if (verdict.status === 'done') work.head = verdict.sha;
  return verdict;
}

async function implement(task, previousReport, patch) {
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
      `- test only what changed, with \`pnpm --filter ${workspace} exec vitest run --project core --changed ${work.head}\` and, for an api/ or domain/ change, \`pnpm --filter ${workspace} run test:e2e --changed ${work.head}\`;`,
      '- the lint gate has two halves and you run both on the files you changed: `pnpm exec oxlint --type-aware <files>` and `node_modules/.bin/oxfmt --check <files>`.',
      '',
      `A decision reserved for the operator stops you: a new third-party dependency or external service, a new secret, a new obligation to a third party visible in prod, a schema column driven by an external service, or any scope beyond the ratified spec. Commit what is done, write the trigger to state.json as pendingAdr, and return status blocked with next.kind escalate and next.reason "${ADR_TRIGGER}: <the decision>".`,
      'A product call returns status question with next.kind answer-needed, the question and its options.',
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
        'You cannot ask the operator. An ambiguous spec decision returns status question with next.kind answer-needed. A spec too thin to plan from returns status blocked.',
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
    const isLast = index === work.slices.length - 1;
    const verdict = await implement(
      `Implement slice ${index + 1} of ${work.slices.length} of the plan, and nothing beyond it: ${work.slices[index]}`,
      '',
      { slicesDone: index + 1, stage: isLast ? 'technical' : 'implement' },
    );
    log(`slice ${index + 1}/${work.slices.length}: ${verdict.status}, ${verdict.summary}`);
    const exit = exitFor(verdict, 'needs-operator');
    if (exit) return leave(exit, 'Implement');
  }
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
  if (integrated.status !== 'done') return integrated;
  const label = labelFor(skill);
  const validationDir = `${featureDir}/validation`;
  let inputs = [
    `- spec_path: ${specPath}`,
    `- plan_path: ${planPath}`,
    `- app_pkg: ${workspace}`,
    `- report_path: ${validationDir}/technical-validation-${integrated.stamp}.md`,
    `- work_dir: <scratchpad>/${label}`,
  ];
  let found = `the report is in the validator's worktree, which \`git worktree list\` names, at the report_path above. Copy it to the same path in yours.`;
  if (kind === 'visual') {
    const setup =
      (await agent(
        [
          `Prepare the visual validation of ${specPath}, in the shared checkout ${start.checkout}. Follow steps 2 to 4 of .claude/skills/visual-validation/SKILL.md and dispatch nothing.`,
          '',
          `- Start the dev server of each app the spec asserts on, with \`scripts/dev-server.sh start <app> --as ${label}\`. Return as devUrl every URL it prints with the seeded sign-in.`,
          `- Build the run paths under ${validationDir} with a stamp printed by \`date -u +%Y-%m-%d-%H%M\`. Return reportPath and evidenceDir relative to the repository root, and failUrl. Create neither: the validator writes them in its own worktree.`,
          `- Return rowsToCheck. It is \`all\` when ${validationDir} holds no visual-validation-*.md at ${work.head}. Otherwise derive the rows as "One full run, then rechecks" of that skill says, and ask nobody. Then also return testData, the report under ${validationDir} that holds a "## Test data" section.`,
          '- When the spec links a design artifact, save it and return designPath.',
          'Commit nothing.',
        ].join('\n'),
        { label: `${label}-setup`, phase: phaseTitle, schema: VISUAL_SETUP_SCHEMA, effort: 'low' },
      )) || NO_VERDICT;
    if (setup.status !== 'done') return setup;
    inputs = [
      `- spec_path: ${specPath}`,
      `- dev_url: ${setup.devUrl}`,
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
    found = `the report and its screenshots are in the validator's worktree, which \`git worktree list\` names. Copy ${setup.reportPath} to the same path in yours, and move ${setup.evidenceDir} to the same path under ${start.checkout}, where it is gitignored. Then, from ${start.checkout}, run \`scripts/dev-server.sh stop <app> --as ${label}\` for each app it started and step 7 of .claude/skills/visual-validation/SKILL.md for each file a FAIL row cites.`;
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
  const isLastRun = run === TWO_RUNS;
  const closed = (await agent(
    [
      `Record the ${skill} report of run ${run} on the branch. Read its verdict and its lists of findings, and nothing else of it.`,
      '',
      standing(previousReport),
      '',
      inWorktree(),
      '',
      `Where it is: ${found}`,
      `Return verdict (PASS, PASS_EXCEPT_UNVERIFIABLE or FAIL), report (its repository path) and disclosures: each UNVERIFIABLE row and each non-blocking finding, as one line with its row number, its text and the report path. When no report exists, return verdict FAIL, status failed and next.kind escalate with reason "validator-crash".`,
      `Map the verdict to status and next with the table "Verdict émis" of .claude/skills/technical-validation/SKILL.md.`,
      '',
      record(label, skill, {
        [kind]: { runs: run, verdict: '<verdict>', report: '<report>', fixed: false },
        stage: `<${nextStage} when the verdict is not FAIL, else ${kind}>`,
        disclosures: '<append the disclosures you return>',
      }),
      ...(isLastRun ? [] : ['A FAIL here starts one fix round and one more run, the last.']),
    ].join('\n'),
    {
      label: `${label}-record`,
      phase: phaseTitle,
      schema: REVIEW_SCHEMA,
      effort: 'low',
      isolation: 'worktree',
    },
  )) || { ...NO_VERDICT, verdict: 'FAIL', report: '', disclosures: [] };
  if (closed.sha) work.head = closed.sha;
  return closed;
}

async function validate(kind) {
  const { phaseTitle } = VALIDATIONS[kind];
  phase(phaseTitle);
  let last = reviews[kind];
  let runs = last.runs || 0;
  while (runs < TWO_RUNS) {
    if (runs === 1 && last.verdict !== 'FAIL') break;
    if (runs === 1 && !last.fixed) {
      const fix = await implement(
        `Fix round after a FAIL of the ${kind} validation. Take each finding of the report, blocking or not, and fix it, dismiss it with a concrete reason in a commit message, or return a question when it is a product call. Before editing a file, read that file against the \`reviewer\` bullets of docs/standards/ and fix what else you find, because the next run reads only the commits after this one.`,
        last.report,
        { [kind]: { ...last, fixed: true } },
      );
      const fixExit = exitFor(fix, 'needs-operator');
      if (fixExit) return leave(fixExit, phaseTitle);
    }
    runs += 1;
    last = await review(kind, runs, runs === 1 ? '' : last.report);
    log(`${kind} validation, run ${runs}: ${last.verdict || last.status}, ${last.summary}`);
    if (!last.verdict) return exitFor(last, 'needs-operator');
    disclosures.push(...last.disclosures);
    const next = last.next || {};
    if (last.verdict === 'FAIL' && (next.kind === 'escalate' || next.kind === 'replan')) break;
  }
  reviews[kind] = last;
  if (last.verdict !== 'FAIL') return null;
  return leave(
    { outcome: 'needs-operator', report: last.report, summary: last.summary },
    phaseTitle,
  );
}

if (firstStage <= STAGES.indexOf('technical')) {
  const exit = await validate('technical');
  if (exit) return exit;
}

if (start.isUiInScope && firstStage <= STAGES.indexOf('visual')) {
  const exit = await validate('visual');
  if (exit) return exit;
}

phase('Ship');
const integrated = await integrate('Ship');
if (integrated.status !== 'done') {
  return { outcome: 'needs-operator', report: '', summary: integrated.summary };
}
const isDraft = [reviews.technical.verdict, reviews.visual.verdict].includes(
  'PASS_EXCEPT_UNVERIFIABLE',
);
const shipLabel = labelFor('open-pr');
const shipped =
  (await agent(
    [
      `Run /open-pr for branch ${start.branch}, from the shared checkout ${start.checkout}. The branch is pushed at ${work.head}. When a pull request already exists for it, update its body and return its URL.`,
      '',
      standing(reviews.visual.report || reviews.technical.report),
      '',
      isDraft
        ? 'Open it as a draft: a validator answered PASS_EXCEPT_UNVERIFIABLE.'
        : 'Open it ready for review.',
      `Validation reports: technical ${reviews.technical.report || 'none'} (${reviews.technical.verdict || 'not run'}), visual ${reviews.visual.report || 'none'} (${start.isUiInScope ? reviews.visual.verdict || 'not run' : 'not-applicable, the spec shows the user nothing'}).`,
      'The body carries each of these, as /open-pr places them:',
      ...(disclosures.length === 0
        ? ['- nothing to disclose']
        : disclosures.map((line) => `- ${line}`)),
      'Return url, the URL of the pull request.',
      '',
      record(shipLabel, 'open-pr', { stage: 'ship', outcome: 'pr-opened', url: '<the URL>' }),
      ...(start.isUiInScope
        ? []
        : [
            'Also append to the journal {"event":"verdict","agent":"visual-validation","status":"not-applicable"}.',
          ]),
      'You cannot commit in the shared checkout. Leave the run record changed in the working tree: the main session commits it.',
    ].join('\n'),
    { label: shipLabel, schema: SHIP_SCHEMA },
  )) || NO_VERDICT;

return (
  exitFor(shipped, 'needs-operator') || { outcome: 'pr-opened', url: shipped.url, draft: isDraft }
);
