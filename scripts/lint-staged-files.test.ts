import { spawnSync } from 'node:child_process';
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const ROOT = resolve(import.meta.dirname, '..');
const GATE = 'scripts/lint-staged-files.sh';
const SOURCES = 'apps/web/site/src';
const READS_WIDENED = `${SOURCES}/reads-widened.ts`;

const PLUGIN = `export default {
  meta: { name: 'house' },
  rules: {
    'no-debt': {
      create: (context) => ({
        Identifier: (node) => {
          if (node.name === 'debt') context.report({ node, message: 'debt' });
        },
      }),
    },
  },
};
`;

const CONFIGURATION = {
  plugins: ['typescript'],
  jsPlugins: [{ name: 'house', specifier: './lint-rules/house.js' }],
  options: { typeAware: true, denyWarnings: true, reportUnusedDisableDirectives: 'error' },
  categories: { correctness: 'off' },
  rules: {
    'house/no-debt': 'error',
    'typescript/no-unnecessary-boolean-literal-compare': 'error',
    'typescript/no-unnecessary-condition': 'error',
    'typescript/no-unsafe-assignment': 'error',
  },
  overrides: [],
};

const TYPESCRIPT = {
  compilerOptions: { module: 'ESNext', moduleResolution: 'Bundler', strict: true, types: [] },
  include: ['**/*.ts'],
};

const FILES = {
  '.oxlintrc.json': JSON.stringify(CONFIGURATION),
  'lint-rules/house.js': PLUGIN,
  'apps/web/tsconfig.json': JSON.stringify(TYPESCRIPT),
  [`${SOURCES}/types.d.ts`]: 'declare const BUILD: string;\n',
  [`${SOURCES}/reads-declared.ts`]: 'export const build = BUILD;\n',
  [`${SOURCES}/meta.ts`]: 'export interface Meta { readonly name: string }\n',
  [`${SOURCES}/client.ts`]:
    "export {};\ndeclare module './meta' {\n  interface Meta {\n    readonly isAhead?: boolean;\n  }\n}\n",
  [READS_WIDENED]:
    "import type { Meta } from './meta';\nexport const isAhead = (meta: Meta): boolean => (meta.isAhead ?? false) === false;\nexport const isLate = (meta: Meta): string => {\n  const later = meta.isAhead ?? false;\n  if (later === true) return 'late';\n  return later === false ? 'part' : 'other';\n};\n",
  [`${SOURCES}/first.test.ts`]: 'export {};\ndeclare global {\n  var isActing: boolean;\n}\n',
  [`${SOURCES}/second.test.ts`]: 'export {};\ndeclare global {\n  var isActing: boolean;\n}\n',
  [`${SOURCES}/reads-global.ts`]: 'export const acting = globalThis.isActing;\n',
  [`${SOURCES}/half-unused.ts`]:
    '// oxlint-disable-next-line house/no-debt, typescript/no-unsafe-assignment\nexport const debt = 1;\n',
  [`${SOURCES}/both-used.ts`]:
    '// oxlint-disable-next-line house/no-debt\nexport const debt = 1;\n',
  'unused.js': '// oxlint-disable-next-line house/no-debt\nexport const paid = 1;\n',
  'apps/web/inner/tsconfig.json': JSON.stringify(TYPESCRIPT),
  'apps/web/inner/app.ts': 'export const app = 1;\n',
};

const planted = { root: '', answerOfTheWholeProgram: {} };

function run(command: string, ...parameters: string[]) {
  const { status, stdout, stderr } = spawnSync(command, parameters, {
    cwd: planted.root,
    encoding: 'utf8',
  });
  return { status, output: stdout + stderr };
}

beforeAll(() => {
  planted.root = mkdtempSync(join(tmpdir(), 'lint-staged-files-'));
  for (const [path, content] of Object.entries(FILES)) {
    mkdirSync(dirname(join(planted.root, path)), { recursive: true });
    writeFileSync(join(planted.root, path), content);
  }
  mkdirSync(join(planted.root, 'scripts'));
  cpSync(resolve(ROOT, GATE), join(planted.root, GATE));
  symlinkSync(resolve(ROOT, 'node_modules'), join(planted.root, 'node_modules'));
  planted.answerOfTheWholeProgram = run(
    'node_modules/.bin/oxlint',
    '--type-aware',
    '-f',
    'unix',
    READS_WIDENED,
  );
});

afterAll(() => {
  rmSync(planted.root, { recursive: true, force: true });
});

describe('lint-staged-files.sh', () => {
  it.each([
    ['reads a global of a declaration file', 'reads-declared.ts'],
    ['reads a global that another source declares', 'reads-global.ts'],
    ['silences a rule of one half only', 'both-used.ts'],
  ])('finds nothing in a staged file that %s', (_what, file) => {
    expect(run(GATE, `${SOURCES}/${file}`)).toEqual({ status: 0, output: '' });
  });

  it('finds each error that hangs on a type another source widens, two on one spot included', () => {
    const answer = run(GATE, READS_WIDENED);

    expect(answer).toEqual(planted.answerOfTheWholeProgram);
    expect(answer.status).toBe(1);
    expect(answer.output).toMatch(/:6:10: .*no-unnecessary-boolean-literal-compare/u);
    expect(answer.output).toMatch(/:6:10: .*no-unnecessary-condition/u);
  });

  it.each([
    ['one rule of two', `${SOURCES}/half-unused.ts`],
    ['a rule in a JavaScript file', 'unused.js'],
  ])('finds a directive that silences nothing for %s', (_what, file) => {
    const { status, output } = run(GATE, file);

    expect(status).toBe(1);
    expect(output).toContain('Unused');
  });

  it('leaves the real tsconfig.json of a project inside another one as it was', () => {
    const { status } = run(GATE, 'apps/web/inner/app.ts');

    expect(status).toBe(0);
    expect(readFileSync(join(planted.root, 'apps/web/inner/tsconfig.json'), 'utf8')).toBe(
      JSON.stringify(TYPESCRIPT),
    );
  });
});
