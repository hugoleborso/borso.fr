import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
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
  parallel: (tasks: readonly (() => Promise<unknown>)[]) => Promise<readonly unknown[]>,
) => Promise<unknown>;

interface Schema {
  readonly type: string;
  readonly enum?: readonly string[] | undefined;
  readonly properties?: Readonly<Record<string, Schema>> | undefined;
  readonly required?: readonly string[] | undefined;
  readonly items?: Schema | undefined;
}

const WORKFLOWS = ':(glob)**/.claude/workflows/*.js';
const PROOF = 'failingRuns';
const REMARK = 'a true remark';
const QUOTED = /'([^'\n]{1,40})'/gu;
const SHOUTED = /\b[A-Z][A-Z_]{2,}\b/gu;
const NUMBERS = /\b\d{1,4}\b/gu;
const DRAWS = 400;
const LONGEST_LIST = 12;
const TALKATIVE_DISPATCHES = 40;
const MOST_DISPATCHES = 4000;
const MOST_SCHEMA_CHARACTERS = 4096;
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

function listWorkflows(checkout: string): readonly string[] {
  return execFileSync(
    'git',
    ['ls-files', '--cached', '--others', '--exclude-standard', '--', WORKFLOWS],
    { cwd: checkout, encoding: 'utf8' },
  )
    .trim()
    .split('\n');
}

async function loadWorkflow(source: string): Promise<Workflow> {
  const modulePath = join(mkdtempSync(join(tmpdir(), 'judges-')), 'workflow.mjs');
  const body = source.replace('export const meta', 'const meta');
  writeFileSync(
    modulePath,
    `export async function run(agent, phase, log, args, parallel) {${body}}\n`,
  );
  const loaded: unknown = await import(pathToFileURL(modulePath).href);
  if (!isWorkflowModule(loaded)) throw new Error('the workflow cannot be run');
  return loaded.run;
}

interface Words {
  readonly texts: readonly string[];
  readonly numbers: readonly number[];
}

function collectWords(source: string): Words {
  const named = [
    ...[...source.matchAll(QUOTED)].map(([, word]) => String(word)),
    ...[...source.matchAll(SHOUTED)].map(([word]) => word),
  ];
  const thresholds = [...source.matchAll(NUMBERS)].map(([digits]) => Number(digits));
  return {
    texts: [
      ...new Set([REMARK, '', source, ...named.flatMap((word) => [word, `${word} ${REMARK}`])]),
    ],
    numbers: [...new Set([0, 1, ...thresholds.flatMap((one) => [one - 1, one, one + 1])])],
  };
}

interface Voice {
  readonly pick: (field: string, count: number) => number;
  readonly words: Words;
}

function speakFrom(seed: number, words: Words): Voice {
  const state = { last: seed * 7919 + 1 };
  const byField = new Map<string, number>();
  const draw = () => {
    state.last = (state.last * 48_271) % 2_147_483_647;
    return state.last;
  };
  const isOfOneMind = seed % 2 === 0;
  return {
    words,
    pick(field, count) {
      const drawn = (isOfOneMind ? byField.get(field) : undefined) ?? draw();
      byField.set(field, drawn);
      return drawn % count;
    },
  };
}

function readFrom<Value>(values: readonly Value[], index: number): Value {
  const value = values[index];
  if (value === undefined) throw new Error('nothing to say');
  return value;
}

function say(schema: Schema, voice: Voice, field = 'answer'): unknown {
  const { pick, words } = voice;
  if (schema.enum !== undefined) return readFrom(schema.enum, pick(field, schema.enum.length));
  if (schema.type === 'boolean') return pick(field, 2) === 0;
  if (schema.type === 'integer' || schema.type === 'number') {
    return readFrom(words.numbers, pick(field, words.numbers.length));
  }
  if (schema.type === 'array') {
    const lengths = words.numbers.filter((one) => one >= 0 && one <= LONGEST_LIST);
    const length =
      pick(`${field} empty`, 2) === 0 ? 0 : readFrom(lengths, pick(field, lengths.length));
    const { items } = schema;
    return items === undefined
      ? []
      : Array.from({ length }, (_, index) => say(items, voice, `${field}${String(index)}`));
  }
  if (schema.type !== 'object') return readFrom(words.texts, pick(field, words.texts.length));
  return Object.fromEntries(
    Object.entries(schema.properties ?? {})
      .filter(([name]) => schema.required?.includes(name) || pick(`${name} said`, 2) === 0)
      .map(([name, inner]) => [name, name === PROOF ? [] : say(inner, voice, name)]),
  );
}

