import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

const GATE = 'check-vocabulary-paths.sh';
const GLOSSARY_PATH = 'apps/demo/VOCABULARY.md';
const INVARIANTS_PATH = 'apps/demo/api/src/things/INVARIANTS.md';
const TEST_PATH = 'apps/demo/api/src/things/things.test.ts';
const REPOSITORY_GLOSSARY_PATH = 'docs/VOCABULARY.md';

const GLOSSARY = [
  '# Vocabulary of demo',
  '',
  '## Thing',
  '',
  'One thing the demo talks about.',
  '',
  'Lives in: `api/src/things/`',
  '',
  '- Code: `Thing` (`name`).',
  '',
  'Invariants: `api/src/things/INVARIANTS.md`',
  '',
  'Not to be confused with: a widget.',
  '',
  '## Words we do not use',
  '',
  '- **item** for a thing: it is a **thing**.',
].join('\n');

const INVARIANTS = [
  '# Invariants of demo, in `api/src/things`',
  '',
  '## Thing',
  '',
  '- A thing has a name.',
  '',
  'Held by: `things.test.ts` › refuses a thing with no name',
].join('\n');

const REPOSITORY_GLOSSARY = [
  '# Vocabulary of the repository',
  '',
  '## Glossaries',
  '',
  '- [demo](../apps/demo/VOCABULARY.md)',
  '',
  '## Gate',
  '',
  'A check that stops a change.',
  '',
  'Lives in: `scripts/`',
].join('\n');

const TEST_SOURCE = "it('refuses a thing with no name', () => {});\n";

const VALID_TREE: Readonly<Record<string, string>> = {
  [GLOSSARY_PATH]: GLOSSARY,
  [INVARIANTS_PATH]: INVARIANTS,
  [TEST_PATH]: TEST_SOURCE,
  [REPOSITORY_GLOSSARY_PATH]: REPOSITORY_GLOSSARY,
};

const repositories: string[] = [];

function environmentWithoutGit(): NodeJS.ProcessEnv {
  return Object.fromEntries(
    Object.entries(process.env).filter(([name]) => !name.startsWith('GIT_')),
  );
}

interface GateRun {
  readonly status: number;
  readonly failures: string;
}

function readGate(
  tree: Readonly<Record<string, string>>,
  prepare?: (directory: string, environment: NodeJS.ProcessEnv) => void,
): GateRun {
  const directory = mkdtempSync(join(tmpdir(), 'vocabulary-gate-'));
  repositories.push(directory);
  mkdirSync(join(directory, 'scripts'));
  symlinkSync(resolve(import.meta.dirname, GATE), join(directory, 'scripts', GATE));
  for (const [path, content] of Object.entries(tree)) {
    mkdirSync(dirname(join(directory, path)), { recursive: true });
    writeFileSync(join(directory, path), `${content}\n`);
  }
  const environment = environmentWithoutGit();
  execFileSync('git', ['init', '-q'], { cwd: directory, env: environment });
  prepare?.(directory, environment);
  const run = spawnSync(join(directory, 'scripts', GATE), { encoding: 'utf8', env: environment });
  if (run.status === null) throw run.error ?? new Error(`${GATE} was stopped by ${run.signal}`);
  return { status: run.status, failures: run.stderr };
}

function runGate(...gate: Parameters<typeof readGate>): number {
  return readGate(...gate).status;
}

function invariantsHeldBy(titles: readonly string[]): string {
  const rules = titles.flatMap((title) => [
    '- A thing has a name.',
    '',
    `Held by: \`things.test.ts\` › ${title}`,
    '',
  ]);
  return ['# Invariants of demo, in `api/src/things`', '', '## Thing', '', ...rules].join('\n');
}

function secondTermPointingAt(invariantsPath: string): string {
  return [
    '## Widget',
    '',
    'A box of things.',
    '',
    'Lives in: `api/src/things/`',
    '',
    `Invariants: \`${invariantsPath}\``,
  ].join('\n');
}

function withFile(path: string, content: string): Readonly<Record<string, string>> {
  return { ...VALID_TREE, [path]: content };
}

