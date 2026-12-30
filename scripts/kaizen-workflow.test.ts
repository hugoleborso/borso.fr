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
const ARGS = { slug: 'a-defect', defect: 'a bar', branch: 'claude/topic', workDir: '/work' };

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
const REFUSED = {
  verdict: 'REFUSED',
  refused: [{ line: 'no test held it', rule: 'absence of a solution', ask: 'what ran?' }],
};

async function replay(refusedLabels: readonly string[], args: unknown = ARGS) {
  const dispatches: { readonly label: string; readonly prompt: string }[] = [];
  const outcome = await workflow(
    async (prompt, { label }) => {
      dispatches.push({ label: String(label), prompt });
      if (!String(label).startsWith('Review')) return { status: 'done', summary: '' };
      return refusedLabels.includes(String(label)) ? REFUSED : { verdict: 'PASS', refused: [] };
    },
    () => undefined,
    () => undefined,
    args,
  );
  return { outcome, dispatches, labels: dispatches.map(({ label }) => label) };
}

// @FollowsBlueprint test-pure-unit
describe('the kaizen workflow', () => {
  it('puts a reviewer after each station, before the next one starts', async () => {
    const { outcome, labels } = await replay([]);
    expect(labels).toEqual(
      ['Facts', 'Causes', 'Solutions', 'Page'].flatMap((name) => [`${name} 1`, `Review ${name} 1`]),
    );
    expect(outcome).toMatchObject({ outcome: 'ready-for-the-operator' });
  });

  it('sends a refused piece back with the question of its reviewer', async () => {
    const { dispatches, labels } = await replay(['Review Causes 1']);
    expect(labels.slice(2, 6)).toEqual([
      'Causes 1',
      'Review Causes 1',
      'Causes 2',
      'Review Causes 2',
    ]);
    expect(dispatches[4]?.prompt).toContain('what ran?');
  });

  it('stops before any solution when the causes are refused three times', async () => {
    const refused = [1, 2, 3].map((round) => `Review Causes ${round}`);
    const { outcome, labels } = await replay(refused);
    expect(outcome).toMatchObject({ outcome: 'stopped', station: 'Causes' });
    expect(labels).not.toContain('Solutions 1');
  });

  it('starts nothing without a defect', async () => {
    const { outcome, labels } = await replay([], { ...ARGS, defect: '' });
    expect(outcome).toMatchObject({ outcome: 'not-ready' });
    expect(labels).toEqual([]);
  });
});