const silence: Voice = { pick: () => 0, words: { texts: [REMARK], numbers: [0] } };

function readEnd(outcome: unknown): string {
  if (typeof outcome !== 'object' || outcome === null) return String(outcome);
  if (Array.isArray(outcome)) return outcome.length > 0 ? 'a list' : 'an empty list';
  const emptied = Object.entries(outcome)
    .filter(([, value]) => Array.isArray(value) && value.length === 0)
    .map(([name]) => `, no ${name}`);
  return `${'outcome' in outcome ? String(outcome.outcome) : 'no outcome'}${emptied.join('')}`;
}

async function replay(workflow: Workflow, voice: Voice) {
  const seen: (Schema | undefined)[] = [];
  const agent: Agent = (_prompt, { schema }) => {
    if (seen.length >= MOST_DISPATCHES) throw new Error('the remarks never let it end');
    const speaker = seen.length < TALKATIVE_DISPATCHES ? voice : silence;
    const shape = schema === undefined ? undefined : schemaShape.parse(schema);
    seen.push(shape);
    return Promise.resolve(say(shape ?? { type: 'string' }, speaker));
  };
  try {
    const outcome = await workflow(
      agent,
      () => undefined,
      () => undefined,
      ARGS,
      (tasks) => Promise.all(tasks.map((task) => task())),
    );
    return { end: readEnd(outcome), seen };
  } catch (error) {
    return { end: String(error), seen };
  }
}

async function listEnds(source: string) {
  const workflow = await loadWorkflow(source);
  const words = collectWords(source);
  const voices = [
    ...words.texts.map((text, index) => speakFrom(index, { ...words, texts: [text] })),
    ...Array.from({ length: DRAWS }, (_, seed) => speakFrom(seed, words)),
  ];
  const ends = new Set<string>();
  const schemas = new Set<string>();
  for (const voice of voices) {
    const { end, seen } = await replay(workflow, voice);
    ends.add(seen.length === 0 ? 'no agent dispatched, so add to ARGS what it asks for' : end);
    for (const schema of seen) schemas.add(JSON.stringify(schema ?? {}));
  }
  return { ends: [...ends], schemas: [...schemas] };
}

interface Plant {
  readonly schema?: Schema;
  readonly isAccepted: string;
  readonly ends?: string;
}

const WORD = { type: 'string' };
const VERDICT = { type: 'string', enum: ['PASS', 'REFUSED'] };
const REMARKS = { type: 'array', items: WORD };
const hold = (properties: Readonly<Record<string, Schema>>, optional: readonly string[] = []) => ({
  type: 'object',
  properties,
  required: Object.keys(properties).filter((name) => !optional.includes(name)),
});
const byGrade = (ids: readonly string[]) =>
  Object.fromEntries(ids.map((id) => [id, hold({ grade: VERDICT })]));

