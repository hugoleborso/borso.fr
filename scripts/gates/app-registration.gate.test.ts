import { describe, expect, it } from 'vitest';
import { listRefusalsOf, type Tree } from './in-memory-repository.adapter.ts';
import { gate } from './app-registration.gate.ts';

const CLIENT_PATH = 'apps/demo/api/src/database/client.ts';

const REGISTERED_TREE: Readonly<Record<string, string>> = {
  '.github/path-filters.yml': "demo: 'apps/demo/**'",
  'README.md': '# borso.fr',
  'apps/demo/api/src/helpers/observability/wide-event.setup.ts': "serviceName: 'demo-api'",
};

const RETRYING_CLIENT =
  'cachedDatabase = drizzle(retryingConflictAbortsOf(client, waitFor), { schema });';
const BARE_CLIENT = 'cachedDatabase = drizzle(client, { schema });';

const PREVIEWED_APP = {
  'apps/demo/cdk/lib/stack.ts': "new PreviewableApp(this, 'App', { bucketNameSuffix: 'account' });",
  'apps/demo/package.json': '{}',
};
const EDGE_FUNCTION_PATH = 'infra/cdk/src/internal/cf-host-routing-function.code.js';

function countRefusals(tree: Tree): number {
  return listRefusalsOf(gate, { tree: { ...REGISTERED_TREE, ...tree } }).length;
}

describe('app-registration, on what git tracks', () => {
  it('refuses a tracked app no path filter names', () => {
    const unregistered = { 'apps/demo/package.json': '{}', 'apps/other/package.json': '{}' };
    expect(countRefusals(unregistered)).toBe(1);
  });

  it('refuses a path filter whose app has no tracked file', () => {
    const filters = "demo: 'apps/demo/**'\nrenamed: 'apps/renamed/**'";
    expect(
      countRefusals({ 'apps/demo/package.json': '{}', '.github/path-filters.yml': filters }),
    ).toBe(1);
  });
});

const runTests = (command: string): string => JSON.stringify({ scripts: { test: command } });

describe('app-registration, on the configuration of the tests', () => {
  const config = 'test: { coverage: coverageGate() }';

  it('passes an app whose test scripts each open a test configuration', () => {
    const scripts = 'vitest run && vitest run --config vitest.browser.config.ts';
    expect(
      countRefusals({
        'apps/demo/package.json': runTests(scripts),
        'apps/demo/vitest.config.ts': config,
        'apps/demo/vitest.browser.config.ts': 'export default defineTestConfig({});',
      }),
    ).toBe(0);
  });

  it('refuses an app that runs its tests with no configuration', () => {
    expect(countRefusals({ 'apps/demo/package.json': runTests('vitest run') })).toBe(1);
  });

  it('refuses a test script that opens a file the lint rule does not read', () => {
    expect(
      countRefusals({
        'apps/demo/package.json': runTests('vitest run --config=open.ts'),
        'apps/demo/open.ts': 'export default {};',
      }),
    ).toBe(1);
  });
});

describe('app-registration, on a database client', () => {
  it('passes a client that hands Drizzle the retrying connection', () => {
    expect(countRefusals({ [CLIENT_PATH]: RETRYING_CLIENT })).toBe(0);
  });

  it('passes a client that decorates the retrying connection', () => {
    const decorated =
      'cachedDatabase = drizzle(measuring(retryingConflictAbortsOf(client, waitFor)), { schema });';
    expect(countRefusals({ [CLIENT_PATH]: decorated })).toBe(0);
  });

  it('refuses a client that hands Drizzle its connection directly', () => {
    expect(countRefusals({ [CLIENT_PATH]: BARE_CLIENT })).toBe(1);
  });

  it('refuses a client where one of two Drizzle calls skips the retry', () => {
    expect(countRefusals({ [CLIENT_PATH]: `${RETRYING_CLIENT}\n${BARE_CLIENT}` })).toBe(1);
  });

  it('passes a client the shared package builds', () => {
    const built = 'export const { getDatabase } = buildDatabaseReader(schema);';
    expect(countRefusals({ [CLIENT_PATH]: built })).toBe(0);
  });
});

describe('app-registration, on the edge function of the previews', () => {
  it('passes a previewed app the edge function lists', () => {
    expect(countRefusals({ ...PREVIEWED_APP, [EDGE_FUNCTION_PATH]: "  'demo'," })).toBe(0);
  });

  it('refuses a previewed app the edge function does not list', () => {
    expect(countRefusals({ ...PREVIEWED_APP, [EDGE_FUNCTION_PATH]: "  'other'," })).toBe(1);
  });

  it('passes an unlisted app that opted out of previews', () => {
    const optedOut = { 'apps/demo/package.json': '{ "previews": false }' };
    expect(countRefusals({ ...PREVIEWED_APP, ...optedOut, [EDGE_FUNCTION_PATH]: '' })).toBe(0);
  });
});
