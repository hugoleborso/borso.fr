import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { describe, expect, it } from 'vitest';

type Options = Readonly<Record<string, unknown>>;
type Agent = (prompt: string, options: Options) => Promise<unknown>;
type Workflow = (
  agent: Agent,
  phase: (title: string) => void,
  log: (message: string) => void,
  args: unknown,
) => Promise<unknown>;

const SCRIPT_PATH = '.claude/workflows/kaizen.js';
const BODY_START = '\nconst input';
const STATIONS_PATH = '.claude/skills/dantotsu/stations.md';
const ARGS = {
  frictions: [
    { id: 'f1', what: 'a bar in the middle', source: 'Sentry' },
    { id: 'f2', what: 'a slow list', source: 'the log' },
  ],
  branch: 'claude/topic',
  workDir: '/work',
};

function isWorkflowModule(loaded: unknown): loaded is { readonly run: Workflow } {
  return typeof loaded === 'object' && loaded !== null && 'run' in loaded;
}

async function loadWorkflow(): Promise<Workflow> {
  const source = readFileSync(SCRIPT_PATH, 'utf8');
  const bodyStart = source.indexOf(BODY_START);
  const modulePath = join(mkdtempSync(join(tmpdir(), 'kaizen-')), 'workflow.mjs');
  writeFileSync(
    modulePath,
    `export async function run(agent, phase, log, args) {${source.slice(bodyStart)}}\n`,
  );
  const loaded: unknown = await import(pathToFileURL(modulePath).href);
  if (!isWorkflowModule(loaded)) throw new Error(`${SCRIPT_PATH} no longer opens with its meta`);
  return loaded.run;
}

const workflow = await loadWorkflow();
const BAR = { slug: 'bar', title: 'the bar', shared: 'its height', frictions: ['f1'] };
const LIST = { slug: 'list', title: 'the list', shared: 'its query', frictions: ['f2'] };
const BOTH = { ...BAR, frictions: ['f1', 'f2'] };
const CHAIN = Array.from({ length: 7 }, (_, index) => `C${String(index + 1)}`);
const FACTS_AND_SOLUTION = [
  'F1',
  'F2',
  ...Array.from({ length: 7 }, (_, index) => `S${String(index + 1)}`),
];
const TEST = ['T1', 'T2', 'T3', 'T4'];

const RUN = { command: 'pnpm exec oxlint apps/talos', output: 'Found 0 errors.' };

function grade(ids: readonly string[], broken: readonly string[], shown: readonly (typeof RUN)[]) {
  return {
    checkpoints: Object.fromEntries(
      ids.map((id) => [
        id,
        { grade: broken.includes(id) ? 'broken' : 'holds', line: '', ask: `why ${id}?` },
      ]),
    ),
    failingRuns: broken.flatMap((checkpoint) => shown.map((run) => ({ checkpoint, ...run }))),
  };
}

const readReview = (broken: readonly string[] = [], shown: readonly (typeof RUN)[] = []) => ({
  ...grade([...CHAIN, ...FACTS_AND_SOLUTION], broken, shown),
  whys: [],
  whyUnderTheRoot: '',
  notes: [],
});
const review = (...broken: readonly string[]) => readReview(broken);
const reviewWithARun = (...broken: readonly string[]) => readReview(broken, [RUN]);
const verdict = (...broken: readonly string[]) => grade(TEST, broken, [RUN]);
const verdictWithoutARun = (...broken: readonly string[]) => grade(TEST, broken, []);

const built = (sha: string, ...disagreements: readonly string[]) => ({
  sha,
  summary: '',
  disagreements,
  failingRuns: [],
});
const analysed = (...handedOver: readonly unknown[]) => ({
  summary: '',
  handedOver,
  failingRuns: [],
});

const DEFAULTS: readonly (readonly [string, unknown])[] = [
  ['Group', { groups: [BAR, LIST], changes: [] }],
  ['Challenge groups', { groups: [BAR, LIST], changes: [] }],
  ['Analyse', analysed()],
  ['Challenge', review()],
  ['Implement', built('abc')],
  ['Test', verdict()],
];

async function replay(answers: Readonly<Record<string, unknown>> = {}, args: unknown = ARGS) {
  const dispatches: {
    readonly label: string;
    readonly prompt: string;
    readonly phase: unknown;
  }[] = [];
  const outcome = await workflow(
    async (prompt, options) => {
      const label = String(options['label']);
      dispatches.push({ label, prompt, phase: options['phase'] });
      if (label in answers) return answers[label];
      return DEFAULTS.find(([start]) => label.startsWith(start))?.[1];
    },
    () => undefined,
    () => undefined,
    args,
  );
  const readPrompt = (label: string) => dispatches.find((one) => one.label === label)?.prompt;
  const phaseOf = (label: string) => dispatches.find((one) => one.label === label)?.phase;
  return { outcome, readPrompt, phaseOf, labels: dispatches.map(({ label }) => label) };
}