afterEach(() => {
  for (const directory of repositories.splice(0)) {
    rmSync(directory, { recursive: true, force: true });
  }
});

describe('check-vocabulary-paths.sh', () => {
  it('passes a glossary whose term reaches its invariants and whose invariant names a real test', () => {
    expect(runGate(VALID_TREE)).toBe(0);
  });

  it('refuses a glossary carrying a Held by line', () => {
    const glossary = `${GLOSSARY}\n\nHeld by: \`api/src/things/things.test.ts\` › refuses a thing with no name`;

    expect(runGate(withFile(GLOSSARY_PATH, glossary))).toBe(1);
  });

  it('refuses a rule bullet in a glossary term, and keeps the Code bullet and the words list', () => {
    const glossary = GLOSSARY.replace('- Code:', '- A thing has a name.\n- Code:');

    expect(runGate(withFile(GLOSSARY_PATH, glossary))).toBe(1);
  });

  it('refuses a term whose invariants file holds only another term', () => {
    const glossary = `${secondTermPointingAt('api/src/things/INVARIANTS.md')}\n\n${GLOSSARY}`;

    expect(runGate(withFile(GLOSSARY_PATH, glossary))).toBe(1);
  });

  it('refuses a term whose invariants file is not there', () => {
    const glossary = `${secondTermPointingAt('api/src/widgets/INVARIANTS.md')}\n\n${GLOSSARY}`;

    expect(runGate(withFile(GLOSSARY_PATH, glossary))).toBe(1);
  });

  it('passes a second term whose own section sits in the same invariants file', () => {
    const glossary = `${secondTermPointingAt('api/src/things/INVARIANTS.md')}\n\n${GLOSSARY}`;
    const invariants = `${INVARIANTS}\n\n## Widget\n\n- A widget holds things.\n\nHeld by: \`things.test.ts\` › refuses a thing with no name`;

    expect(runGate({ ...withFile(GLOSSARY_PATH, glossary), [INVARIANTS_PATH]: invariants })).toBe(
      0,
    );
  });

  it('refuses a glossary definition sourced from the comment above', () => {
    const glossary = GLOSSARY.replace('One thing', 'As the comment above says, one thing');

    expect(runGate(withFile(GLOSSARY_PATH, glossary))).toBe(1);
  });

  it('refuses an invariants section no term points at', () => {
    const glossary = GLOSSARY.replace('Invariants: `api/src/things/INVARIANTS.md`\n\n', '');

    expect(runGate(withFile(GLOSSARY_PATH, glossary))).toBe(1);
  });

  it('refuses a Held by line naming a test file that is not there', () => {
    const invariants = INVARIANTS.replace('things.test.ts', 'gone.test.ts');

    expect(runGate(withFile(INVARIANTS_PATH, invariants))).toBe(1);
  });

  it('refuses a Held by line naming a title the test file does not have', () => {
    const invariants = INVARIANTS.replace('with no name', 'with two names');

    expect(runGate(withFile(INVARIANTS_PATH, invariants))).toBe(1);
  });

  it('refuses a Held by line that is not a test file and a title', () => {
    const invariants = `${INVARIANTS}\nHeld by: the things tests`;

    expect(runGate(withFile(INVARIANTS_PATH, invariants))).toBe(1);
  });

  it('refuses an indented Held by line', () => {
    const invariants = INVARIANTS.replace('Held by:', '  Held by:');

    expect(runGate(withFile(INVARIANTS_PATH, invariants))).toBe(1);
  });

  it('refuses an invariant sourced from the comment above', () => {
    const invariants = INVARIANTS.replace('- A thing', '- As the comment above says, a thing');

    expect(runGate(withFile(INVARIANTS_PATH, invariants))).toBe(1);
  });

  it('refuses an invariant sourced from a file header', () => {
    const invariants = INVARIANTS.replace('- A thing', '- The file header says a thing');

    expect(runGate(withFile(INVARIANTS_PATH, invariants))).toBe(1);
  });

  it('refuses an application term living in a folder that is not there', () => {
    const glossary = GLOSSARY.replace('Lives in: `api/src/things/`', 'Lives in: `api/src/gone/`');

    expect(runGate(withFile(GLOSSARY_PATH, glossary))).toBe(1);
  });

  it('refuses a repository term living in a path that is not there', () => {
    const glossary = REPOSITORY_GLOSSARY.replace('Lives in: `scripts/`', 'Lives in: `gone/`');

    expect(runGate(withFile(REPOSITORY_GLOSSARY_PATH, glossary))).toBe(1);
  });

  it('refuses a repository glossary that does not list an application glossary', () => {
    const glossary = REPOSITORY_GLOSSARY.replace('- [demo](../apps/demo/VOCABULARY.md)\n', '');

    expect(runGate(withFile(REPOSITORY_GLOSSARY_PATH, glossary))).toBe(1);
  });

  it('refuses a glossary linked from a definition and not listed under Glossaries', () => {
    const glossary = REPOSITORY_GLOSSARY.replace(
      '- [demo](../apps/demo/VOCABULARY.md)\n',
      '',
    ).replace('A check that stops a change.', 'A check, as in [demo](../apps/demo/VOCABULARY.md).');

    expect(runGate(withFile(REPOSITORY_GLOSSARY_PATH, glossary))).toBe(1);
  });

  it('passes a rule wrapped over two lines and followed by its Held by line', () => {
    const invariants = INVARIANTS.replace(
      '- A thing has a name.',
      '- A thing has a name,\n  so a person can find it again.',
    );

    expect(runGate(withFile(INVARIANTS_PATH, invariants))).toBe(0);
  });

  it('refuses a rule with no Held by line under it', () => {
    const invariants = INVARIANTS.replace(
      '- A thing has a name.',
      '- A thing is never deleted.\n- A thing has a name.',
    );

    expect(runGate(withFile(INVARIANTS_PATH, invariants))).toBe(1);
  });

  it('refuses a rule naming code in backticks', () => {
    const invariants = INVARIANTS.replace('- A thing has a name.', '- `thing.name` is not null.');

    expect(runGate(withFile(INVARIANTS_PATH, invariants))).toBe(1);
  });

  it('refuses a rule over 200 characters', () => {
    const invariants = INVARIANTS.replace(
      '- A thing has a name.',
      `- A thing has a name${', and a name'.repeat(20)}.`,
    );

    expect(runGate(withFile(INVARIANTS_PATH, invariants))).toBe(1);
  });

  it('refuses a line of prose in a section that is neither a rule nor a Held by line', () => {
    const invariants = `${INVARIANTS}\n\nOften confused with a widget.`;

    expect(runGate(withFile(INVARIANTS_PATH, invariants))).toBe(1);
  });

  it('reads the files after a tracked invariants file deleted and not yet staged', () => {
    const otherInvariantsPath = 'apps/demo/api/src/archive/INVARIANTS.md';
    const tree = { ...VALID_TREE, [otherInvariantsPath]: '# Invariants of demo, in widgets' };

    const status = runGate(tree, (directory, environment) => {
      execFileSync('git', ['add', '.'], { cwd: directory, env: environment });
      rmSync(join(directory, otherInvariantsPath));
    });

    expect(status).toBe(0);
  });

  it('reads a test title written between double quotes', () => {
    const invariants = INVARIANTS.replace('refuses a thing with no name', "reads a thing's name");
    const tree = {
      ...withFile(INVARIANTS_PATH, invariants),
      [TEST_PATH]: `it("reads a thing's name", () => {});`,
    };

    expect(runGate(tree)).toBe(0);
  });

  it('passes a rule of 200 characters holding curly apostrophes', () => {
    const rule = `- A thing’s name stays${'x'.repeat(179)}.`;

    expect(
      runGate(withFile(INVARIANTS_PATH, INVARIANTS.replace('- A thing has a name.', rule))),
    ).toBe(0);
  });

  it('refuses a section with no rule under it', () => {
    const invariants = INVARIANTS.replace(
      '- A thing has a name.\n\nHeld by: `things.test.ts` › refuses a thing with no name',
      '',
    );

    expect(runGate(withFile(INVARIANTS_PATH, invariants))).toBe(1);
  });

  it('refuses a Held by line with no rule above it', () => {
    const orphan = 'Held by: `things.test.ts` › refuses a thing with no name';
    const invariants = INVARIANTS.replace('## Thing\n\n', `## Thing\n\n${orphan}\n\n`);

    expect(runGate(withFile(INVARIANTS_PATH, invariants))).toBe(1);
  });

  it('refuses a second Held by line under one rule', () => {
    const invariants = `${INVARIANTS}\nHeld by: \`things.test.ts\` › refuses a thing with no name`;

    expect(runGate(withFile(INVARIANTS_PATH, invariants))).toBe(1);
  });

  it('refuses a test beside the invariants named by its path', () => {
    const invariants = INVARIANTS.replace('`things.test.ts`', '`api/src/things/things.test.ts`');

    expect(runGate(withFile(INVARIANTS_PATH, invariants))).toBe(1);
  });

  it('reads a test in another folder by its path from the application folder', () => {
    const otherTestPath = 'apps/demo/domain/thing.core.test.ts';
    const invariants = INVARIANTS.replace('`things.test.ts`', '`domain/thing.core.test.ts`');
    const tree = { ...withFile(INVARIANTS_PATH, invariants), [otherTestPath]: TEST_SOURCE };

    expect(runGate(tree)).toBe(0);
  });

  it('reads the title of an it.each after its table, and never a describe title', () => {
    const source = [
      "describe('groups things', () => {",
      "  it.each(['a', 'b'])('refuses a thing with no name in %s', () => {});",
      "  it.each(CASES)(\n    'refuses a thing named %s',\n    () => {},\n  );",
      "  it.each(['c', 'd'] as const)('refuses a thing typed %s', () => {});",
      "  it.skipIf(process.env.CI === 'true')('refuses a thing skipped on %s', () => {});",
      "  it.each(CASES.flatMap((one) => [one, [one]]))('refuses a thing spread over %s', () => {});",
      "  it.each(CASES)('refuses a thing curried in %s', (one) => {\n    expect(curry(one)('a text of the body')).toBe(1);\n  });",
      "  it.each(CASES)('refuses a thing in one line of %s', (one) => expect(curry(one)('one line')).toBe(1));",
      "  it.each([{ name: 'a' }].map((one) => ({ ...one })))('refuses a thing braced in %s', () => {});",
      "  it.each<[Name, () => void]>([['c', () => {}]])('refuses a thing of type %s', () => {});",
      "  it.runIf(HAS_DATABASE)(titleOf('a computed title'), () => {});",
      "  it('refuses a thing after a computed title', () => {\n    expect(read('a text after it')).toBe(1);\n  });",
      "  it.each(tableOf(KIND)('wide'))('refuses a thing of a %s table', () => {});",
      "  it.skipIf(IS_CI).each([1])('refuses a thing chained after %s', () => {});",
      "  it('refuses a thing that isn\\'t named', () => {});",
      "  it.todo('names a thing later');",
      '});',
    ].join('\n');
    const read = [
      'refuses a thing with no name in %s',
      'refuses a thing named %s',
      'refuses a thing typed %s',
      'refuses a thing skipped on %s',
      'refuses a thing spread over %s',
      'refuses a thing curried in %s',
      'refuses a thing in one line of %s',
      'refuses a thing braced in %s',
      'refuses a thing of type %s',
      'refuses a thing after a computed title',
      'refuses a thing of a %s table',
      'refuses a thing chained after %s',
      "refuses a thing that isn't named",
    ];
    const unread = [
      'a text of the body',
      'one line',
      'a text after it',
      'a computed title',
      'wide',
      'groups things',
      'names a thing later',
    ];
    const { status, failures } = readGate({
      ...withFile(INVARIANTS_PATH, invariantsHeldBy([...read, ...unread])),
      [TEST_PATH]: source,
    });

    expect(status).toBe(1);
    expect(
      [...failures.matchAll(/a test things\.test\.ts does not have: (.+)/gu)].map(
        ([, title]) => title,
      ),
    ).toEqual(unread);
  });
});
