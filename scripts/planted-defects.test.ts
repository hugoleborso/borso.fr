import { execFileSync, spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

type Tree = Readonly<Record<string, string | null>>;

interface Defect {
  readonly tree: Tree;
  readonly names: string;
  readonly status?: number;
  readonly prepare?: 'commit' | 'merged';
}

interface Plant {
  readonly clean: Tree;
  readonly subjects?: readonly string[];
  readonly defects: Readonly<Record<string, Defect>>;
}

const FRENCH = 'La décision est de garder la page pour les membres, et nous ne la prenons pas.\n';
const MIGRATIONS = 'apps/demo/api/src/database/migrations';
const PIPEFAIL = '#!/usr/bin/env bash\nset -euo pipefail\n';
const SPEC = 'docs/features/demo/songs/spec/spec.md';
const SPEC_TABLE = '# Songs\n\nCREATE TABLE "song" ("id" text);\n\n### Records\n\n';
const RECORD_ROW = '| song | its own record | the song page | yes, 2026-12-01 |\n';
const PUBLIC = 'apps/demo/site/public';
const PAGE =
  '<meta name="viewport" content="width=device-width, interactive-widget=resizes-content" />\n<link rel="manifest" href="/manifest.webmanifest" />\n<link rel="apple-touch-icon" href="/apple.png" />\n';
const INSTALLABLE: Tree = {
  'apps/demo/site/index.html': PAGE,
  [`${PUBLIC}/apple.png`]: 'png',
  [`${PUBLIC}/icon.png`]: 'png',
  [`${PUBLIC}/manifest.webmanifest`]: JSON.stringify({
    icons: [
      { src: '/icon.png', sizes: '192x192' },
      { src: '/icon.png', sizes: '512x512', purpose: 'maskable' },
    ],
  }),
};
const CLONE_ADR = 'docs/adr/2026-08-09T1654-pragma-previews-clone-production.md';
const NAMING_STANDARD =
  '## A file name says what the file contains\n\n| `.core.ts` | a decision |\n\n## Next\n';
const GLOSSARY = '# Vocabulary\n\n## Song\n\nA song.\n\nLives in: `api/src/songs/`\n';

const PLANTED_DEFECTS: Readonly<Record<string, Plant>> = {
  'check-adr-criteria.sh': {
    clean: {
      'docs/adr/2099-01-01T0000-a.md': '## Criteria\n\n| Criterion | Raised by |\n\n## Decision\n',
    },
    defects: {
      'criteria written after the decision': {
        tree: { 'docs/adr/2099-01-01T0000-a.md': '## Decision\n\n## Criteria\n' },
        names: 'no ## Criteria section before ## Decision',
      },
    },
  },
  'check-adr-numbers-resolve.sh': {
    clean: { 'docs/adr/2099-01-01T0000-a.md': '# ADR-2099-01-01T0000: A\n' },
    defects: {
      'a heading of another minute': {
        tree: { 'docs/adr/2099-01-01T0000-a.md': '# ADR-2099-01-01T0001: A\n' },
        names: 'the heading says 2099-01-01T0001',
      },
    },
  },
  'check-app-registration.sh': {
    clean: {
      '.github/path-filters.yml': "demo: 'apps/demo/**'\n",
      'README.md': '# demo\n',
      'apps/demo/package.json': '{}\n',
    },
    defects: {
      'an app no path filter names': {
        tree: { 'apps/other/package.json': '{}\n' },
        names: 'other has no filter',
      },
    },
  },
  'check-branch-context.sh': {
    clean: { 'a.txt': 'a\n' },
    defects: {
      'a branch whose work already shipped': {
        tree: { 'a.txt': 'shipped\n' },
        names: 'is fully merged into origin/main',
        prepare: 'merged',
        status: 0,
      },
    },
  },
  'check-coupled-lists.sh': {
    clean: {
      'apps/pragma/cdk/lib/stack.ts':
        "const SECRET_TABLES = ['app_config'];\ntableBlocklist: [...SECRET_TABLES],\ntablesToReplace: ['take'],\n",
      [CLONE_ADR]: '| `tableBlocklist` | `app_config` |\n| `tablesToReplace` | `take` |\n',
      'scripts/blueprints/blueprint-utils.ts': "  ['.core.ts', 'core'],\n",
      'docs/standards/01-naming.md': NAMING_STANDARD,
    },
    defects: {
      'a table the decision does not list': {
        tree: {
          'apps/pragma/cdk/lib/stack.ts':
            "const SECRET_TABLES = ['app_config', 'member'];\ntableBlocklist: [...SECRET_TABLES],\ntablesToReplace: ['take'],\n",
        },
        names: 'puts [app_config member] in tableBlocklist',
      },
      'a suffix the naming standard does not define': {
        tree: {
          'scripts/blueprints/blueprint-utils.ts':
            "  ['.core.ts', 'core'],\n  ['.store.ts', 's'],\n",
        },
        names: "knows the '.store.ts' layer",
      },
    },
  },
  'check-dated-records-are-append-only.sh': {
    clean: { 'docs/features/demo/songs/validation/report.md': 'PASS\n' },
    defects: {
      'a report edited after its day': {
        tree: { 'docs/features/demo/songs/validation/report.md': 'FAIL\n' },
        names: 'docs/features/demo/songs/validation/report.md',
        prepare: 'commit',
      },
      'a report deleted': {
        tree: { 'docs/features/demo/songs/validation/report.md': null },
        names: 'docs/features/demo/songs/validation/report.md',
        prepare: 'commit',
      },
    },
  },
  'check-docs-are-english.sh': {
    clean: { 'docs/adr/2099-01-01T0000-a.md': 'We keep the page.\n' },
    defects: {
      'a record written in French': {
        tree: { 'docs/adr/2099-01-01T0000-a.md': FRENCH.repeat(6) },
        names: 'reads as French',
      },
    },
  },
  'check-docs-state-no-moment.sh': {
    clean: { 'docs/knowledge/a.md': 'The script runs one agent.\n' },
    defects: {
      'a sentence true for a day': {
        tree: { 'docs/knowledge/a.md': 'The script has never run.\n' },
        names: 'docs/knowledge/a.md:1',
      },
    },
  },
  'check-frontend-env-vars.sh': {
    clean: {
      'apps/demo/site/src/main.ts': 'import.meta.env.VITE_ONE;\n',
      'apps/other/site/main.ts': 'export {};\n',
      '.github/workflows/deploy.yml':
        "env:\n  VITE_ONE: ${{ vars.ONE }}\n  VITE_TWO: ${{ matrix.app == 'demo' && vars.TWO || '' }}\n",
    },
    defects: {
      'a variable no workflow sets': {
        tree: { 'apps/demo/site/src/main.ts': 'import.meta.env.VITE_GONE;\n' },
        names: "VITE_GONE is read by demo's site",
      },
      'a variable set for another app': {
        tree: { 'apps/other/site/main.ts': 'import.meta.env.VITE_TWO;\n' },
        names: "VITE_TWO is read by other's site",
      },
    },
  },
  'check-instructions-name-installed-tools.sh': {
    clean: {
      'node_modules/.bin/vitest': '',
      'apps/demo/package.json': '{ "name": "@borso-app/demo" }\n',
      '.claude/skills/a/SKILL.md':
        'Run `pnpm exec vitest`, then `pnpm --filter @borso-app/demo test`.\n',
    },
    defects: {
      'a tool that is not installed': {
        tree: { '.claude/skills/a/SKILL.md': 'Run `pnpm exec biome lint`.\n' },
        names: 'names `biome`',
      },
      'a workspace that does not exist': {
        tree: { '.claude/skills/a/SKILL.md': 'Run `pnpm --filter @borso/demo2 test`.\n' },
        names: 'filters on `@borso/demo2`',
      },
    },
  },
  'check-knowledge-triggers.sh': {
    clean: {
      'docs/knowledge/a.md': "---\nsummary: A trap.\ntriggers:\n  commands:\n    - 'aws s3'\n---\n",
    },
    defects: {
      'an entry no hook can deliver': {
        tree: { 'docs/knowledge/a.md': '---\nsummary: A trap.\n---\n' },
        names: 'declares no trigger',
      },
    },
  },
  'check-migration-sql-dsql-compat.sh': {
    clean: { [`${MIGRATIONS}/0001_a.sql`]: 'ALTER TABLE "song" ADD COLUMN "key" text;\n' },
    defects: {
      'a column drop': {
        tree: { [`${MIGRATIONS}/0002_b.sql`]: 'ALTER TABLE "song" DROP COLUMN "key";\n' },
        names: 'DROP COLUMN is rejected by DSQL',
      },
    },
  },
  'check-named-paths-exist.sh': {
    clean: {
      'docs/a.md': 'a\n',
      'scripts/a.sh': '# See docs/a.md.\nscripts/b.sh\n',
      'scripts/b.sh': 'true\n',
      'CLAUDE.md': 'Read `docs/a.md`.\n',
    },
    defects: {
      'a script citing a document that is gone': {
        tree: { 'scripts/a.sh': '# See docs/gone.md.\n' },
        names: 'scripts/a.sh:1: cites docs/gone.md',
      },
      'an instruction naming a path that is gone': {
        tree: { 'CLAUDE.md': 'Read `docs/gone`.\n' },
        names: 'CLAUDE.md:1: names docs/gone',
      },
      'a script calling one that is gone': {
        tree: { 'scripts/b.sh': null },
        names: 'calls scripts/b.sh',
      },
    },
  },
  'check-negative-claims-are-dated.sh': {
    clean: { 'docs/knowledge/a.md': 'The tap does not work.\n\nLast verified: 2026-12-01\n' },
    defects: {
      'a tool called broken with no date': {
        tree: { 'docs/knowledge/a.md': 'The tap does not work.\n' },
        names: 'docs/knowledge/a.md says something does not work, with no date',
      },
    },
  },
  'check-no-comments-in-styles-and-markup.sh': {
    clean: { 'a.css': 'a { color: red; }\n', 'a.svg': '<svg />\n' },
    defects: {
      'a comment in a stylesheet': {
        tree: { 'a.css': 'a {\n  /* why */\n}\n' },
        names: 'a.css:2 carries a comment',
      },
      'a comment over two lines of a drawing': {
        tree: { 'a.svg': '<svg>\n<!-- one\ntwo --></svg>\n' },
        names: 'a.svg:2 carries a comment',
      },
    },
  },
  'check-no-media-in-docs.sh': {
    clean: { 'docs/a.md': 'a\n' },
    defects: {
      'a screenshot added under docs': {
        tree: { 'docs/features/demo/songs/validation/visual/a.png': 'png' },
        names: 'a.png',
      },
    },
  },
  'check-no-null-bytes.sh': {
    clean: { 'a.ts': "export const separator = ' ';\n" },
    defects: {
      'an invisible byte in a string': {
        tree: { 'a.ts': "export const separator = '\0';\n" },
        names: 'a.ts carries a NUL byte',
      },
    },
  },
  'check-no-racy-pipelines.sh': {
    clean: { 'a.sh': `${PIPEFAIL}find . -name a -print -quit\n` },
    defects: {
      'a walk piped into head': {
        tree: { 'a.sh': `${PIPEFAIL}find . -name a | head -1\n` },
        names: 'a.sh pipes a directory walk',
      },
      'a walk whose head is three lines below': {
        tree: { 'a.sh': `${PIPEFAIL}find . \\\n  -name a \\\n  | head -1\n` },
        names: 'a.sh pipes a directory walk',
      },
    },
  },
  'check-non-module-scripts.sh': {
    clean: { 'apps/demo/site/index.html': '<script type="module" src="/main.tsx"></script>\n' },
    defects: {
      'a script Vite does not bundle': {
        tree: { 'apps/demo/site/index.html': '<script src="/main.js"></script>\n' },
        names: 'apps/demo/site/index.html:1',
      },
      'a script tag over two lines': {
        tree: { 'apps/demo/site/index.html': '<script\n  src="/main.js"\n></script>\n' },
        names: 'apps/demo/site/index.html',
      },
      'a type that belongs to another attribute': {
        tree: { 'apps/demo/site/index.html': '<script data-type="module" src="/a.js"></script>\n' },
        names: 'apps/demo/site/index.html:1',
      },
      'a bracket inside an attribute before the source': {
        tree: { 'apps/demo/site/index.html': "<script data-if='a>b' src='/a.js'></script>\n" },
        names: 'apps/demo/site/index.html:1',
      },
    },
  },
  'check-numbered-sequences.sh': {
    clean: { [`${MIGRATIONS}/0001_a.sql`]: '', [`${MIGRATIONS}/0002_b.sql`]: '' },
    defects: {
      'a number two migrations claim': {
        tree: { [`${MIGRATIONS}/0002_c.sql`]: '' },
        names: '0002 is claimed by more than one migration',
      },
      'a minute two records claim': {
        tree: { 'docs/adr/2099-01-01T0000-a.md': '', 'docs/adr/2099-01-01T0000-b.md': '' },
        names: '2099-01-01T0000 is claimed by more than one architecture decision record',
      },
    },
  },
  'check-package-scripts-are-commands.sh': {
    clean: { 'package.json': '{ "scripts": { "knip": "knip" } }\n' },
    defects: {
      'a version in place of a command': {
        tree: { 'package.json': '{ "scripts": { "knip": "6.33.0" } }\n' },
        names: 'knip -> 6.33.0',
      },
    },
  },
  'check-pure-modules-have-callers.sh': {
    clean: {
      'apps/demo/api/src/a.core.ts': 'export const a = 1;\n',
      'apps/demo/api/src/a.core.test.ts': "import { a } from './a.core';\n",
      'apps/demo/api/src/main.ts': "import { a } from './a.core';\n",
    },
    defects: {
      'a module only its test calls': {
        tree: { 'apps/demo/api/src/main.ts': 'export {};\n' },
        names: 'a.core.ts has no caller outside its own test',
      },
    },
  },
  'check-pwa-assets.sh': {
    clean: INSTALLABLE,
    defects: {
      'an icon that is not there': {
        tree: { [`${PUBLIC}/icon.png`]: null },
        names: 'manifest names /icon.png',
      },
      'a home screen icon that is not there': {
        tree: { [`${PUBLIC}/apple.png`]: null },
        names: 'apple-touch-icon points at /apple.png',
      },
      'a tab icon that is not there, its attributes in the other order': {
        tree: { 'apps/demo/site/index.html': `${PAGE}<link href="/tab.svg" rel="icon" />\n` },
        names: 'favicon points at /tab.svg',
      },
      'a tab icon that is not there, under its older name': {
        tree: {
          'apps/demo/site/index.html': `${PAGE}<link rel="shortcut icon" href="/old.ico" />\n`,
        },
        names: 'favicon points at /old.ico',
      },
    },
  },
  'check-spec-records.sh': {
    clean: { [SPEC]: `${SPEC_TABLE}${RECORD_ROW}` },
    subjects: [SPEC],
    defects: {
      'a table the operator never answered for': {
        tree: { [SPEC]: SPEC_TABLE },
        names: 'the branch creates table song',
      },
      'an answer with no date': {
        tree: { [SPEC]: `${SPEC_TABLE}| song | its own record | the song page | yes |\n` },
        names: 'the Records row for song needs four cells',
      },
    },
  },
  'check-stylesheet-contents.sh': {
    clean: { 'apps/demo/site/src/app.css': '@theme {\n  --spacing-bar: 1rem;\n}\n' },
    defects: {
      'a second stylesheet': {
        tree: { 'apps/demo/site/src/other.css': '@theme {\n  --spacing-b: 1rem;\n}\n' },
        names: 'apps/demo ships more than one stylesheet',
      },
    },
  },
  'check-viewport-follows-keyboard.sh': {
    clean: { 'apps/demo/site/index.html': PAGE },
    defects: {
      'a page the keyboard covers': {
        tree: {
          'apps/demo/site/index.html': '<meta name="viewport" content="width=device-width" />\n',
        },
        names: 'apps/demo/site/index.html: the viewport meta lacks',
      },
      'the same page with its attributes in the other order': {
        tree: {
          'apps/demo/site/two.html': '<meta content="width=device-width" name="viewport" />\n',
        },
        names: 'apps/demo/site/two.html: the viewport meta lacks',
      },
      'a page with no viewport beside a right one': {
        tree: {
          'apps/demo/site/bare.html': '<!-- <meta name="viewport" /> -->\n<title>Bare</title>\n',
        },
        names: 'apps/demo/site/bare.html: the viewport meta lacks',
      },
    },
  },
  'check-vocabulary-paths.sh': {
    clean: { 'apps/demo/VOCABULARY.md': GLOSSARY, 'apps/demo/api/src/songs/a.ts': '' },
    defects: {
      'a term whose folder is gone': {
        tree: { 'apps/demo/VOCABULARY.md': GLOSSARY.replace('songs/', 'gone/') },
        names: 'points at api/src/gone/',
      },
    },
  },
};

const GATE_FILE = /^check-.*\.sh$/u;
const BRANCH = 'claude/demo';
const SCRIPTS_GATES_CALL = ['knowledge-triggers.py', 'html-tags.pl'];

const repositories: string[] = [];

function git(directory: string, ...command: string[]): void {
  const identity = ['-c', 'user.email=gate@example.invalid', '-c', 'user.name=gate'];
  execFileSync('git', [...identity, ...command], { cwd: directory, stdio: 'pipe' });
}

function stage(directory: string, gate: string): void {
  const scriptsUnderTest = [gate, ...SCRIPTS_GATES_CALL].map((script) => `:!scripts/${script}`);
  git(directory, 'add', '-f', '--', '.', ...scriptsUnderTest);
}

function write(directory: string, tree: Tree): void {
  for (const [path, content] of Object.entries(tree)) {
    const target = join(directory, path);
    if (content === null) {
      rmSync(target);
      continue;
    }
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, content);
  }
}

