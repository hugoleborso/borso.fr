import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';

type Agent = (prompt: string, options: Readonly<Record<string, unknown>>) => Promise<unknown>;
type Workflow = (
  agent: Agent,
  phase: (title: string) => void,
  log: (message: string) => void,
  args: unknown,
) => Promise<unknown>;

interface Schema {
  readonly type: string;
  readonly enum?: readonly string[] | undefined;
  readonly properties?: Readonly<Record<string, Schema>> | undefined;
  readonly required?: readonly string[] | undefined;
  readonly items?: Schema | undefined;
}

const FOLDER = '.claude/workflows';
const BODY_START = '\nconst input';
const PROOF = 'failingRuns';
const OWN_STATUSES = new Set(['done', 'question', 'blocked', 'failed']);
const COMPARED_WORD = /[!=]== '([^'\n]*)'/gu;
const MOST_DISPATCHES = 400;
const ARGS = {
  specPath: 'docs/features/pragma/sign-up/spec/spec.md',
  frictions: [{ id: 'f1', what: 'a bar in the middle', source: 'Sentry' }],
  branch: 'claude/topic',
  workDir: '/work',
};

const schemaShape: z.ZodType<Schema> = z.lazy(() =>
  z.object({
    type: z.string(),
    enum: z.array(z.string()).optional(),
    properties: z.record(z.string(), schemaShape).optional(),
    required: z.array(z.string()).optional(),
    items: schemaShape.optional(),
  }),
);

function isWorkflowModule(loaded: unknown): loaded is { readonly run: Workflow } {
  return typeof loaded === 'object' && loaded !== null && 'run' in loaded;
}

async function loadWorkflow(source: string): Promise<Workflow> {
  const modulePath = join(mkdtempSync(join(tmpdir(), 'judges-')), 'workflow.mjs');
  writeFileSync(
    modulePath,
    `export async function run(agent, phase, log, args) {${source.slice(source.indexOf(BODY_START))}}\n`,
  );
  const loaded: unknown = await import(pathToFileURL(modulePath).href);
  if (!isWorkflowModule(loaded)) throw new Error('the workflow no longer opens with its meta');
  return loaded.run;
}

const listFields = ({ properties = {}, required = [] }: Schema) =>
  required.map((name): readonly [string, Schema] => [name, properties[name] ?? { type: 'string' }]);

const isOwnStatus = (values: readonly string[]) => values.every((value) => OWN_STATUSES.has(value));

function countChoices(schema: Schema): number {
  if (schema.type === 'boolean') return 2;
  if (schema.enum !== undefined) return isOwnStatus(schema.enum) ? 1 : schema.enum.length;
  const inner = schema.items ? [schema.items] : listFields(schema).map(([, field]) => field);
  return Math.max(1, ...inner.map(countChoices));
}

const isWorker = (schema: Schema) =>
  schema.required?.includes('status') === true && countChoices(schema) === 1;

interface Voice {
  readonly choice: number;
  readonly text: string;
}

function remarkWithoutARun(schema: Schema, voice: Voice): unknown {
  const { choice, text } = voice;
  if (schema.enum !== undefined) {
    return isOwnStatus(schema.enum) ? 'done' : schema.enum[choice % schema.enum.length];
  }
  if (schema.type === 'boolean') return choice % 2 === 0;
  if (schema.type === 'integer' || schema.type === 'number') return 0;
  if (schema.type === 'array') {
    return schema.items && text !== '' ? [remarkWithoutARun(schema.items, voice)] : [];
  }
  if (schema.type !== 'object') return text;
  return Object.fromEntries(
    listFields(schema).map(([name, field]) => [
      name,
      name === PROOF ? [] : remarkWithoutARun(field, voice),
    ]),
  );
}

const finishWork = (schema: Schema) =>
  Object.fromEntries(
    listFields(schema).map(([name, field]) => [
      name,
      field.type === 'array' ? [] : remarkWithoutARun(field, { choice: 0, text: 'the work' }),
    ]),
  );

const readEnd = (outcome: unknown) =>
  typeof outcome === 'object' && outcome !== null && 'outcome' in outcome
    ? outcome.outcome
    : outcome;

