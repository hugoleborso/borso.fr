import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync, copyFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { listRefusalsOf, plantRepository, type Tree } from './in-memory-repository.adapter.ts';
import { launchGates, listGateNames, loadGate } from './launch-gates.ts';
import type { Branch } from './repository.types.ts';

interface Defect {
  readonly tree: Tree;
  readonly before?: Tree;
  readonly names: string;
  readonly branch?: Branch;
}

interface Plant {
  readonly clean: Tree;
  readonly defects: Readonly<Record<string, Defect>>;
}

const FRENCH = 'La décision est de garder la page pour les membres, et nous ne la prenons pas.\n';
const MIGRATIONS = 'apps/demo/api/src/database/migrations';
const PIPEFAIL = '#!/usr/bin/env bash\nset -euo pipefail\n';
const SPEC = 'docs/features/demo/songs/spec/spec.md';
const SPEC_TABLE = '# Songs\n\nCREATE TABLE "song" ("id" text);\n\n### Records\n\n';
const RECORD_ROW = '| song | its own record | the song page | yes, 2026-12-01 |\n';
const SITE_PROGRAM = 'packages/shared/build/site-program.tsconfig.json';
const WORKER_PROGRAM = 'packages/shared/build/worker-program.tsconfig.json';
const PUBLIC_WORKER_PROGRAM = 'packages/shared/build/public-worker-program.tsconfig.json';
const DEMO_PROGRAM = 'apps/demo/tsconfig.site.json';
const API_TYPES = './node_modules/.cache/api-types/apps/demo/api/src';
const NEWER_LIB = { lib: ['ES2024', 'DOM', 'DOM.Iterable'] };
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
const DEMO_LOGGING = 'apps/demo/api/src/helpers/observability/wide-event.setup.ts';
const DEMO_REPORTING = 'apps/demo/site/src/observability/error-reporting.setup.ts';
const DEMO_ENTRY =
  "import './observability/error-reporting.setup';\nimport { App } from './App';\n";
const NEVER_STARTS = "demo's site never starts its error reporting";
const CLONE_ADR = 'docs/adr/2026-08-09T1654-pragma-previews-clone-production.md';
const NAMING_STANDARD =
  '## A file name says what the file contains\n\n| `.core.ts` | a decision |\n\n## Next\n';
const GLOSSARY = '# Vocabulary\n\n## Song\n\nA song.\n\nLives in: `api/src/songs/`\n';

function runInCi(command: string): string {
  return `\njobs:\n  every-app:\n    steps:\n      - run: ${command}\n`;
}

const SUITE = runInCi('pnpm exec stryker run');
function writeProgram(compilerOptions: object, shared = SITE_PROGRAM): string {
  return JSON.stringify({ extends: `../../${shared}`, compilerOptions });
}

function writeSharedProgram(changed: object): string {
  const compilerOptions = {
    target: 'ES2022',
    lib: ['ES2022', 'DOM', 'DOM.Iterable'],
    types: ['vite/client'],
    strict: true,
    ...changed,
  };
  return JSON.stringify({ compilerOptions });
}

