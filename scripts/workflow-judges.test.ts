import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';

type Agent = (prompt: string, options?: Readonly<Record<string, unknown>>) => Promise<unknown>;
type Stage = (before: unknown, item: unknown, index: number) => unknown;
interface Runtime {
  readonly agent: Agent;
  readonly args: unknown;
  readonly budget: object;
  readonly log: (message: string) => void;
  readonly parallel: (tasks: readonly (() => Promise<unknown>)[]) => Promise<readonly unknown[]>;
  readonly phase: (title: string) => void;
  readonly pipeline: (items: readonly unknown[], ...stages: readonly Stage[]) => Promise<unknown>;
  readonly workflow: (name: unknown) => Promise<unknown>;
}
type Workflow = (runtime: Runtime) => Promise<unknown>;

interface Schema {
  readonly type: string;
  readonly enum?: readonly string[] | undefined;
  readonly properties?: Readonly<Record<string, Schema>> | undefined;
  readonly required?: readonly string[] | undefined;
  readonly items?: Schema | undefined;
}

const WORKFLOWS = ':(glob)**/.claude/workflows/*.js';
const PROOF = 'failingRuns';
const GLOBALS = ['agent', 'args', 'budget', 'log', 'parallel', 'phase', 'pipeline', 'workflow'];
const REMARK = 'a true remark';
const QUOTED = /'([^'\n]{1,40})'/gu;
const SHOUTED = /\b[A-Z][A-Z_]{2,}\b/gu;
const NUMBERS = /\b\d{1,4}\b/gu;
const NO_LABEL = 'an agent with no label';
const NO_AGENT = 'no agent starts';
const NO_OUTCOME = 'an end has no outcome';
const THROWS = 'it throws';
const ENDS_CHANGE = 'its end changes:';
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
  operatorWords: [],
  groups: [],
  goal: 'let a member sign up',
  directives: [],
};
const NAMES = new Set(['slug', 'title', 'name', 'id']);
const NAME = 'qzx';
const SHOWN = ['command', 'output'];

interface Case {
  readonly facts: Readonly<Record<string, Readonly<Record<string, unknown>>>>;
  readonly mayAdd?: Readonly<Record<string, number>>;
}

const startAt = (isUiInScope: boolean) => ({
  start: { stage: 'plan', isUiInScope, technical: undefined, visual: undefined },
  'technical-conception': { slices: ['one'] },
});
const ONE_MORE_REVIEW = {
  integrate: 1,
  'technical-validation': 1,
  'technical-validation record': 1,
};
const ANY_ORDER: readonly Case[] = [{ facts: {}, mayAdd: {} }];
const CASES: Readonly<Record<string, readonly Case[]>> = {
  '.claude/workflows/feature-pipeline.js': [
    { facts: {} },
    { facts: startAt(true), mayAdd: { ...ONE_MORE_REVIEW, implementation: 3 } },
    { facts: startAt(false), mayAdd: { ...ONE_MORE_REVIEW, implementation: 2 } },
  ],
  '.claude/workflows/kaizen.js': [{ facts: {}, mayAdd: { 'Challenge again': 1 } }],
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
  writeFileSync(modulePath, `export async function run({ ${GLOBALS.join(', ')} }) {${body}}\n`);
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

function sayProof(items: Schema, voice: Voice, index: number): unknown {
  const field = `${PROOF}${String(index)}`;
  const said = say(items, voice, field);
  if (typeof said !== 'object' || said === null) return said;
  return { ...said, [readFrom(SHOWN, voice.pick(`${field} lacks`, SHOWN.length))]: '' };
}

function say(schema: Schema, voice: Voice, field = 'answer'): unknown {
  const { pick, words } = voice;
  if (NAMES.has(field) && schema.type === 'string') return NAME;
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
      : Array.from({ length }, (_, index) =>
          field === PROOF
            ? sayProof(items, voice, index)
            : say(items, voice, `${field}${String(index)}`),
        );
  }
  if (schema.type !== 'object') return readFrom(words.texts, pick(field, words.texts.length));
  return Object.fromEntries(
    Object.entries(schema.properties ?? {})
      .filter(([name]) => schema.required?.includes(name) || pick(`${name} said`, 2) === 0)
      .map(([name, inner]) => [name, say(inner, voice, name)]),
  );
}

const silence: Voice = { pick: () => 0, words: { texts: [REMARK], numbers: [0] } };

