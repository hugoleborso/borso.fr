import { describe, expect, it } from 'vitest';
import { listRefusalsOf, type Tree } from './in-memory-repository.adapter.ts';
import { gate } from './app-registration.gate.ts';

const REGISTERED_TREE: Readonly<Record<string, string>> = {
  '.github/path-filters.yml': "demo: 'apps/demo/**'",
  'README.md': '# borso.fr',
  'apps/demo/api/src/helpers/observability/wide-event.setup.ts': "serviceName: 'demo-api'",
};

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
