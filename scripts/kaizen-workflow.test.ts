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

function grade(ids: readonly string[], broken: readonly string[] = []) {
  return Object.fromEntries(
    ids.map((id) => [
      id,
      { grade: broken.includes(id) ? 'broken' : 'holds', line: '', ask: `why ${id}?` },
    ]),
  );
}

const gradeChain = (broken: readonly string[], solutionThatChanges: string) =>
  Object.fromEntries(
    Object.entries(grade(CHAIN, broken)).map(([id, one]) => [id, { ...one, solutionThatChanges }]),
  );
const review = (...broken: readonly string[]) => ({
  chain: gradeChain(broken, 'repair the query'),
  checkpoints: grade(FACTS_AND_SOLUTION, broken),
  whys: [],
  whyUnderTheRoot: '',
  notes: [],
});
const verdict = (sendBackTo: string, ...broken: readonly string[]) => ({
  checkpoints: grade(TEST, broken),
  sendBackTo,
});
const passes = verdict('nobody');

const DEFAULTS: readonly (readonly [string, unknown])[] = [
  ['Group', { groups: [BAR, LIST], changes: [] }],
  ['Challenge groups', { groups: [BAR, LIST], changes: [] }],
  ['Analyse', { status: 'done', summary: '', blockedBy: '', handedOver: [] }],
  ['Challenge', review()],
  ['Implement', { status: 'done', sha: 'abc', summary: '', blockedBy: '', leftOut: [] }],
  ['Test', { bar: passes, list: passes }],
];

async function replay(answers: Readonly<Record<string, unknown>> = {}, args: unknown = ARGS) {
  const dispatches: { readonly label: string; readonly prompt: string }[] = [];
  const outcome = await workflow(
    async (prompt, options) => {
      const label = String(options['label']);
      dispatches.push({ label, prompt });
      if (label in answers) return answers[label];
      return DEFAULTS.find(([start]) => label.startsWith(start))?.[1];
    },
    () => undefined,
    () => undefined,
    args,
  );
  const readPrompt = (label: string) => dispatches.find((one) => one.label === label)?.prompt;
  return { outcome, readPrompt, labels: dispatches.map(({ label }) => label) };
}