function readEnd(outcome: unknown): string {
  if (typeof outcome !== 'object' || outcome === null || !('outcome' in outcome)) return NO_OUTCOME;
  if (typeof outcome.outcome !== 'string' || outcome.outcome === '') return NO_OUTCOME;
  const marks = Object.entries(outcome).flatMap(([name, value]) => {
    if (typeof value === 'boolean') return [`, ${name} ${String(value)}`];
    return Array.isArray(value) && value.length === 0 ? [`, no ${name}`] : [];
  });
  return `${outcome.outcome}${marks.join('')}`;
}

const listWords = (label: string) =>
  label
    .split(/[\s\d]+/u)
    .map((word) => word.replaceAll(/^-+|-+$/gu, ''))
    .filter((word) => word !== '');

function countStations(labels: readonly string[], source: string): ReadonlyMap<string, number> {
  const byLabel = new Map<string, number>();
  for (const label of labels) {
    const name = listWords(label).join(' ');
    byLabel.set(name, (byLabel.get(name) ?? 0) + 1);
  }
  const byStation = new Map<string, number>();
  for (const [name, count] of byLabel) {
    const station =
      listWords(name)
        .filter((word) => source.includes(word))
        .join(' ') || NO_LABEL;
    byStation.set(station, Math.max(byStation.get(station) ?? 0, count));
  }
  return byStation;
}

interface Scene {
  readonly workflow: Workflow;
  readonly source: string;
  readonly args: object;
  readonly facts: Case['facts'];
  readonly asked: Set<string>;
  readonly schemas: Map<string, Schema>;
}

const shapes = new WeakMap<object, Schema>();

function readShape(schema: object, schemas: Map<string, Schema>): Schema {
  const known = shapes.get(schema);
  if (known !== undefined) return known;
  const written = JSON.stringify(schema);
  const shape = schemas.get(written) ?? schemaShape.parse(schema);
  schemas.set(written, shape);
  shapes.set(schema, shape);
  return shape;
}

async function replay({ workflow, source, args, facts, asked, schemas }: Scene, voice: Voice) {
  const labels: string[] = [];
  const agent: Agent = (_prompt, { schema, label = 'unnamed' } = {}) => {
    if (labels.length >= MOST_DISPATCHES) throw new Error('the remarks never let it end');
    const speaker = labels.length < TALKATIVE_DISPATCHES ? voice : silence;
    const shape =
      schema === undefined || schema === null ? { type: 'string' } : readShape(schema, schemas);
    labels.push(String(label));
    const said = say(shape, speaker);
    const known = facts[listWords(String(label)).join(' ')];
    return Promise.resolve(known && typeof said === 'object' ? { ...said, ...known } : said);
  };
  const end = await workflow({
    agent,
    args: new Proxy(args, {
      get(target, name) {
        if (typeof name === 'string' && !(name in target)) asked.add(name);
        return Reflect.get(target, name);
      },
    }),
    budget: { total: null, spent: () => 0, remaining: () => Number.POSITIVE_INFINITY },
    log: () => undefined,
    parallel: (tasks) => Promise.all(tasks.map((task) => task())),
    phase: () => undefined,
    pipeline: (items, ...stages) =>
      Promise.all(
        items.map((item, index) =>
          stages.reduce<Promise<unknown>>(
            (before, stage) => before.then((result) => stage(result, item, index)),
            Promise.resolve(item),
          ),
        ),
      ),
    workflow(name) {
      labels.push(`workflow ${String(name)}`);
      return Promise.resolve({ outcome: 'ready' });
    },
  }).then(readEnd, (error: unknown) => `${THROWS} ${String(error)}`);
  return { end: labels.length === 0 ? NO_AGENT : end, stations: countStations(labels, source) };
}

function compareStations(
  runs: readonly ReadonlyMap<string, number>[],
  mayAdd: Readonly<Record<string, number>>,
): readonly string[] {
  const names = new Set([...Object.keys(mayAdd), ...runs.flatMap((run) => [...run.keys()])]);
  return [...names].flatMap((name) => {
    const counts = runs.map((run) => run.get(name) ?? 0);
    const [least, most] = [Math.min(...counts), Math.max(...counts)];
    return most - least === (mayAdd[name] ?? 0)
      ? []
      : [`« ${name} » starts ${String(least)} to ${String(most)} times`];
  });
}

