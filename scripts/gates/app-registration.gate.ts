import { posix } from 'node:path';
import { parseSync, Visitor } from 'oxc-parser';
import { listTagMentions } from './html-tags.utils.ts';
import type { Repository } from './repository.types.ts';
import { defineGate, type Finding, judgeFindings } from './runner.core.ts';

const PATH_FILTERS = '.github/path-filters.yml';
const EDGE_FUNCTION = 'infra/cdk/src/internal/cf-host-routing-function.code.js';
const FAN_OUT_KEYS = new Set(['infra', 'deps', 'shared']);
const OWNERS_OF_THEIR_BUCKET_NAME = new Set([
  'borso-fr',
  'borsouvertures',
  'last-loop-lepin',
  'pragma',
  'banana-rush',
]);
const HERO_TEXT = /src="docs\/assets\/readme\/hero\.jpg" alt="([^"]*)"/gu;
const APPLIED_MIGRATIONS = /^\s*"dev:db":\s*"[^"]*(?:test\/dev-database\.setup\.ts|dev-db\.sh)/mu;

const LOGGING = 'api/src/helpers/observability/wide-event.setup.ts';
const PAGE = 'site/index.html';
const SITE_CODE = 'site/src';
const REPORTING_FOLDER = 'site/src/observability/';
const TEST_FILE = /\.test\.tsx?$/u;
const REPORTED_NAME = 'app';
const STARTS_THE_REPORTING = 'startErrorReporting';

const TEST_RUN = /\bvitest run\b(?:[^"&]*--config[= ]([^\s"]+))?/gu;
const TEST_CONFIG = /^vitest(?:\.\w+)?\.config\.ts$/u;

interface Rule {
  readonly isBroken: (application: Application) => boolean;
  readonly why: (slug: string) => string;
}

interface Application {
  readonly slug: string;
  readonly read: (path: string) => string;
  readonly has: (path: string) => boolean;
  readonly infrastructure: string;
  readonly hasSite: boolean;
  readonly reporting: readonly string[];
  readonly title: string;
  readonly pathFilters: readonly string[];
  readonly heroText: string;
  readonly edgeFunction: readonly string[];
}

function readFirstImport(source: string): string | null {
  const { program } = parseSync('entry.tsx', source);
  const [first] = program.body;
  const isRunForItself = first?.type === 'ImportDeclaration' && first.specifiers.length === 0;
  return isRunForItself ? first.source.value : null;
}

function isStartingTheReporting(source: string): boolean {
  let isCalled = false;
  new Visitor({
    CallExpression: ({ callee }) => {
      isCalled ||= callee.type === 'Identifier' && callee.name === STARTS_THE_REPORTING;
    },
  }).visit(parseSync('setup.ts', source).program);
  return isCalled;
}

function isReportingStarted({ read, has }: Application): boolean {
  const entry = listTagMentions(read(PAGE), 'script').find(
    ({ attributes }) => attributes?.get('type') === 'module' && attributes.has('src'),
  )?.attributes;
  const entryPath = `site${entry?.get('src') ?? ''}`;
  const reporting = has(entryPath) ? readFirstImport(read(entryPath)) : null;
  if (reporting === null) return false;
  const reportingPath = `${posix.join(posix.dirname(entryPath), reporting)}.ts`;
  return reportingPath.startsWith(REPORTING_FOLDER) && isStartingTheReporting(read(reportingPath));
}

function listReportedNames(source: string): string[] {
  const names: string[] = [];
  new Visitor({
    Property: ({ key, value }) => {
      if (key.type !== 'Identifier' || key.name !== REPORTED_NAME) return;
      names.push(value.type === 'Literal' ? String(value.value) : '');
    },
  }).visit(parseSync('reporting.ts', source).program);
  return names;
}

function isReportedOnlyAs({ slug, reporting }: Application): boolean {
  const names = reporting.flatMap(listReportedNames);
  return names.length > 0 && names.every((name) => name === slug);
}