async function replay(workflow: Workflow, voice: Voice) {
  const choices: number[] = [];
  const outcome = await workflow(
    (_prompt, options) => {
      if (choices.length >= MOST_DISPATCHES) throw new Error('the remarks never stop it');
      if (options['schema'] === undefined) {
        choices.push(1);
        return Promise.resolve('a true remark');
      }
      const schema = schemaShape.parse(options['schema']);
      choices.push(countChoices(schema));
      return Promise.resolve(
        isWorker(schema) ? finishWork(schema) : remarkWithoutARun(schema, voice),
      );
    },
    () => undefined,
    () => undefined,
    ARGS,
  );
  return { end: readEnd(outcome), choices };
}

async function listEnds(source: string) {
  const workflow = await loadWorkflow(source);
  const compared = [...source.matchAll(COMPARED_WORD)].map(([, word]) => String(word));
  const texts = [...new Set(['a true remark', '', ...compared])];
  const { choices } = await replay(workflow, { choice: 0, text: 'a true remark' });
  const ends = new Set<unknown>();
  for (const text of texts) {
    for (let choice = 0; choice < Math.max(0, ...choices); choice += 1) {
      ends.add((await replay(workflow, { choice, text })).end);
    }
  }
  return { dispatched: choices.length, ends: [...ends] };
}

interface Plant {
  readonly answers: Readonly<Record<string, Schema>>;
  readonly isAccepted: string;
}

const WORD = { type: 'string' };
const VERDICT = { type: 'string', enum: ['PASS', 'REFUSED'] };
const REMARKS = { type: 'array', items: WORD };
const PLANTS: readonly (readonly [string, Plant])[] = [
  [
    'one broken rule is REFUSED',
    { answers: { verdict: VERDICT, refused: REMARKS }, isAccepted: "judged.verdict === 'PASS'" },
  ],
  [
    'a change field the judge fills and the script never reads',
    { answers: { verdict: VERDICT, change: WORD }, isAccepted: "judged.verdict === 'PASS'" },
  ],
  [
    'a change field whose filling is enough to refuse',
    { answers: { change: WORD }, isAccepted: "judged.change === ''" },
  ],
  [
    'a judge that answers isSound: false',
    { answers: { isSound: { type: 'boolean' } }, isAccepted: 'judged.isSound' },
  ],
  [
    'a verdict that is a free word',
    { answers: { verdict: WORD }, isAccepted: "judged.verdict === 'PASS'" },
  ],
  [
    'a list of remarks that must be empty',
    { answers: { remarks: REMARKS }, isAccepted: 'judged.remarks.length === 0' },
  ],
];

function writeWorkflow({ answers, isAccepted }: Plant): string {
  const schema = { type: 'object', properties: answers, required: Object.keys(answers) };
  return `${BODY_START} = args;
const judged = await agent('Judge it strictly.', { label: 'judge', schema: ${JSON.stringify(schema)} });
return { outcome: ${isAccepted} ? 'ready' : 'stopped', input };`;
}

// @FollowsBlueprint test-pure-unit
describe('the judges of the saved workflows', () => {
  const files = readdirSync(FOLDER).filter((name) => name.endsWith('.js'));

  it.each(files)('never hold %s back by a remark that shows no failing run', async (file) => {
    const { dispatched, ends } = await listEnds(readFileSync(join(FOLDER, file), 'utf8'));
    expect(
      dispatched,
      `${file} dispatched no agent, so add what it asks for to ARGS`,
    ).toBeGreaterThan(0);
    expect(
      ends,
      `${file} ends otherwise when a judge only remarks. A judge holds a piece back by \`${PROOF}\`, the commands it ran with what they printed, as \`grades\` of kaizen.js asks.`,
    ).toHaveLength(1);
  });

  it.each(PLANTS)('refuses a workflow with %s', async (_way, plant) => {
    const { ends } = await listEnds(writeWorkflow(plant));
    expect(new Set(ends)).toEqual(new Set(['ready', 'stopped']));
  });

  it('accepts a workflow that stops on a failing run alone', async () => {
    const runs = {
      type: 'array',
      items: { type: 'object', properties: { command: WORD }, required: ['command'] },
    };
    const source = writeWorkflow({
      answers: { verdict: VERDICT, [PROOF]: runs },
      isAccepted: `judged.${PROOF}.length === 0`,
    });
    expect((await listEnds(source)).ends).toEqual(['ready']);
  });
});
