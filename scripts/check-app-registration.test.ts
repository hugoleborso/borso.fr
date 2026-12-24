import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

const GATE = 'check-app-registration.sh';
const CLIENT_PATH = 'apps/demo/api/src/database/client.ts';

const REGISTERED_TREE: Readonly<Record<string, string>> = {
  '.github/path-filters.yml': "demo: 'apps/demo/**'",
  'README.md': '# borso.fr',
};

const RETRYING_CLIENT =
  'cachedDatabase = drizzle(retryingConflictAbortsOf(client, waitFor), { schema });';
const BARE_CLIENT = 'cachedDatabase = drizzle(client, { schema });';

const PREVIEWED_APP = {
  'apps/demo/cdk/lib/stack.ts': "new PreviewableApp(this, 'App', { bucketNameSuffix: 'account' });",
  'apps/demo/package.json': '{}',
};
const EDGE_FUNCTION_PATH = 'infra/cdk/src/internal/cf-host-routing-function.code.js';

const UNTRACKED_FOLDER = 'apps/renamed/node_modules';

const trees: string[] = [];

function runGate(tree: Readonly<Record<string, string>>): number {
  const directory = mkdtempSync(join(tmpdir(), 'app-registration-gate-'));
  trees.push(directory);
  mkdirSync(join(directory, 'scripts'));
  copyFileSync(resolve(import.meta.dirname, GATE), join(directory, 'scripts', GATE));
  for (const [path, content] of Object.entries({ ...REGISTERED_TREE, ...tree })) {
    mkdirSync(dirname(join(directory, path)), { recursive: true });
    writeFileSync(join(directory, path), `${content}\n`);
  }
  execFileSync('git', ['init', '--quiet', directory]);
  execFileSync('git', ['-C', directory, 'add', '.']);
  mkdirSync(join(directory, UNTRACKED_FOLDER), { recursive: true });
  try {
    execFileSync(join(directory, 'scripts', GATE), { stdio: 'pipe' });
    return 0;
  } catch (error) {
    if (error instanceof Error && 'status' in error && typeof error.status === 'number') {
      return error.status;
    }
    throw error;
  }
}

afterEach(() => {
  for (const directory of trees.splice(0)) {
    rmSync(directory, { recursive: true, force: true });
  }
});

describe('check-app-registration.sh, on what git tracks', () => {
  it('passes the folder a renamed app leaves behind, which holds no tracked file', () => {
    expect(runGate({ 'apps/demo/package.json': '{}' })).toBe(0);
  });

  it('refuses a tracked app no path filter names', () => {
    const unregistered = { 'apps/demo/package.json': '{}', 'apps/other/package.json': '{}' };
    expect(runGate(unregistered)).toBe(1);
  });

  it('refuses a path filter whose app has no tracked file, though its folder is there', () => {
    const filters = "demo: 'apps/demo/**'\nrenamed: 'apps/renamed/**'";
    expect(runGate({ 'apps/demo/package.json': '{}', '.github/path-filters.yml': filters })).toBe(
      1,
    );
  });
});

describe('check-app-registration.sh, on a database client', () => {
  it('passes a client that hands Drizzle the retrying connection', () => {
    expect(runGate({ [CLIENT_PATH]: RETRYING_CLIENT })).toBe(0);
  });

  it('passes a client that decorates the retrying connection', () => {
    const decorated =
      'cachedDatabase = drizzle(measuring(retryingConflictAbortsOf(client, waitFor)), { schema });';
    expect(runGate({ [CLIENT_PATH]: decorated })).toBe(0);
  });

  it('refuses a client that hands Drizzle its connection directly', () => {
    expect(runGate({ [CLIENT_PATH]: BARE_CLIENT })).toBe(1);
  });

  it('refuses a client where one of two Drizzle calls skips the retry', () => {
    expect(runGate({ [CLIENT_PATH]: `${RETRYING_CLIENT}\n${BARE_CLIENT}` })).toBe(1);
  });

  it('passes an app whose client calls no Drizzle at all', () => {
    expect(runGate({ [CLIENT_PATH]: 'export const client = postgres(url);' })).toBe(0);
  });
});

describe('check-app-registration.sh, on the edge function of the previews', () => {
  it('passes a previewed app the edge function lists', () => {
    expect(runGate({ ...PREVIEWED_APP, [EDGE_FUNCTION_PATH]: "  'demo'," })).toBe(0);
  });

  it('refuses a previewed app the edge function does not list', () => {
    expect(runGate({ ...PREVIEWED_APP, [EDGE_FUNCTION_PATH]: "  'other'," })).toBe(1);
  });

  it('passes an unlisted app that opted out of previews', () => {
    const optedOut = { 'apps/demo/package.json': '{ "previews": false }' };
    expect(runGate({ ...PREVIEWED_APP, ...optedOut, [EDGE_FUNCTION_PATH]: '' })).toBe(0);
  });
});