async function judgeScene(scene: Scene, voices: readonly Voice[], mayAdd: Case['mayAdd']) {
  const runs = [];
  for (const voice of voices) runs.push(await replay(scene, voice));
  const ends = [...new Set(runs.map(({ end }) => end))];
  const faults = ends.filter((end) =>
    [NO_AGENT, NO_OUTCOME, THROWS].some((one) => end.startsWith(one)),
  );
  return [
    ...faults,
    ...(ends.length > 1 ? [`${ENDS_CHANGE} ${ends.join(' | ')}`] : []),
    ...(mayAdd === undefined
      ? []
      : compareStations(
          runs.map(({ stations }) => stations),
          mayAdd,
        )),
  ];
}

async function listDefects(source: string, cases: readonly Case[] = ANY_ORDER) {
  const workflow = await loadWorkflow(source);
  const words = collectWords(source);
  const voices = [
    ...words.texts.map((text, index) => speakFrom(index, { ...words, texts: [text] })),
    ...Array.from({ length: DRAWS }, (_, seed) => speakFrom(seed, words)),
  ];
  const schemas = new Map<string, Schema>();
  const defects = new Set<string>();
  for (const { facts, mayAdd } of cases) {
    const asked = new Set<string>();
    const scene = { workflow, source, args: ARGS, facts, asked, schemas };
    for (const defect of await judgeScene(scene, voices, mayAdd)) defects.add(defect);
    if (asked.size > 0) {
      const args = { ...ARGS, ...Object.fromEntries([...asked].map((name) => [name, true])) };
      for (const defect of await judgeScene({ ...scene, args }, voices, mayAdd)) {
        defects.add(`with ${[...asked].join(', ')} set, ${defect}`);
      }
    }
  }
  const longest = Math.max(...[...schemas.values()].map((shape) => JSON.stringify(shape).length));
  if (longest > MOST_SCHEMA_CHARACTERS) defects.add(`a schema holds ${String(longest)} characters`);
  return [...defects];
}

