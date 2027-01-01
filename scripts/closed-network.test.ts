import { execFile } from 'node:child_process';
import { globSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { get } from 'node:https';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const REPOSITORY = fileURLToPath(new URL('..', import.meta.url));
const VITEST = fileURLToPath(new URL('../node_modules/vitest/vitest.mjs', import.meta.url));
const VITEST_FROM_CODE = new URL('../node_modules/vitest/dist/node.js', import.meta.url).href;
const REACHED_HOST = /a test reached for (\w+)\.invalid/gu;
const START_TIMEOUT_MILLISECONDS = 60_000;

const CALLS_OUT = `
import { execFileSync } from 'node:child_process';
import { get } from 'node:https';
it('calls with fetch', async () => { await fetch('https://fetch.invalid'); });
it('calls as a vendor SDK', async () => {
  await new Promise((resolve, reject) => { get('https://sdk.invalid', resolve).on('error', reject); });
});
it('calls from another process', () => {
  execFileSync(process.execPath, ['--eval', "fetch('https://child.invalid')"], { encoding: 'utf8' });
});
`;
const OPEN_CONFIGURATION = "{ test: { globals: true, include: ['*.test.js'] } }";

const FILES = {
  'calls-out.test.js': CALLS_OUT,
  'plain/calls-out.test.js': CALLS_OUT,
  'contract.config.ts': `export default ${OPEN_CONFIGURATION};`,
  'vite.config.ts': `export default ${OPEN_CONFIGURATION};`,
  'vitest.contract.config.ts': "export { default } from './vite.config';",
  'projects.config.ts': `export default { test: { projects: [${OPEN_CONFIGURATION}] } };`,
  'global-setup.js': "export default async () => { await fetch('https://setup.invalid'); };",
  'global-setup.config.ts': "export default { test: { globalSetup: './global-setup.js' } };",
  'start.mjs': `import { startVitest } from '${VITEST_FROM_CODE}'; await startVitest('test', [], { run: true });`,
} as const;

const askWithTheNodeModule = async (url: string) =>
  await new Promise((resolve, reject) => {
    get(url, resolve).on('error', reject);
  });

describe('the network of a test process', () => {
  it('refuses fetch to another machine and names it', async () => {
    await expect(fetch('https://talos.invalid/api')).rejects.toMatchObject({
      cause: { message: 'a test reached for talos.invalid, and a test stays on its machine' },
    });
  });

  it('refuses the vendor SDKs, which go through node:https', async () => {
    await expect(askWithTheNodeModule('https://s3.invalid')).rejects.toThrow(
      'a test reached for s3.invalid',
    );
  });

  it('lets a test reach a server on its own machine', async () => {
    const server = createServer((_request, response) => response.end('here'));
    await new Promise<void>((resolve) => server.listen(0, 'localhost', resolve));
    const address = server.address();
    const port = typeof address === 'object' ? address?.port : undefined;
    const answer = await fetch(`http://localhost:${String(port)}`);
    expect(await answer.text()).toBe('here');
    server.close();
  });
});

describe('the Vitest each workspace installs', () => {
  it('loads closed-network.setup.js before anything else, whatever its version', () => {
    const installed = globSync('{.,apps/*,infra/*,packages/*}/node_modules/vitest/dist/path.js', {
      cwd: REPOSITORY,
    });
    const open = installed.filter(
      (path) =>
        !/^import '[./]+closed-network\.setup\.js';/u.test(
          readFileSync(join(REPOSITORY, path), 'utf8'),
        ),
    );
    expect({ hasFoundSome: installed.length > 1, open }).toEqual({ hasFoundSome: true, open: [] });
  });
});

describe('Vitest, started in a folder that closes nothing itself', () => {
  let folder: string;

  beforeAll(() => {
    folder = mkdtempSync(join(tmpdir(), 'open-tests-'));
    mkdirSync(join(folder, 'plain'));
    for (const [name, content] of Object.entries(FILES)) writeFileSync(join(folder, name), content);
  });

  afterAll(() => {
    rmSync(folder, { recursive: true });
  });

  const listRefusedCalls = async (command: readonly string[]): Promise<readonly string[]> => {
    const env = { PATH: process.env.PATH, NO_COLOR: '1' };
    const output = await new Promise<string>((resolve) => {
      execFile(process.execPath, command, { cwd: folder, env }, (_failure, stdout, stderr) => {
        resolve(stdout + stderr);
      });
    });
    return [
      ...new Set([...output.matchAll(REACHED_HOST)].flatMap(([, host]) => host ?? [])),
    ].sort();
  };

  it.each([
    ['-c, on an object exported by default', 'run -c contract.config.ts'],
    ['--run --config, in that order', '--run --config contract.config.ts'],
    ['a configuration re-exported', 'run --config vitest.contract.config.ts --root .'],
    ['the configuration of the site', 'run'],
    ['no configuration', 'run --globals --root plain'],
    ['projects written inline', 'run -c projects.config.ts'],
    ['worker threads', 'run -c contract.config.ts --pool=threads'],
    ['processes with their own context', 'run -c contract.config.ts --pool=vmForks'],
    ['threads with their own context', 'run -c contract.config.ts --pool=vmThreads'],
  ])(
    'refuses each call to another machine with %s',
    async (_way, options) => {
      expect(await listRefusedCalls([VITEST, ...options.split(' ')])).toEqual([
        'child',
        'fetch',
        'sdk',
      ]);
    },
    START_TIMEOUT_MILLISECONDS,
  );

  it(
    'refuses each call to another machine when a script starts Vitest, as Stryker does',
    async () => {
      expect(await listRefusedCalls(['start.mjs'])).toEqual(['child', 'fetch', 'sdk']);
    },
    START_TIMEOUT_MILLISECONDS,
  );

  it(
    'refuses a call to another machine from a globalSetup',
    async () => {
      const command = [VITEST, 'run', '-c', 'global-setup.config.ts'];
      expect(await listRefusedCalls(command)).toEqual(['setup']);
    },
    START_TIMEOUT_MILLISECONDS,
  );
});