function plant(gate: string, clean: Tree): string {
  const directory = mkdtempSync(join(tmpdir(), 'planted-defect-'));
  repositories.push(directory);
  mkdirSync(join(directory, 'scripts'));
  for (const script of [gate, ...SCRIPTS_GATES_CALL]) {
    copyFileSync(resolve(import.meta.dirname, script), join(directory, 'scripts', script));
  }
  git(directory, 'init', '-q', '-b', BRANCH);
  git(directory, 'commit', '-q', '--allow-empty', '-m', 'root');
  git(directory, 'update-ref', 'refs/remotes/origin/main', 'HEAD');
  write(directory, clean);
  stage(directory, gate);
  return directory;
}

function run(directory: string, gate: string, subjects: readonly string[]) {
  const { status, stdout, stderr } = spawnSync(join(directory, 'scripts', gate), subjects, {
    cwd: directory,
    encoding: 'utf8',
  });
  return { status, output: stdout + stderr };
}

afterEach(() => {
  for (const directory of repositories.splice(0)) rmSync(directory, { recursive: true });
});

describe('a gate proves it catches its defect', () => {
  it('has a planted defect for every check script, and none for a script that is gone', () => {
    const gates = readdirSync(import.meta.dirname).filter((name) => GATE_FILE.test(name));

    expect(Object.keys(PLANTED_DEFECTS).toSorted()).toStrictEqual(gates.toSorted());
  });

  it.each(
    Object.entries(PLANTED_DEFECTS).flatMap(([gate, { clean, defects, subjects = [] }]) =>
      Object.entries(defects).map(([defect, planted]) => ({
        gate,
        defect,
        clean,
        subjects,
        ...planted,
      })),
    ),
  )('$gate names $defect', ({ gate, clean, subjects, tree, names, prepare, status = 1 }) => {
    const directory = plant(gate, clean);
    const before = run(directory, gate, subjects);

    expect(before.output).not.toContain(names);
    expect(before.status).toBe(0);

    if (prepare === 'commit') git(directory, 'commit', '-q', '-m', 'clean');
    write(directory, tree);
    stage(directory, gate);
    if (prepare === 'merged') {
      git(directory, 'commit', '-q', '-m', 'shipped');
      git(directory, 'update-ref', 'refs/remotes/origin/main', 'HEAD');
      git(directory, 'reset', '-q', '--hard', 'HEAD~1');
    }
    const after = run(directory, gate, subjects);

    expect(after.output).toContain(names);
    expect(after.status).toBe(status);
  });
});