// @FollowsBlueprint test-pure-unit
describe('the kaizen workflow', () => {
  it('challenges the groups, then each analysis, and tests what one agent built', async () => {
    const { outcome, labels } = await replay();
    expect(labels).toEqual([
      'Group',
      'Challenge groups',
      'Analyse bar 1',
      'Analyse list 1',
      'Challenge bar 1',
      'Challenge list 1',
      'Implement 1',
      'Test 1',
    ]);
    expect(outcome).toEqual({
      outcome: 'ready-for-the-operator',
      sha: 'abc',
      pieces: ['/work/bar/kaizen.json', '/work/list/kaizen.json'],
      stuck: [],
    });
  });

  it('analyses the groups as the challenger leaves them', async () => {
    const { labels } = await replay({
      'Challenge groups': { groups: [BOTH], changes: ['one height'] },
      'Test 1': { bar: passes },
    });
    expect(labels).not.toContain('Analyse list 1');
  });

  it('gives a friction no group took an analysis of its own', async () => {
    const { labels } = await replay({
      'Challenge groups': { groups: [BAR], changes: [] },
      'Test 1': { bar: passes, 'friction-f2': passes },
    });
    expect(labels).toContain('Analyse friction-f2 1');
  });

  it('sends back the chain alone when both the chain and the solution are broken', async () => {
    const { readPrompt } = await replay({ 'Challenge bar 1': review('C2', 'S1') });
    expect(readPrompt('Analyse bar 2')).toContain('why C2?');
    expect(readPrompt('Analyse bar 2')).not.toContain('why S1?');
  });

  it('sends back a solution that misses the root once the chain stands', async () => {
    const { readPrompt } = await replay({ 'Challenge bar 1': review('S1') });
    expect(readPrompt('Analyse bar 2')).toContain('why S1?');
  });

  it('carries a wrong fact to the next hand without a refusal', async () => {
    const { labels, readPrompt } = await replay({ 'Challenge bar 1': review('F1') });
    expect(labels).not.toContain('Analyse bar 2');
    expect(readPrompt('Implement 1')).toContain('why F1?');
  });

  it('accepts a chain whose deeper cause leaves the solution as it is', async () => {
    const { labels, readPrompt } = await replay({
      'Challenge bar 1': { ...review(), chain: gradeChain(['C5'], '') },
    });
    expect(labels).not.toContain('Analyse bar 2');
    expect(readPrompt('Implement 1')).toContain('why C5?');
  });

  it('starts from the pieces an earlier run wrote', async () => {
    const { labels } = await replay(
      { 'Challenge bar 1': review('C1') },
      { ...ARGS, groups: [BAR, LIST].map((group) => ({ ...group, isWritten: true })) },
    );
    expect(labels).toEqual([
      'Challenge bar 1',
      'Challenge list 1',
      'Analyse bar 2',
      'Challenge bar 2',
      'Implement 1',
      'Test 1',
    ]);
  });

  it('takes a written piece back on what refused it, and analyses a group with no piece', async () => {
    const refused = [{ checkpoint: 'S5', line: '', ask: 'why S5?' }];
    const { labels, readPrompt } = await replay(
      {},
      { ...ARGS, groups: [{ ...BAR, isWritten: true, refused }, LIST] },
    );
    expect(labels.slice(0, 2)).toEqual(['Analyse bar 1', 'Analyse list 1']);
    expect(readPrompt('Analyse bar 1')).toContain('why S5?');
  });

  it('hands over a second cause found inside one friction', async () => {
    const { labels, readPrompt } = await replay({
      'Challenge groups': { groups: [BOTH], changes: [] },
      'Analyse bar 1': {
        status: 'done',
        summary: '',
        blockedBy: '',
        handedOver: [{ ...LIST, frictions: ['f1: the slow part'] }],
      },
    });
    expect(labels).toContain('Analyse list 1');
    expect(readPrompt('Analyse list 1')).toContain('a bar in the middle');
  });

  it('carries the others to the end when one agent dies', async () => {
    const { outcome } = await replay({
      'Analyse bar 1': Promise.reject(new Error('no space left on device')),
      'Test 1': { list: passes },
    });
    expect(outcome).toMatchObject({
      outcome: 'ready-for-the-operator',
      stuck: [{ reason: 'no answer' }],
    });
  });

  it('asks each agent but the builder to give its worktree back', async () => {
    const { labels, readPrompt } = await replay();
    const keeping = labels.filter((label) => !readPrompt(label)?.includes('give the disk back'));
    expect(keeping).toEqual(['Implement 1']);
  });

  it('hands the wrong facts back with a chain that is refused', async () => {
    const { readPrompt } = await replay({ 'Challenge bar 1': review('C1', 'F2') });
    expect(readPrompt('Analyse bar 2')).toContain('why F2?');
  });

  it('hands the frictions of another cause to another agent', async () => {
    const { labels, outcome } = await replay({
      'Challenge groups': { groups: [BOTH], changes: [] },
      'Analyse bar 1': { status: 'done', summary: '', blockedBy: '', handedOver: [LIST] },
    });
    expect(labels).toContain('Analyse list 1');
    expect(outcome).toMatchObject({ outcome: 'ready-for-the-operator' });
  });

  const barIsRefused = {
    'Challenge bar 1': review('C5'),
    'Challenge bar 2': review('C5'),
    'Challenge bar 3': review('C5'),
  };

  it('carries the others to the end when one analysis is refused three times', async () => {
    const { outcome, labels, readPrompt } = await replay({
      ...barIsRefused,
      'Test 1': { list: passes },
    });
    expect(labels).not.toContain('Analyse bar 4');
    expect(readPrompt('Implement 1')).not.toContain('/work/bar/');
    expect(outcome).toMatchObject({
      outcome: 'ready-for-the-operator',
      pieces: ['/work/list/kaizen.json'],
      stuck: [{ subject: { slug: 'bar' }, reason: 'refused three times' }],
    });
  });

  it('stops before any code when no analysis is accepted', async () => {
    const { outcome, labels } = await replay({
      'Challenge groups': { groups: [BOTH], changes: [] },
      ...barIsRefused,
    });
    expect(outcome).toMatchObject({ outcome: 'stopped', stuck: [{ subject: { slug: 'bar' } }] });
    expect(labels).not.toContain('Implement 1');
  });

  it('tests the others when one solution cannot be built', async () => {
    const leftOut = [{ slug: 'bar', reason: 'no phone here' }];
    const { outcome, readPrompt } = await replay({
      'Implement 1': { status: 'done', sha: 'abc', summary: '', blockedBy: '', leftOut },
      'Test 1': { list: passes },
    });
    expect(readPrompt('Test 1')).not.toContain('/work/bar/');
    expect(outcome).toMatchObject({ stuck: [{ reason: 'no phone here' }] });
  });

  it('sends a badly built solution back to the implementation alone', async () => {
    const { labels, readPrompt } = await replay({
      'Test 1': { bar: verdict('implementation', 'T3'), list: passes },
    });
    expect(labels.slice(8)).toEqual(['Implement 2', 'Test 2']);
    expect(readPrompt('Implement 2')).toContain('why T3?');
  });

  it('sends a defect that still finds a way back to its cause', async () => {
    const { labels, readPrompt } = await replay({
      'Test 1': { bar: verdict('cause', 'T2'), list: passes },
    });
    expect(labels.slice(8)).toEqual(['Analyse bar 1', 'Challenge bar 1', 'Implement 2', 'Test 2']);
    expect(readPrompt('Implement 2')).toContain('why T2?');
  });

  it('takes out a solution the tester refused three times, and keeps the others', async () => {
    const refused = { bar: verdict('implementation', 'T1'), list: passes };
    const { outcome, readPrompt } = await replay({
      'Test 1': refused,
      'Test 2': refused,
      'Test 3': refused,
      'Test 4': { list: passes },
    });
    expect(readPrompt('Implement 4')).toContain('given up. Take their commits out');
    expect(readPrompt('Implement 4')).not.toContain('why T1?');
    expect(outcome).toMatchObject({
      outcome: 'ready-for-the-operator',
      pieces: ['/work/list/kaizen.json'],
      stuck: [{ subject: { slug: 'bar' } }],
    });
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
