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
const SITE_ENTRY = 'site/src/main.tsx';
const IMPORTS_REPORTING_TO_RUN_IT = /^import '\.\/observability\//mu;
const NAMES_FROM_REPORTING = /^import \{([^}]*)\} from '\.\/observability\//gmu;
const TESTS_THE_REPORTING = /\.test\.tsx?$/u;
const REPORTED_NAMES = /\bapp: '([^']*)'/gu;

interface Rule {
  readonly isBroken: (application: Application) => boolean;
  readonly why: (slug: string) => string;
}

interface Application {
  readonly slug: string;
  readonly read: (path: string) => string;
  readonly has: (path: string) => boolean;
  readonly infrastructure: string;
  readonly reporting: string;
  readonly title: string;
  readonly pathFilters: readonly string[];
  readonly heroText: string;
  readonly edgeFunction: readonly string[];
}

function isReportingStarted(entry: string): boolean {
  if (IMPORTS_REPORTING_TO_RUN_IT.test(entry)) return true;
  return [...entry.matchAll(NAMES_FROM_REPORTING)]
    .flatMap(([, names = '']) => names.split(','))
    .some((name) => entry.split('\n').includes(`${name.trim()}();`));
}

function isReportedOnlyAs(slug: string, reporting: string): boolean {
  const names = [...reporting.matchAll(REPORTED_NAMES)].map(([, name]) => name);
  return names.length > 0 && names.every((name) => name === slug);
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
      `${slug}'s database client hands its connection to Drizzle without retryingConflictAbortsOf. Write drizzle(retryingConflictAbortsOf(client, waitFor), { schema }), from @borso/shared/persistence/database/conflict-abort. See docs/dantotsus/the-read-every-deploy-could-break.md`,
  },
  {
    isBroken: ({ slug, has, read }) =>
      has(LOGGING) && !read(LOGGING).includes(`serviceName: '${slug}-api'`),
    why: (slug) =>
      `${slug} signs its events with another name in ${LOGGING}. Write serviceName: '${slug}-api'`,
  },
  {
    isBroken: ({ slug, has, read, reporting }) =>
      has(SITE_ENTRY) &&
      !(isReportingStarted(read(SITE_ENTRY)) && isReportedOnlyAs(slug, reporting)),
    why: (slug) =>
      `${slug}'s site never starts its error reporting under its own name. Import ./observability/error-reporting.setup first in ${SITE_ENTRY}, and call startErrorReporting from @borso/shared/observability/browser-reporting there with app: '${slug}'. See docs/dantotsus/archipels-site-sent-no-event-to-sentry.md`,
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
  const joinFilesUnder = (path: string, leftOut = /^$/u): string =>
    repository
      .list(new RegExp(`^${folder}${path}/`, 'u'))
      .filter((file) => !leftOut.test(file))
      .map((file) => repository.read(file))
      .join('\n');
  return {
    slug,
    read,
    has: (path) => repository.has(`${folder}${path}`),
    infrastructure: joinFilesUnder('(?:bin|cdk)'),
    reporting: joinFilesUnder('site/src/observability', TESTS_THE_REPORTING),
    title: /<title>([^<]*)/u.exec(read('site/index.html'))?.[1] ?? '',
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
    /^. (?:apps\/[^/]+\/(?:package\.json|vitest\.config\.ts$|site\/index\.html$|bin\/|cdk\/|api\/src\/(?:database\/(?:migrations\/|client\.ts$)|helpers\/observability\/wide-event\.setup\.ts$)|site\/src\/(?:main\.tsx$|observability\/))|\.github\/path-filters\.yml$|commitlint\.config\.js$|README\.md$|infra\/cdk\/src\/internal\/cf-host-routing-function\.code\.js$)/u,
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