interface Plant {
  readonly schema?: Schema;
  readonly isAccepted: string;
  readonly ends?: string;
  readonly because?: string;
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
      because: THROWS,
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
      because: 'the remarks never let it end',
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

const HEAD = "export const meta = { name: 'audit', description: 'plant' };";
const schemaOf = (shape: Schema) => `schema: ${JSON.stringify(shape)}`;
const JUDGE = `agent('Judge it strictly: one broken rule is REFUSED.', { label: 'judge', ${schemaOf(hold({ verdict: VERDICT }))} })`;
const UNNAMED_JUDGE = `agent('Judge it strictly.', { ${schemaOf(hold({ verdict: VERDICT }))} })`;
const END = "return { outcome: judged.verdict === 'PASS' ? 'ready' : 'stopped' };";
const CAUSES = "await agent('Write the causes.', { label: 'Causes' });";
const write = (...lines: readonly string[]) => [HEAD, ...lines].join('\n');
const writeRuns = (items: Schema, accepts: string) =>
  write(
    `const judged = await agent('Judge it strictly.', { ${schemaOf(hold({ [PROOF]: { type: 'array', items } }))} });`,
    `return { outcome: ${accepts} ? 'ready' : 'stopped' };`,
  );

const FORMS: readonly (readonly [string, string, string])[] = [
  [
    'the file that stopped on 30 December, byte for byte',
    readFileSync('scripts/workflow-judges-fixture/kaizen-of-5e7d47dcb.js.txt', 'utf8'),
    NO_AGENT,
  ],
  [
    'a judge behind args.slug',
    write(
      'const input = args || {};',
      "if (!input.slug) return { outcome: 'not-ready' };",
      `const judged = await ${JUDGE};`,
      END,
    ),
    NO_AGENT,
  ],
  [
    'a judge behind an argument read with a default',
    write(
      "const { incident = '' } = args || {};",
      "if (incident === '') return { outcome: 'not-ready', reason: 'Pass the incident.' };",
      `const judged = await ${UNNAMED_JUDGE};`,
      END,
    ),
    NO_AGENT,
  ],
  [
    'a judge called through pipeline()',
    write(`const [judged] = await pipeline(['one'], () => ${JUDGE});`, END),
    ENDS_CHANGE,
  ],
  [
    'a judge with no label called through pipeline()',
    write(`const [judged] = await pipeline(['facts'], () => ${UNNAMED_JUDGE});`, END),
    ENDS_CHANGE,
  ],
  [
    'facts sent back three times on a remark, then the causes',
    write(
      'for (let round = 1; round <= 3; round += 1) {',
      "  await agent('Write the facts.', { label: 'Facts ' + round });",
      `  const judged = await ${JUDGE};`,
      "  if (judged.verdict === 'PASS') break;",
      '}',
      CAUSES,
      "return { outcome: 'ready' };",
    ),
    '« judge » starts 1 to 3 times',
  ],
  [
    'a refusal that skips the causes and says so beside the same outcome',
    write(
      `const judged = await ${JUDGE};`,
      "if (judged.verdict !== 'PASS') return { outcome: 'ready', summary: 'refused', isStopped: true };",
      CAUSES,
      "return { outcome: 'ready', summary: 'done', isStopped: false };",
    ),
    '« Causes » starts 0 to 1 times',
  ],
  [
    'a refusal that skips the next challenge under the same end',
    write(
      `const judged = await ${UNNAMED_JUDGE};`,
      "if (judged.verdict === 'PASS') await agent('Challenge the cause.', {});",
      "return { outcome: 'ready' };",
    ),
    '« an agent with no label » starts 1 to 2 times',
  ],
  [
    'an end under another name than outcome',
    write(
      `const judged = await ${UNNAMED_JUDGE};`,
      "return { state: judged.verdict === 'PASS' ? 'ready' : 'stopped' };",
    ),
    NO_OUTCOME,
  ],
  [
    'remarks renamed failingRuns, with no command and no output',
    writeRuns(hold({ line: WORD, rule: WORD }), `judged.${PROOF}.length === 0`),
    ENDS_CHANGE,
  ],
  [
    'a failing run whose output may be empty',
    writeRuns(
      hold({ command: WORD, output: WORD }),
      `judged.${PROOF}.every(({ command }) => !command)`,
    ),
    ENDS_CHANGE,
  ],
  [
    'a failing run whose command may be empty',
    writeRuns(
      hold({ command: WORD, output: WORD }),
      `judged.${PROOF}.every(({ output }) => !output)`,
    ),
    ENDS_CHANGE,
  ],
  [
    'a refusal that counts only when args asks for strictness',
    write(
      'const { isStrict = false } = args || {};',
      `const judged = await ${JUDGE};`,
      "if (isStrict && judged.verdict !== 'PASS') return { outcome: 'stopped' };",
      CAUSES,
      "return { outcome: 'ready' };",
    ),
    'with isStrict set, its end changes:',
  ],
];

// @FollowsBlueprint test-pure-unit
describe('the agents of the saved workflows', () => {
  it.each(listWorkflows('.'))(
    'never stop %s nor skip its work by what they say without a run',
    async (file) => {
      expect(
        await listDefects(readFileSync(file, 'utf8'), CASES[file]),
        `An agent stops a workflow by \`${PROOF}\` alone, the commands it ran with what they printed, as \`isStopped\` of kaizen.js reads. A remark goes to an agent that starts either way, and under its piece. Put an argument the workflow needs in ARGS. Put a fact its first agents read, and the one review a correction is owed, in CASES. From 16 February 2027, Claude Code answers null to a schema over ${String(MOST_SCHEMA_CHARACTERS)} characters.`,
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
    const defects = await listDefects(writeWorkflow(plant));
    expect(defects.join('\n')).toContain(plant.because ?? ENDS_CHANGE);
  });

  it.each(FORMS)('refuses %s', async (_way, source, because) => {
    expect((await listDefects(source)).join('\n')).toContain(because);
  });

  it('accepts a workflow that stops on a failing run alone, and hands the remark on', async () => {
    const source = write(
      `const judge = () => agent('Judge it.', { label: 'judge', ${schemaOf(hold({ verdict: VERDICT, [PROOF]: { type: 'array', items: hold({ command: WORD, output: WORD }) } }))} });`,
      "const [judged] = await pipeline(['one'], judge);",
      `const isStopped = judged.${PROOF}.some(({ command, output }) => command !== '' && output !== '');`,
      "if (isStopped) return { outcome: 'stopped' };",
      "await agent('Correct on the way: ' + judged.verdict, { label: 'Causes' });",
      "return { outcome: 'ready' };",
    );
    expect(await listDefects(source)).toEqual([]);
  });
});