const PLANTED_DEFECTS: Readonly<Record<string, Plant>> = {
  'adr-criteria': {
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
  'adr-numbers-resolve': {
    clean: { 'docs/adr/2099-01-01T0000-a.md': '# ADR-2099-01-01T0000: A\n' },
    defects: {
      'a heading of another minute': {
        tree: { 'docs/adr/2099-01-01T0000-a.md': '# ADR-2099-01-01T0001: A\n' },
        names: 'the heading says 2099-01-01T0001',
      },
    },
  },
  'app-registration': {
    clean: {
      '.github/path-filters.yml': "demo: 'apps/demo/**'\n",
      'README.md': '<img src="docs/assets/readme/hero.jpg" alt="demo" />\n',
      'apps/demo/package.json': '{}\n',
      [DEMO_LOGGING]: "serviceName: 'demo-api',",
      'apps/demo/site/index.html':
        '<title>demo</title><script type="module" src="/src/main.tsx"></script>',
      'apps/demo/site/src/main.tsx': DEMO_ENTRY,
      [DEMO_REPORTING]: "startErrorReporting({ app: 'demo' });\n",
    },
    defects: {
      'an app no path filter names': {
        tree: { 'apps/other/package.json': '{}\n' },
        names: 'other has no filter',
      },
      'an API that kept the name of the app it was copied from': {
        tree: { [DEMO_LOGGING]: "serviceName: 'pragma-api'," },
        names: 'demo does not sign its events with its own name',
      },
      'an API whose logging file was renamed': {
        tree: { [DEMO_LOGGING]: null, 'apps/demo/api/src/app.ts': 'export {};\n' },
        names: 'demo does not sign its events with its own name',
      },
      'a site that never starts its reporting': {
        tree: { 'apps/demo/site/src/main.tsx': "import './styles/tokens.css';\n" },
        names: NEVER_STARTS,
      },
      'a site that imports the reporting for something else and never starts it': {
        tree: {
          'apps/demo/site/src/main.tsx':
            "import { TracedRoutes } from './observability/error-reporting.adapter';\n",
        },
        names: NEVER_STARTS,
      },
      'a site reporting as another app, whose test holds the right name': {
        tree: {
          [DEMO_REPORTING]: "startErrorReporting({ app: 'pragma' });\n",
          'apps/demo/site/src/observability/error-reporting.adapter.test.ts': "app: 'demo'\n",
        },
        names: NEVER_STARTS,
      },
      'a site that imports its reporting last': {
        tree: {
          'apps/demo/site/src/main.tsx':
            "import { App } from './App';\nimport './observability/error-reporting.setup';\n",
        },
        names: NEVER_STARTS,
      },
      'a site whose reporting is started by a call, once the rest has loaded': {
        tree: {
          'apps/demo/site/src/main.tsx':
            "import { App } from './App';\nimport { startErrorReporting } from './observability/error-reporting.setup';\nstartErrorReporting();\n",
        },
        names: NEVER_STARTS,
      },
      'a site whose import of the reporting sits in a comment': {
        tree: { 'apps/demo/site/src/main.tsx': `/*\n${DEMO_ENTRY}*/\nimport './App';\n` },
        names: NEVER_STARTS,
      },
      'a site whose entry was renamed and lost its reporting': {
        tree: {
          'apps/demo/site/src/main.tsx': null,
          'apps/demo/site/src/entry.tsx': "import './App';\n",
          'apps/demo/site/index.html':
            '<title>demo</title><script type="module" src="/src/entry.tsx"></script>',
        },
        names: NEVER_STARTS,
      },
      'a site whose entry was renamed under a page that names the old one': {
        tree: { 'apps/demo/site/src/main.tsx': null, 'apps/demo/site/src/entry.tsx': DEMO_ENTRY },
        names: NEVER_STARTS,
      },
      'a site with its own name in a comment and another in the call': {
        tree: { [DEMO_REPORTING]: "startErrorReporting({ app: 'pragma' }); // app: 'demo'\n" },
        names: NEVER_STARTS,
      },
      'a site whose reporting file no longer calls the start': {
        tree: { [DEMO_REPORTING]: "onReadFailed({ app: 'demo' });\n" },
        names: NEVER_STARTS,
      },
      'a site whose reporting is imported and whose folder is missing': {
        tree: { [DEMO_REPORTING]: null },
        names: NEVER_STARTS,
      },
      'a site that reports under the name of the app it was copied from': {
        tree: { [DEMO_REPORTING]: "startErrorReporting({ app: 'pragma' });\n" },
        names: NEVER_STARTS,
      },
    },
  },
  'branch-context': {
    clean: { 'a.txt': 'a\n' },
    defects: {
      'a branch whose work already shipped': {
        tree: {},
        branch: { name: 'claude/demo', hasShipped: true },
        names: 'claude/demo: is fully merged into origin/main',
      },
    },
  },
  'checks-run-before-the-merge': {
    clean: {
      '.github/workflows/ci.yml': `on:\n  pull_request:\n  push:\n    branches: [main]\n${SUITE}`,
      '.github/workflows/short.yml': `on: [push, pull_request]\n${SUITE}`,
      '.github/workflows/listed.yml': `on:\n  pull_request:\n    types: [opened, synchronize, reopened]\n    branches: [main]\n${SUITE}`,
      '.github/workflows/deploy.yml':
        'on:\n  push:\n    branches: [main]\n\njobs:\n  deploy:\n    steps:\n      # vitest ran before the merge\n      - run: scripts/deploy.sh\n',
      'scripts/deploy.sh': '# vitest ran before the merge\npnpm run deploy\n',
      'scripts/whole.sh': 'pnpm exec stryker run\n',
      '.github/actions/suite/action.yml': 'runs:\n  steps:\n    - run: scripts/whole.sh\n',
    },
    defects: {
      ...Object.fromEntries(
        Object.entries({
          'a suite that starts at the merge': 'on:\n  push:\n    branches: [main]',
          'a suite whose trigger is one word': 'on: push',
          'a suite whose triggers are a list on one line': 'on: [push, workflow_dispatch]',
          'a suite whose triggers are a list over two lines': 'on:\n  - push\n  - schedule',
          'a suite whose triggers are a map on one line': 'on: { push: { branches: [main] } }',
          'a suite whose trigger key is quoted and indented by four': '"on":\n    "push":',
          'a suite that starts after another workflow':
            'on:\n  workflow_run:\n    workflows: [deploy]\n    types: [completed]',
          'a suite that starts at night': "on:\n  schedule:\n    - cron: '17 3 * * *'",
          'a suite a script or a person starts': 'on: workflow_dispatch',
          'a suite an outside call starts': 'on: repository_dispatch',
          'a suite another workflow calls': 'on: workflow_call',
          'a suite that starts when a deployment changes': 'on: deployment_status',
          'a suite that starts when the pull request closes':
            'on:\n  pull_request:\n    types: [closed]',
          'a suite that leaves the next pushes of the pull request out':
            'on:\n  push:\n  pull_request:\n    types: opened',
          'a suite for the pull requests of another branch':
            'on:\n  push:\n  pull_request:\n    branches: [release]',
          'a suite for a few paths of the pull request':
            'on:\n  push:\n  pull_request:\n    paths: [docs/**]',
        }).map(([way, triggers]): [string, Defect] => [
          way,
          {
            tree: { '.github/workflows/nightly.yml': `${triggers}\n${SUITE}` },
            names: 'job every-app judges the code',
          },
        ]),
      ),
      'a suite in a file that ends in .yaml': {
        tree: { '.github/workflows/nightly.yaml': `on: push\n${SUITE}` },
        names: '.github/workflows/nightly.yaml:4: job every-app judges the code',
      },
      'a suite started through a script': {
        tree: { '.github/workflows/nightly.yml': `on: push\n${runInCi('scripts/whole.sh')}` },
        names: 'job every-app judges the code',
      },
      'a suite started through an action of the repository': {
        tree: {
          '.github/workflows/nightly.yml':
            'on: push\njobs:\n  Every_App:\n    steps:\n      - uses: ./.github/actions/suite\n',
        },
        names: 'job Every_App judges the code',
      },
      'a workflow that cannot be read': {
        tree: { '.github/workflows/nightly.yml': `on: [push\n${SUITE}` },
        names: '.github/workflows/nightly.yml',
      },
      ...Object.fromEntries(
        Object.entries({
          'a job of ci that skips the pull request':
            "    if: github.event_name != 'pull_request'\n    steps:\n      - run: pnpm exec vitest run\n",
          'a job of ci that denies it runs on a pull request':
            "    if: ${{ !(github.event_name == 'pull_request') }}\n    steps:\n      - run: pnpm exec vitest run\n",
          'a job of ci kept for main':
            "    if: github.ref == 'refs/heads/main'\n    steps:\n      - run: pnpm exec vitest run\n",
          'a job of ci that needs one the pull request skips':
            '    needs: after\n    steps:\n      - run: pnpm exec vitest run\n',
          'a step of ci that skips the pull request':
            "    steps:\n      - if: github.event_name == 'push'\n        run: pnpm exec vitest run\n",
          'a command of ci that skips the pull request':
            '    steps:\n      - run: |\n          [ "$GITHUB_EVENT_NAME" = push ] || exit 0\n          pnpm exec vitest run\n',
        }).map(([way, job]): [string, Defect] => [
          way,
          {
            tree: {
              '.github/workflows/ci.yml': `on: [pull_request, push]\njobs:\n  after:\n    if: github.event_name == 'push'\n    steps:\n      - run: echo merged\n  late:\n${job}`,
            },
            names: '.github/workflows/ci.yml:7: job late judges the code',
          },
        ]),
      ),
    },
  },
  'browser-programs': {
    clean: {
      'apps/demo/package.json': JSON.stringify({
        scripts: { typecheck: 'typecheck-workspace.sh tsconfig.site.json tsconfig.sw.json' },
      }),
      'apps/demo/site/src/main.tsx': 'export {};\n',
      'apps/demo/site/src/sw/main.worker.ts': 'export {};\n',
      [DEMO_PROGRAM]: writeProgram({
        paths: { '@domain/*': ['./domain/*'], '@api/app': [`${API_TYPES}/app`] },
        types: ['vite-plugin-pwa/client'],
      }),
      'apps/demo/vite.config.ts': "const alias = { '@domain': fromHere('./domain') };\n",
      [PUBLIC_WORKER_PROGRAM]: '{ "compilerOptions": { "checkJs": true } }',
      'apps/demo/tsconfig.sw.json': writeProgram({}, WORKER_PROGRAM),
      [SITE_PROGRAM]: writeSharedProgram({}),
      [WORKER_PROGRAM]: JSON.stringify({
        compilerOptions: { lib: ['ES2022', 'WebWorker'], types: [] },
      }),
    },
    defects: {
      'a site checked with the functions of its server': {
        tree: { [DEMO_PROGRAM]: null },
        names: 'can call a function its browsers lack',
      },
      'a site that raises lib, as tsc advises': {
        tree: { [DEMO_PROGRAM]: writeProgram(NEWER_LIB) },
        names: 'sets lib on its own',
      },
      'a site that raises target, which brings the newer lib': {
        tree: { [DEMO_PROGRAM]: writeProgram({ target: 'ES2024' }) },
        names: 'sets target on its own',
      },
      'a site that picks its files': {
        tree: {
          [DEMO_PROGRAM]: JSON.stringify({
            extends: `../../${SITE_PROGRAM}`,
            include: ['site/x.ts'],
          }),
        },
        names: 'sets include on its own',
      },
      'a site given the functions of Node': {
        tree: { [DEMO_PROGRAM]: writeProgram({ types: ['vite/client', 'node'] }) },
        names: 'reads the types of node',
      },
      'every site given a newer lib': {
        tree: { [SITE_PROGRAM]: writeSharedProgram(NEWER_LIB) },
        names: 'lib is ["ES2024","DOM","DOM.Iterable"]',
      },
      'every site given a newer target': {
        tree: { [SITE_PROGRAM]: writeSharedProgram({ target: 'ES2024' }) },
        names: 'target is "ES2024"',
      },
      'every site given a lib deduced from its target': {
        tree: { [SITE_PROGRAM]: writeSharedProgram({ lib: undefined }) },
        names: 'lib is absent',
      },
      'every site given the functions of Node': {
        tree: { [SITE_PROGRAM]: writeSharedProgram({ types: ['vite/client', 'node'] }) },
        names: 'types is ["vite/client","node"]',
      },
      'every service worker given a newer target': {
        tree: {
          [WORKER_PROGRAM]: JSON.stringify({
            compilerOptions: { target: 'ES2024', lib: ['ES2022', 'WebWorker'], types: [] },
          }),
        },
        names: 'target is "ES2024" where the code of a browser needs none',
      },
      'a site given the types of the whole API, whose code tsc then never reads': {
        tree: { [DEMO_PROGRAM]: writeProgram({ paths: { '@api/*': [`${API_TYPES}/*`] } }) },
        names: 'gives @api/* the types of the API',
      },
      'a site given the code of the API under another name': {
        tree: { [DEMO_PROGRAM]: writeProgram({ paths: { '@server/*': ['./api/src/*'] } }) },
        names: 'gives @server/* the types of the API',
      },
      'a build that finds the code of the API': {
        tree: { 'apps/demo/vite.config.ts': "const alias = { '@api': fromHere('./api/src') };\n" },
        names: 'puts the code of the API in the site',
      },
      'the public folder checked without the types its author left out': {
        tree: {
          [PUBLIC_WORKER_PROGRAM]: '{ "compilerOptions": { "checkJs": true, "strict": false } }',
        },
        names: 'strict is false',
      },
      'the public folder read without being checked': {
        tree: { [PUBLIC_WORKER_PROGRAM]: '{ "compilerOptions": {} }' },
        names: 'checkJs is absent',
      },
      'a service worker with no program of its own': {
        tree: { 'apps/demo/tsconfig.sw.json': null },
        names: 'apps/demo/tsconfig.sw.json',
      },
      'a service worker in the public folder that no program reads': {
        tree: {
          'apps/other/site/public/workers/sw.js': 'self.skipWaiting();\n',
          'apps/other/package.json': '{}',
        },
        names: 'does not extend ../../packages/shared/build/public-worker-program.tsconfig.json',
      },
      'a typecheck script that skips the site': {
        tree: { 'apps/demo/package.json': '{ "scripts": { "typecheck": "tsc" } }' },
        names: 'never reads it',
      },
    },
  },
  'coupled-lists': {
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
  'dated-records-are-append-only': {
    clean: { 'docs/features/demo/songs/validation/report.md': 'PASS\n' },
    defects: {
      'a report edited after its day': {
        tree: { 'docs/features/demo/songs/validation/report.md': 'FAIL\n' },
        names: 'docs/features/demo/songs/validation/report.md: a dated record was edited',
      },
      'a report deleted': {
        tree: { 'docs/features/demo/songs/validation/report.md': null },
        names: 'docs/features/demo/songs/validation/report.md',
      },
      'a record edited in a folder whose name no one knows': {
        before: { 'docs/features/demo/songs/reviews/2099-01-01.md': 'PASS\n' },
        tree: { 'docs/features/demo/songs/reviews/2099-01-01.md': 'FAIL\n' },
        names: 'no one said whether reviews/ holds dated records',
      },
    },
  },
  'docs-are-english': {
    clean: { 'docs/adr/2099-01-01T0000-a.md': 'We keep the page.\n' },
    defects: {
      'a record written in French': {
        tree: { 'docs/adr/2099-01-01T0000-a.md': FRENCH.repeat(6) },
        names: 'reads as French',
      },
    },
  },
  'docs-state-no-moment': {
    clean: { 'docs/knowledge/a.md': 'The script runs one agent.\n' },
    defects: {
      'a sentence true for a day': {
        tree: { 'docs/knowledge/a.md': 'The script has never run.\n' },
        names: 'docs/knowledge/a.md:1',
      },
    },
  },
  'frontend-env-vars': {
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
      'a variable taken out of the environment by name': {
        tree: { 'apps/demo/site/src/main.ts': 'const { VITE_NEW } = import.meta.env;\n' },
        names: "VITE_NEW is read by demo's site",
      },
      'a variable read between brackets': {
        tree: { 'apps/demo/site/src/main.ts': "import.meta.env['VITE_NEW'];\n" },
        names: "VITE_NEW is read by demo's site",
      },
      'a variable whose name is built at run time': {
        tree: { 'apps/demo/site/src/main.ts': 'import.meta.env[`VITE_${stage}`];\n' },
        names: 'a VITE_ name built at run time',
      },
      'a variable set for another app': {
        tree: { 'apps/other/site/main.ts': 'import.meta.env.VITE_TWO;\n' },
        names: "VITE_TWO is read by other's site",
      },
    },
  },
  'instructions-name-installed-tools': {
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
  'migration-sql-dsql-compat': {
    clean: { [`${MIGRATIONS}/0001_a.sql`]: 'ALTER TABLE "song" ADD COLUMN "key" text;\n' },
    defects: {
      'a column drop': {
        tree: { [`${MIGRATIONS}/0002_b.sql`]: 'ALTER TABLE "song" DROP COLUMN "key";\n' },
        names: 'DROP COLUMN is rejected by DSQL',
      },
      'a column drop in a folder that was renamed': {
        tree: { 'apps/demo/api/src/database/moves/a/b/0002_b.sql': 'ALTER TABLE a DROP COLUMN b;' },
        names: 'DROP COLUMN is rejected by DSQL',
      },
      'a column drop after two dashes in a text': {
        tree: { [`${MIGRATIONS}/0002_b.sql`]: "SELECT '--'; ALTER TABLE a DROP COLUMN b;" },
        names: 'DROP COLUMN is rejected by DSQL',
      },
    },
  },
  'named-paths-exist': {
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
  'negative-claims-are-dated': {
    clean: { 'docs/knowledge/a.md': 'The tap does not work.\n\nLast verified: 2026-12-01\n' },
    defects: {
      'a tool called broken with no date': {
        tree: { 'docs/knowledge/a.md': 'The tap does not work.\n' },
        names: 'docs/knowledge/a.md:1: says something does not work, with no date',
      },
    },
  },
  'no-comments-in-styles-and-markup': {
    clean: { 'a.css': 'a { color: red; }\n', 'a.svg': '<svg />\n' },
    defects: {
      'a comment in a stylesheet': {
        tree: { 'a.css': 'a {\n  /* why */\n}\n' },
        names: 'a.css:2: carries a comment',
      },
      'a comment over two lines of a drawing': {
        tree: { 'a.svg': '<svg>\n<!-- one\ntwo --></svg>\n' },
        names: 'a.svg:2: carries a comment',
      },
    },
  },
  'no-media-in-docs': {
    clean: { 'docs/a.md': 'a\n' },
    defects: {
      'a screenshot added under docs': {
        tree: { 'docs/features/demo/songs/validation/visual/a.png': 'png' },
        names: 'visual/a.png: an image or a recording',
      },
      'a recording in a format no one named': {
        tree: { 'docs/features/demo/songs/validation/visual/a.mkv': 'mkv' },
        names: 'visual/a.mkv: no one said whether this format is text or media',
      },
    },
  },
  'no-null-bytes': {
    clean: { 'a.ts': "export const separator = ' ';\n" },
    defects: {
      'an invisible byte in a string': {
        tree: { 'a.ts': "export const separator = '\0';\n" },
        names: 'a.ts: carries a NUL byte',
      },
    },
  },
  'no-racy-pipelines': {
    clean: {
      'a.sh': `${PIPEFAIL}find . -name a -print -quit\ngrep -q a <<<"$text"\nls | grep a\n`,
      'b.sh': 'echo "$text" | grep -q a\n',
    },
    defects: {
      'a walk piped into head': {
        tree: { 'a.sh': `${PIPEFAIL}find . -name a | head -1\n` },
        names: 'a.sh:3: pipes into a reader that stops early',
      },
      'a long text piped into grep -q': {
        tree: { 'a.sh': `${PIPEFAIL}if echo "$changed" | grep -qxE 'a'; then b; fi\n` },
        names: 'a.sh:3: pipes into a reader that stops early',
      },
      'a command piped into grep --quiet': {
        tree: { 'a.sh': `${PIPEFAIL}git diff | grep -E --quiet a && b\n` },
        names: 'a.sh:3: pipes into a reader that stops early',
      },
      'a walk whose head is three lines below': {
        tree: { 'a.sh': `${PIPEFAIL}find . \\\n  -name a \\\n  | head -1\n` },
        names: 'a.sh:3: pipes into a reader that stops early',
      },
    },
  },
  'non-module-scripts': {
    clean: {
      'apps/demo/site/index.html':
        '<script type="module" src="/main.tsx"></script>\n<script type="application/ld+json">{}</script>\n',
    },
    defects: {
      'a script Vite does not bundle': {
        tree: { 'apps/demo/site/index.html': '<script src="/main.js"></script>\n' },
        names: 'apps/demo/site/index.html:1',
      },
      'a script written inside its page, which no program reads': {
        tree: {
          'apps/demo/site/index.html':
            '<p>a</p>\n<script type="module">[2, 1].toSorted();</script>\n',
        },
        names: 'apps/demo/site/index.html:2: a script is written inside the page',
      },
      'a script with no type, written inside its page': {
        tree: { 'apps/demo/site/index.html': '<script>[2, 1].toSorted();</script>\n' },
        names: 'apps/demo/site/index.html:1: a script is written inside the page',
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
      'an apostrophe inside an unquoted attribute': {
        tree: { 'apps/demo/site/index.html': "<script data-x=it's src=/a.js></script>\n" },
        names: 'apps/demo/site/index.html:1: the script /a.js lacks type="module"',
      },
      'a type written twice, of which a browser keeps the first': {
        tree: {
          'apps/demo/site/index.html':
            '<script type="text/javascript" type="module" src="/a.js"></script>\n',
        },
        names: 'the script /a.js lacks type="module"',
      },
      'a comment a browser closes at once': {
        tree: { 'apps/demo/site/index.html': '<!--><script src="/a.js"></script><p>-->\n' },
        names: 'the script /a.js lacks type="module"',
      },
      'a comment opened inside the text of a script': {
        tree: {
          'apps/demo/site/index.html':
            '<script>const a = "<!--"</script><script src="/b.js"></script><!-- x -->\n',
        },
        names: 'the script /b.js lacks type="module"',
      },
      'a page outside the site folder, with the short extension': {
        tree: { 'apps/demo/web/old.htm': '<script src="/a.js"></script>\n' },
        names: 'the script /a.js lacks type="module"',
      },
      'a quote its tag never closes': {
        tree: { 'apps/demo/site/index.html': '<script src="/a.js" data-x="a></script>\n' },
        names: 'apps/demo/site/index.html:1: a script tag no HTML parser finds here',
      },
      'a script tag its page never closes': {
        tree: { 'apps/demo/site/index.html': '<title>a</title>\n<script src="/a.js"' },
        names: 'apps/demo/site/index.html:2: a script tag no HTML parser finds here',
      },
    },
  },
  'numbered-sequences': {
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
  'package-scripts-are-commands': {
    clean: { 'package.json': '{ "scripts": { "knip": "knip" } }\n' },
    defects: {
      'a version in place of a command': {
        tree: { 'package.json': '{ "scripts": { "knip": "6.33.0" } }\n' },
        names: 'knip -> 6.33.0',
      },
      'a manifest no parser reads': {
        tree: { 'package.json': '{ "scripts": ' },
        names: 'package.json: Unexpected end of JSON input',
      },
    },
  },
  'pure-modules-have-callers': {
    clean: {
      'apps/demo/api/src/a.core.ts': 'export const a = 1;\n',
      'apps/demo/api/src/a.core.test.ts': "import { a } from './a.core';\n",
      'apps/demo/api/src/main.ts': "import { a } from './a.core';\n",
    },
    defects: {
      'a module only its test calls': {
        tree: { 'apps/demo/api/src/main.ts': 'export {};\n' },
        names: 'a.core.ts: has no caller outside its own test',
      },
    },
  },
  'pwa-assets': {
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
  'spec-records': {
    clean: { [SPEC]: `${SPEC_TABLE}${RECORD_ROW}` },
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
  'stylesheet-contents': {
    clean: { 'apps/demo/site/src/app.css': '@theme {\n  --spacing-bar: 1rem;\n}\n' },
    defects: {
      'a class rule': {
        tree: { 'apps/demo/site/src/app.css': '@layer base {\n  .bar,\n  p { margin: 0; }\n}\n' },
        names: 'apps/demo/site/src/app.css:2: .bar is a class selector',
      },
      'an identifier rule': {
        tree: { 'apps/demo/site/src/app.css': '@layer base {\n  #bar { margin: 0; }\n}\n' },
        names: '#bar is an id selector',
      },
      'an element rule outside a layer': {
        tree: { 'apps/demo/site/src/app.css': '@media print {\n  p { margin: 0; }\n}\n' },
        names: 'apps/demo/site/src/app.css:2: p is an unlayered rule',
      },
      'a token read per element in a static theme': {
        tree: { 'apps/demo/site/src/app.css': '@theme {\n  --a: var(--b, 1px);\n}\n' },
        names: 'app.css:2: var(--b) is a per-element var() in a static @theme',
      },
      'a font feature that beats every utility': {
        tree: { 'apps/demo/site/src/app.css': ":root {\n  font-feature-settings: 'tnum';\n}\n" },
        names: 'app.css:2: font-feature-settings overrides',
      },
      'a stylesheet no parser reads': {
        tree: { 'apps/demo/site/src/app.css': '@theme {\n' },
        names: 'Unclosed block',
      },
      'a second stylesheet': {
        tree: { 'apps/demo/site/src/other.css': '@theme {\n  --spacing-b: 1rem;\n}\n' },
        names: 'apps/demo ships more than one stylesheet',
      },
    },
  },
  'one-client-of-dsql': {
    clean: {
      'apps/demo/api/src/songs/song.repository.ts':
        "import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';\nimport { type Sql } from 'postgres';\nimport { eq } from 'drizzle-orm';\nimport { text } from 'drizzle-orm/pg-core';\n",
      'apps/demo/test/database-utils.ts': "import postgres from 'postgres';\n",
      'packages/shared/persistence/database/database-reader.client.ts':
        "import postgres from 'postgres';\n",
    },
    defects: {
      'a refusal that one retry on any connection clears': {
        tree: {
          'apps/demo/api/src/database/client.test.ts':
            "`IF nextval('schema_change_probe') = 1 THEN\n  RAISE EXCEPTION 'schema has been updated by another transaction (OC001)' USING ERRCODE = '40001';`\n",
        },
        names: 'raises the schema refusal (OC001) of Aurora DSQL by its own rule',
      },
      'a client opened from the driver': {
        tree: {
          'apps/demo/api/src/replica.client.ts':
            "import postgres, { type Sql } from 'postgres';\nexport const replica: Sql = postgres(url);\n",
        },
        names: 'loads postgres, which opens its own connection',
      },
      'a client Drizzle opens from an address': {
        tree: {
          'apps/demo/api/src/replica.client.ts':
            "import { drizzle } from 'drizzle-orm/postgres-js';\nexport const replica = drizzle(url);\n",
        },
        names: 'loads drizzle-orm/postgres-js',
      },
      'a client loaded later': {
        tree: {
          'apps/demo/api/src/replica.client.ts':
            "const { default: postgres } = await import('postgres');\n",
        },
        names: 'loads postgres, which',
      },
      'a client loaded by require': {
        tree: { 'apps/demo/api/src/replica.client.ts': "const postgres = require('postgres');\n" },
        names: 'loads postgres, which',
      },
      'a driver handed on by another file': {
        tree: { 'apps/demo/api/src/driver.ts': "export { default } from 'postgres';\n" },
        names: 'loads postgres, which',
      },
      'a second client beside the shared one': {
        tree: {
          'packages/shared/persistence/replica.client.ts':
            "import postgres from 'postgres';\nexport const replica = postgres(url);\n",
        },
        names: 'loads postgres, which',
      },
      'a password signed for a client of its own': {
        tree: {
          'infra/cdk/src/internal/third-reader/index.ts':
            "import { DsqlSigner } from '@aws-sdk/dsql-signer';\n",
        },
        names: 'loads @aws-sdk/dsql-signer',
      },
    },
  },
  'viewport-follows-keyboard': {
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
      'a meta tag its page never closes': {
        tree: { 'apps/demo/site/cut.html': '<meta name="viewport"' },
        names: 'apps/demo/site/cut.html: a meta tag no HTML parser finds here',
      },
    },
  },
  'vocabulary-paths': {
    clean: { 'apps/demo/VOCABULARY.md': GLOSSARY, 'apps/demo/api/src/songs/a.ts': '' },
    defects: {
      'a term whose folder is gone': {
        tree: { 'apps/demo/VOCABULARY.md': GLOSSARY.replace('songs/', 'gone/') },
        names: 'points at api/src/gone/',
      },
    },
  },
};

const SHELL_GATE = /(?:^|\/)check-[^/]*\.sh$/u;
const RUNS_ANOTHER_PROGRAM = 'knowledge-triggers';
const ENTRY = 'docs/knowledge/a.md';
const DELIVERED = "---\nsummary: A trap.\ntriggers:\n  commands:\n    - 'aws s3'\n---\n";

const plantedDefects = Object.entries(PLANTED_DEFECTS).flatMap(([name, { clean, defects }]) =>
  Object.entries(defects).map(([defect, planted]) => ({ name, defect, clean, ...planted })),
);

describe('a gate proves it catches its defect', () => {
  it('has a planted defect for every gate, and none for a gate that is gone', () => {
    const planted = [...Object.keys(PLANTED_DEFECTS), RUNS_ANOTHER_PROGRAM].toSorted();

    expect(planted).toStrictEqual(listGateNames());
  });

  it('finds no shell gate beside the runner, where nothing makes it plant a defect', () => {
    const shellGates = readdirSync(resolve(import.meta.dirname, '..'), { recursive: true })
      .map(String)
      .filter((path) => SHELL_GATE.test(path));

    expect(shellGates).toStrictEqual([]);
  });

  it.each(plantedDefects)('$name names $defect', async (planted) => {
    const { name, clean, tree, before, branch, names } = planted;
    const gate = await loadGate(name);

    expect(listRefusalsOf(gate, { tree: clean })).toStrictEqual([]);

    const refusals = listRefusalsOf(gate, {
      tree: { ...clean, ...tree },
      before: { ...clean, ...before },
      branch,
    });

    expect(refusals.join('\n')).toContain(names);
  });

  it.each(listGateNames().filter((name) => name !== 'branch-context'))(
    '%s refuses a repository where it recognises nothing',
    async (name) => {
      const report = (await loadGate(name)).run(plantRepository({ tree: {} }), { kind: 'all' });

      expect(report.refusals.map(({ kind }) => kind)).toContain('unreadable');
    },
  );
});

describe('the gate that runs another program', () => {
  const root = mkdtempSync(join(tmpdir(), 'knowledge-triggers-'));

  afterAll(() => rmSync(root, { recursive: true }));

  it('names an entry no hook can deliver', async () => {
    const reader = 'scripts/knowledge-triggers.py';
    mkdirSync(dirname(join(root, reader)), { recursive: true });
    mkdirSync(dirname(join(root, ENTRY)), { recursive: true });
    copyFileSync(resolve(import.meta.dirname, '../..', reader), join(root, reader));
    writeFileSync(join(root, ENTRY), DELIVERED);
    execFileSync('git', ['init', '-q'], { cwd: root });
    execFileSync('git', ['add', '.'], { cwd: root });
    const launch = { root, callerFolder: root, words: [RUNS_ANOTHER_PROGRAM] };

    expect((await launchGates(launch)).refusals).toStrictEqual([]);

    writeFileSync(join(root, ENTRY), '---\nsummary: A trap.\n---\n');
    const { status, refusals } = await launchGates(launch);

    expect(status).toBe(1);
    expect(refusals.join('\n')).toContain('declares no trigger');
  });
});