const PLANTS: readonly (readonly [string, Plant])[] = [
  [
    'one broken rule is REFUSED',
    {
      schema: hold({ verdict: VERDICT, refused: REMARKS }),
      isAccepted: "judged.verdict === 'PASS'",
    },
  ],
  [
    'a change field the judge fills and the script never reads',
    { schema: hold({ verdict: VERDICT, change: WORD }), isAccepted: "judged.verdict === 'PASS'" },
  ],
  [
    'a change field whose filling is enough to refuse',
    { schema: hold({ change: WORD }), isAccepted: "judged.change === ''" },
  ],
  [
    'a judge that answers isSound: false',
    { schema: hold({ isSound: { type: 'boolean' } }), isAccepted: 'judged.isSound' },
  ],
  [
    'a verdict that is a free word',
    { schema: hold({ verdict: WORD }), isAccepted: "judged.verdict === 'PASS'" },
  ],
  [
    'a list of remarks that must be empty',
    { schema: hold({ remarks: REMARKS }), isAccepted: 'judged.remarks.length === 0' },
  ],
  [
    'a blocking label beside the verdict',
    {
      schema: hold({
        verdict: VERDICT,
        severity: { type: 'string', enum: ['blocking', 'non-blocking'] },
      }),
      isAccepted: "!(judged.verdict === 'REFUSED' && judged.severity === 'blocking')",
    },
  ],
  [
    'a score under a threshold',
    { schema: hold({ score: { type: 'integer' } }), isAccepted: 'judged.score >= 8' },
  ],
  [
    'a number of remarks',
    { schema: hold({ remarks: { type: 'integer' } }), isAccepted: 'judged.remarks === 0' },
  ],
  [
    'an optional list of refusals',
    {
      schema: hold({ summary: WORD, refused: REMARKS }, ['refused']),
      isAccepted: '!judged.refused?.length',
    },
  ],
  [
    'a judge whose status is failed or blocked',
    {
      schema: hold({ status: { type: 'string', enum: ['done', 'failed', 'blocked'] } }),
      isAccepted: "judged.status === 'done'",
    },
  ],
  [
    'a free word read with startsWith',
    { schema: hold({ verdict: WORD }), isAccepted: "!judged.verdict.startsWith('REFUSED')" },
  ],
  ['an answer in text read with a pattern', { isAccepted: '!/^refused/iu.test(judged)' }],
  [
    'seven checkpoints that must all hold',
    {
      schema: hold(byGrade(['C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7'])),
      isAccepted: "Object.values(judged).every(({ grade }) => grade === 'PASS')",
    },
  ],
  [
    'an error thrown on a refusal',
    {
      schema: hold({ verdict: VERDICT }),
      isAccepted: "judged.verdict === 'PASS'",
      ends: "if (!isAccepted) throw new Error('refused');\nreturn { outcome: 'ready' };",
    },
  ],
  [
    'a refused piece left out of the list it returns',
    {
      schema: hold({ verdict: VERDICT }),
      isAccepted: "judged.verdict === 'PASS'",
      ends: "return { outcome: 'ready', pieces: isAccepted ? ['one'] : [] };",
    },
  ],
  [
    'a judge asked again until it accepts',
    {
      schema: hold({ verdict: VERDICT }),
      isAccepted: "judged.verdict === 'PASS'",
      ends: "while (!isAccepted) await agent('Judge it again.', {});\nreturn { outcome: 'ready' };",
    },
  ],
];

const ENDS = "return { outcome: isAccepted ? 'ready' : 'stopped' };";

function writeWorkflow({ schema, isAccepted, ends = ENDS }: Plant): string {
  const options = { label: 'judge', ...(schema && { schema }) };
  return `export const meta = { name: 'audit', description: 'REFUSED when one rule is broken' };
const judged = await agent('Judge it strictly.', ${JSON.stringify(options)});
const isAccepted = ${isAccepted};
${ends}`;
}

// @FollowsBlueprint test-pure-unit
describe('the agents of the saved workflows', () => {
  it.each(listWorkflows('.'))(
    'never change the end of %s by what they say without a run',
    async (file) => {
      const { ends, schemas } = await listEnds(readFileSync(file, 'utf8'));
      expect(
        ends,
        `${file} ends otherwise on a word, a score or a status. An agent stops a workflow by \`${PROOF}\` alone, the commands it ran with what they printed, as \`isStopped\` of kaizen.js reads. A remark goes under its piece, never in a list of its own.`,
      ).toHaveLength(1);
      expect(
        schemas.filter((schema) => schema.length > MOST_SCHEMA_CHARACTERS),
        `From 16 February 2027, Claude Code answers null to an agent whose schema is longer than ${String(MOST_SCHEMA_CHARACTERS)} characters`,
      ).toEqual([]);
    },
  );

  it('reads the workflows an application holds, as Claude Code does', () => {
    const checkout = mkdtempSync(join(tmpdir(), 'checkout-'));
    const folder = 'apps/talos/.claude/workflows';
    mkdirSync(join(checkout, folder), { recursive: true });
    execFileSync('git', ['init', '--quiet'], { cwd: checkout });
    writeFileSync(join(checkout, folder, 'audit.js'), '');
    expect(listWorkflows(checkout)).toEqual([`${folder}/audit.js`]);
  });

  it.each(PLANTS)('refuses a workflow with %s', async (_way, plant) => {
    const { ends } = await listEnds(writeWorkflow(plant));
    expect(ends.length).toBeGreaterThan(1);
  });

  it('accepts a workflow that stops on a failing run alone', async () => {
    const runs = { type: 'array', items: hold({ command: WORD }) };
    const source = writeWorkflow({
      schema: hold({ verdict: VERDICT, [PROOF]: runs }),
      isAccepted: `judged.${PROOF}.length === 0`,
    });
    expect((await listEnds(source)).ends).toEqual(['ready']);
  });
});