// @FollowsBlueprint test-pure-unit
describe('the kaizen workflow', () => {
  it('challenges the groups, then gives each group two agents, one build after the other', async () => {
    const { outcome, labels, readPrompt } = await replay({ 'Implement list 1': built('def') });
    expect(labels).toEqual([
      'Group',
      'Challenge groups',
      'Analyse bar',
      'Analyse list',
      'Challenge bar',
      'Challenge list',
      'Implement bar 1',
      'Test bar 1',
      'Implement list 1',
      'Test list 1',
    ]);
    expect(readPrompt('Implement list 1')).toContain('reset --hard abc');
    expect(outcome).toEqual({
      outcome: 'ready-for-the-operator',
      sha: 'def',
      pieces: [
        { piece: '/work/bar/kaizen.json', sha: 'abc', disagreements: [], remarks: [] },
        { piece: '/work/list/kaizen.json', sha: 'def', disagreements: [], remarks: [] },
      ],
      stuck: [],
    });
  });

  it('builds every group from the branch when each has a pull request of its own', async () => {
    const { outcome, readPrompt } = await replay(
      { 'Implement list 1': built('def') },
      { ...ARGS, isBuiltApart: true },
    );
    expect(readPrompt('Implement bar 1')).toContain('reset --hard claude/topic');
    expect(readPrompt('Implement list 1')).toContain('reset --hard claude/topic');
    expect(outcome).toMatchObject({
      sha: '',
      pieces: [{ sha: 'abc' }, { sha: 'def' }],
      stuck: [],
    });
  });

  it('analyses the groups as the challenger leaves them', async () => {
    const { labels } = await replay({
      'Challenge groups': { groups: [BOTH], changes: ['one height'] },
    });
    expect(labels).not.toContain('Analyse list');
  });

  it('gives a friction no group took an analysis of its own', async () => {
    const { labels } = await replay({ 'Challenge groups': { groups: [BAR], changes: [] } });
    expect(labels).toContain('Analyse friction-f2');
  });

  it('hands what the challenge refused to the one who builds', async () => {
    const { labels, readPrompt, outcome } = await replay({
      'Challenge bar': review('C2', 'S1', 'F1'),
      'Implement bar 1': built('abc', 'C2: the log says otherwise'),
    });
    expect(labels.filter((label) => label === 'Challenge bar')).toHaveLength(1);
    expect(readPrompt('Implement bar 1')).toContain('why C2?');
    expect(readPrompt('Implement bar 1')).toContain('why F1?');
    expect(readPrompt('Implement bar 1')).toContain('why S1?');
    expect(readPrompt('Test bar 1')).toContain('why C2?');
    expect(outcome).toMatchObject({
      pieces: [{ disagreements: ['C2: the log says otherwise'] }, { disagreements: [] }],
    });
  });

  it('hands over a broken solution once the chain stands, with no second challenge', async () => {
    const { labels, readPrompt } = await replay({ 'Challenge bar': review('S1') });
    expect(readPrompt('Implement bar 1')).toContain('why S1?');
    expect(labels).not.toContain('Challenge bar again 1');
  });

  it('challenges a corrected chain again, on the commit its author built', async () => {
    const { labels, readPrompt, outcome } = await replay({
      'Challenge bar': review('C2'),
      'Challenge bar again 1': reviewWithARun('C6'),
      'Implement bar 2': built('dug'),
    });
    expect(readPrompt('Challenge bar again 1')).toContain('reset --hard abc');
    expect(readPrompt('Implement bar 2')).toContain('why C6?');
    expect(readPrompt('Challenge bar again 2')).toContain('reset --hard dug');
    expect(labels).not.toContain('Challenge list again 1');
    expect(outcome).toMatchObject({ pieces: [{ sha: 'dug' }, {}], stuck: [] });
  });

  it('repairs a solution that does not treat the corrected chain', async () => {
    const { readPrompt } = await replay({
      'Challenge bar': review('C2'),
      'Challenge bar again 1': reviewWithARun('S4'),
    });
    expect(readPrompt('Implement bar 2')).toContain('why S4?');
  });

  it('leaves out a solution whose chain is refused again after its repair', async () => {
    const { outcome } = await replay({
      'Challenge bar': review('C2'),
      'Challenge bar again 1': reviewWithARun('C2'),
      'Challenge bar again 2': reviewWithARun('C2'),
    });
    expect(outcome).toMatchObject({
      stuck: [
        {
          subject: { slug: 'bar' },
          reason: 'refused twice',
          broken: [{ checkpoint: 'C2' }],
          failingRuns: [{ checkpoint: 'C2', ...RUN }],
        },
      ],
    });
  });

  it('leaves mutation and the whole suites to CI', async () => {
    const { readPrompt } = await replay();
    expect(readPrompt('Implement bar 1')).toContain('mutation and the whole suites belong to CI');
    expect(readPrompt('Test bar 1')).toContain('mutation and the whole suites belong to CI');
  });

  it('shows each challenge in a phase of its own', async () => {
    const { phaseOf } = await replay({ 'Challenge bar': review('C2') });
    expect(phaseOf('Analyse bar')).toBe('Analyse');
    expect(phaseOf('Challenge bar')).toBe('Challenge');
    expect(phaseOf('Challenge bar again 1')).toBe('Challenge');
  });

  it('builds nothing again on a remark that shows no failing run, and returns it', async () => {
    const { labels, outcome } = await replay({
      'Challenge bar': review('C2'),
      'Challenge bar again 1': review('C6'),
      'Test bar 1': verdictWithoutARun('T1'),
    });
    expect(labels).not.toContain('Implement bar 2');
    expect(outcome).toMatchObject({
      pieces: [{ remarks: [{ checkpoint: 'T1' }, { checkpoint: 'C6' }] }, { remarks: [] }],
      stuck: [],
    });
  });

  it.each([
    { command: '', output: 'a wrong figure' },
    { command: 'the rule on figures', output: ' ' },
  ])('builds nothing again on a failing run with an empty field', async (hollow) => {
    const { checkpoints } = verdict('T1');
    const { labels, outcome } = await replay({
      'Test bar 1': { checkpoints, failingRuns: [{ checkpoint: 'T1', ...hollow }] },
    });
    expect(labels).not.toContain('Implement bar 2');
    expect(outcome).toMatchObject({
      pieces: [{ remarks: [{ checkpoint: 'T1', failingRuns: [] }] }, {}],
    });
  });

  it('hands the remarks to a repair that a failing run asks for', async () => {
    const { readPrompt } = await replay({
      'Challenge bar': review('C2'),
      'Challenge bar again 1': review('C6'),
      'Test bar 1': verdict('T2'),
    });
    expect(readPrompt('Implement bar 2')).toContain(RUN.command);
    expect(readPrompt('Implement bar 2')).toContain('why C6?');
  });

  it('returns a checkpoint its tester did not judge', async () => {
    const { checkpoints, failingRuns } = verdict();
    const T1 = { grade: 'not-judged', line: 'no phone here', ask: '' };
    const { outcome } = await replay({
      'Test bar 1': { checkpoints: { ...checkpoints, T1 }, failingRuns },
    });
    expect(outcome).toMatchObject({ pieces: [{ remarks: [{ checkpoint: 'T1' }] }, {}] });
  });

  it('builds again on a failing run, whatever grade its checkpoint got', async () => {
    const { labels } = await replay({
      'Test bar 1': { ...verdict(), failingRuns: [{ checkpoint: 'T2', ...RUN }] },
    });
    expect(labels).toContain('Implement bar 2');
  });

  it('sets a build aside on what stopped its author', async () => {
    const failingRuns = [{ command: 'git apply', output: 'patch does not apply' }];
    const { labels, outcome } = await replay({
      'Implement bar 1': { ...built('abc'), failingRuns },
    });
    expect(labels).not.toContain('Test bar 1');
    expect(outcome).toMatchObject({ stuck: [{ reason: 'patch does not apply', failingRuns }] });
  });

  it('starts from the pieces an earlier run wrote, and builds the one already challenged', async () => {
    const refused = [{ checkpoint: 'S5', line: '', ask: 'why S5?' }];
    const { labels, readPrompt } = await replay(
      {},
      {
        ...ARGS,
        groups: [
          { ...BAR, isWritten: true, refused },
          { ...LIST, isWritten: true },
        ],
      },
    );
    expect(labels).toEqual([
      'Challenge list',
      'Implement bar 1',
      'Test bar 1',
      'Implement list 1',
      'Test list 1',
    ]);
    expect(readPrompt('Implement bar 1')).toContain('why S5?');
  });

  it('tests a piece an earlier run built, and repairs it from its commit', async () => {
    const refused = [{ checkpoint: 'C2', line: '', ask: 'why C2?' }];
    const { labels, readPrompt } = await replay(
      { 'Test bar 1': verdict('T2') },
      { ...ARGS, groups: [{ ...BAR, isWritten: true, refused, builtSha: 'built' }] },
    );
    expect(labels).toEqual([
      'Test bar 1',
      'Challenge bar again 1',
      'Implement bar 2',
      'Test bar 2',
      'Challenge bar again 2',
    ]);
    expect(readPrompt('Test bar 1')).toContain('reset --hard built');
    expect(readPrompt('Implement bar 2')).toContain('reset --hard built');
  });

  it('hands over a second cause found inside one friction', async () => {
    const { labels, readPrompt } = await replay({
      'Challenge groups': { groups: [BOTH], changes: [] },
      'Analyse bar': analysed({ ...LIST, frictions: ['f1: the slow part'] }),
    });
    expect(labels).toContain('Test list 1');
    expect(readPrompt('Analyse list')).toContain('a bar in the middle');
  });

  it.each(['bar', 'list'])('analyses a cause handed over under the taken name %s', async (slug) => {
    const alone = { ...LIST, frictions: ['f3'] };
    const { labels, readPrompt } = await replay(
      {
        'Analyse bar': analysed({ ...LIST, slug }),
      },
      {
        ...ARGS,
        frictions: [...ARGS.frictions, { id: 'f3', what: 'a blank page', source: 'the log' }],
        groups: [BOTH, alone],
      },
    );
    expect(labels).toContain(`Test ${slug}-bis 1`);
    expect(readPrompt(`Analyse ${slug}-bis`)).toContain('a slow list');
  });

  it.each([
    ['Analyse bar', null],
    ['Challenge bar', null],
    ['Implement bar 1', null],
    ['Test bar 1', null],
  ])('carries the others to the end when %s gives no answer', async (label, answer) => {
    const { outcome, readPrompt } = await replay({ [label]: answer });
    expect(readPrompt('Implement list 1')).toContain('reset --hard claude/topic');
    expect(outcome).toMatchObject({
      outcome: 'ready-for-the-operator',
      pieces: [{ piece: '/work/list/kaizen.json' }],
      stuck: [{ subject: { slug: 'bar' }, reason: 'no answer' }],
    });
  });

  it('carries the others to the end when an agent throws', async () => {
    const { outcome } = await replay({
      'Analyse bar': Promise.reject(new Error('no space left on device')),
    });
    expect(outcome).toMatchObject({ pieces: [{}], stuck: [{ reason: 'no answer' }] });
  });

  it('asks each agent but the builder to give its worktree back', async () => {
    const { labels, readPrompt } = await replay();
    const keeping = labels.filter((label) => !readPrompt(label)?.includes('give the disk back'));
    expect(keeping).toEqual(['Implement bar 1', 'Implement list 1']);
  });

  it('repairs once what the tester refused, on the commit it refused', async () => {
    const { labels, readPrompt, outcome } = await replay({
      'Test bar 1': verdict('T3'),
      'Implement bar 2': built('fixed'),
    });
    expect(labels).toContain('Test bar 2');
    expect(readPrompt('Implement bar 2')).toContain('reset --hard abc');
    expect(readPrompt('Implement bar 2')).toContain('why T3?');
    expect(outcome).toMatchObject({ pieces: [{ sha: 'fixed' }, {}], stuck: [] });
  });

  it('leaves out a solution refused twice, and builds the others without its commits', async () => {
    const { labels, readPrompt, outcome } = await replay({
      'Test bar 1': verdict('T1'),
      'Test bar 2': verdict('T1'),
    });
    expect(labels).not.toContain('Implement bar 3');
    expect(readPrompt('Implement list 1')).toContain('reset --hard claude/topic');
    expect(outcome).toMatchObject({
      pieces: [{ piece: '/work/list/kaizen.json' }],
      stuck: [{ subject: { slug: 'bar' }, reason: 'refused twice' }],
    });
  });

  it('stops when no solution is left', async () => {
    const failingRuns = [{ command: 'adb devices', output: 'no phone here' }];
    const blocked = { ...analysed(), failingRuns };
    const { outcome, labels } = await replay({ 'Analyse bar': blocked, 'Analyse list': blocked });
    expect(outcome).toMatchObject({
      outcome: 'stopped',
      stuck: [{ reason: 'no phone here', failingRuns }, { reason: 'no phone here' }],
    });
    expect(labels).not.toContain('Implement bar 1');
  });

  it('grades exactly the checkpoints the document numbers', () => {
    const numbered = [...readFileSync(STATIONS_PATH, 'utf8').matchAll(/^- \*\*([CFST]\d)\*\*/gmu)];
    expect(numbered.map(([, id]) => id)).toEqual([...CHAIN, ...FACTS_AND_SOLUTION, ...TEST]);
  });

  it('starts nothing without a friction', async () => {
    const { outcome, labels } = await replay({}, { ...ARGS, frictions: [] });
    expect(outcome).toMatchObject({ outcome: 'not-ready' });
    expect(labels).toEqual([]);
  });
});