function isTestedWithoutItsConfig({ has, read }: Application): boolean {
  return [...read('package.json').matchAll(TEST_RUN)].some(
    ([, config = 'vitest.config.ts']) => !(TEST_CONFIG.test(config) && has(config)),
  );
}

const RULES: readonly Rule[] = [
  {
    isBroken: ({ slug, pathFilters }) => !pathFilters.includes(`${slug}: 'apps/${slug}/**'`),
    why: (slug) =>
      `${slug} has no filter in ${PATH_FILTERS}, so it never gets a preview deploy and nothing reports that. Append: ${slug}: 'apps/${slug}/**'`,
  },
  {
    isBroken: ({ has, read }) =>
      has('vitest.config.ts') && !read('vitest.config.ts').includes('coverage: coverageGate('),
    why: () =>
      'vitest.config.ts does not take its coverage from coverageGate. Import it from scripts/vitest-coverage-gate.ts and set coverage: coverageGate(). See docs/dantotsus/two-coverage-runs-shared-one-scratch-folder.md',
  },
  {
    isBroken: isTestedWithoutItsConfig,
    why: (slug) =>
      `a test script of ${slug} opens no vitest*.config.ts, so its tests reach the internet and may call production. Give it one that exports defineTestConfig(…), from @borso/shared/build/closed-network`,
  },
  {
    isBroken: ({ has, read }) =>
      has('api/src/database/migrations') && !APPLIED_MIGRATIONS.test(read('package.json')),
    why: (slug) =>
      `${slug} owns migrations but its dev:db does not apply them, so pnpm dev serves an empty schema. Point it at test/dev-database.setup.ts. See docs/dantotsus/pnpm-dev-served-an-empty-database.md`,
  },
  {
    isBroken: ({ read }) =>
      read('api/src/database/client.ts')
        .split('\n')
        .some(
          (line) =>
            line.includes('drizzle(') && !/drizzle\(.*retryingConflictAbortsOf\(/u.test(line),
        ),
    why: (slug) =>
      `${slug}'s database client hands its connection to Drizzle without retryingConflictAbortsOf. Build the client with buildDatabaseReader(schema), from @borso/shared/persistence/database/database-reader. See docs/dantotsus/the-read-every-deploy-could-break.md`,
  },
  {
    isBroken: ({ slug, has, read }) =>
      has('api/src') && !read(LOGGING).includes(`serviceName: '${slug}-api'`),
    why: (slug) =>
      `${slug} does not sign its events with its own name in ${LOGGING}. Write serviceName: '${slug}-api'`,
  },
  {
    isBroken: (application) =>
      application.hasSite && !(isReportingStarted(application) && isReportedOnlyAs(application)),
    why: (slug) =>
      `${slug}'s site never starts its error reporting under its own name. Make import './observability/error-reporting.setup' the first import of the script ${PAGE} loads first, and call startErrorReporting from @borso/shared/observability/browser-reporting there with app: '${slug}'. See docs/dantotsus/a-new-application-was-a-copied-folder.md`,
  },
  {
    isBroken: ({ title, heroText }) => !heroText.toLowerCase().includes(title.toLowerCase()),
    why: (slug) =>
      `${slug} is not in the README hero image. Add its phone to docs/assets/readme/hero.jpg and its page title to the image's alt text`,
  },
  {
    isBroken: ({ slug, read, edgeFunction }) =>
      read('cdk/lib/stack.ts').includes('new PreviewableApp') &&
      !read('package.json').includes('"previews": false') &&
      !edgeFunction.includes(`  '${slug}',`),
    why: (slug) =>
      `${slug} is not in SINGLE_PAGE_APPS in ${EDGE_FUNCTION}. Add it, then refresh the snapshot: pnpm --filter @borso/shared-infra exec vitest run -u. See docs/dantotsus/the-app-lists-only-ci-compared.md`,
  },
  {
    isBroken: ({ slug, infrastructure }) =>
      !OWNERS_OF_THEIR_BUCKET_NAME.has(slug) &&
      /\b(?:StaticSite|PreviewableApp)\b/u.test(infrastructure) &&
      !infrastructure.includes("bucketNameSuffix: 'account'"),
    why: (slug) =>
      `${slug} deploys a prod bucket named ${slug}-prod, a name S3 may already have given to another account. Pass bucketNameSuffix: 'account' to StaticSite, or frontend.bucketNameSuffix to PreviewableApp. See docs/dantotsus/a-bucket-name-someone-else-already-owned.md`,
  },
];

function readIfThere({ has, read }: Repository, path: string): string {
  return has(path) ? read(path) : '';
}

function listApplications({ list }: Repository): string[] {
  return [...new Set(list(/^apps\/[^/]+\//u).map((path) => path.split('/')[1] ?? ''))];
}

function describeApplication(slug: string, repository: Repository): Application {
  const folder = `apps/${slug}/`;
  const read = (path: string): string => readIfThere(repository, `${folder}${path}`);
  const listFilesUnder = (path: string): readonly string[] =>
    repository.list(new RegExp(`^${folder}${path}`, 'u'));
  return {
    slug,
    read,
    has: (path) => repository.has(`${folder}${path}`),
    infrastructure: listFilesUnder('(?:bin|cdk)/').map(repository.read).join('\n'),
    hasSite: listFilesUnder(`${SITE_CODE}/`).length > 0,
    reporting: listFilesUnder(REPORTING_FOLDER)
      .filter((file) => !TEST_FILE.test(file))
      .map(repository.read),
    title: /<title>([^<]*)/u.exec(read(PAGE))?.[1] ?? '',
    pathFilters: readIfThere(repository, PATH_FILTERS).split('\n'),
    heroText: [...readIfThere(repository, 'README.md').matchAll(HERO_TEXT)].join('\n'),
    edgeFunction: readIfThere(repository, EDGE_FUNCTION).split('\n'),
  };
}

function listApplicationFindings(application: Application): Finding[] {
  return RULES.filter(({ isBroken }) => isBroken(application)).map(({ why }) => ({
    why: why(application.slug),
  }));
}

function listDeclaredKeys(repository: Repository): string[] {
  return [...readIfThere(repository, PATH_FILTERS).matchAll(/^([a-z0-9-]+):/gmu)]
    .map(([, key = '']) => key)
    .filter((key) => !FAN_OUT_KEYS.has(key));
}

export const gate = defineGate({
  judgedOn: 'tree',
  scope:
    /^. (?:apps\/[^/]+\/(?:package\.json|vitest[^/]*\.config\.ts$|site\/index\.html$|bin\/|cdk\/|api\/src\/(?:database\/(?:migrations\/|client\.ts$)|helpers\/observability\/wide-event\.setup\.ts$)|site\/src\/(?:[^/]+\.tsx?$|observability\/))|\.github\/path-filters\.yml$|commitlint\.config\.js$|README\.md$|infra\/cdk\/src\/internal\/cf-host-routing-function\.code\.js$)/u,
  subjects: (repository) => [
    ...listApplications(repository).map((slug) => ({
      at: `apps/${slug}`,
      slug,
      isApplication: true,
    })),
    ...listDeclaredKeys(repository).map((slug) => ({
      at: PATH_FILTERS,
      slug,
      isApplication: false,
    })),
  ],
  judge: ({ slug, isApplication }, repository) => {
    if (isApplication)
      return judgeFindings(listApplicationFindings(describeApplication(slug, repository)));
    const isKnown = listApplications(repository).includes(slug);
    return judgeFindings(
      isKnown ? [] : [{ why: `declares '${slug}' and apps/${slug} does not exist` }],
    );
  },
  advice: 'An app the workflows and the commit gate do not know is skipped in silence.',
});
