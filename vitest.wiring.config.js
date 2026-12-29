import { copyFileSync, globSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { defineConfig } from 'vitest/config';

const READS_SOURCE_AS_TEXT = /\?raw|readFileSync|import\.meta\.glob/u;
const OPENS_EVERY_SCREEN = /kept-routes|one-missing-read|BAND_COLLECTION_NAMES/u;
const DATABASE_SUITES = 'back-e2e';
const A_FAILURE_SEEN_TWICE = { retry: 1, testTimeout: 20_000 };
const LEAVES_THE_WORKSPACE = '../';

const sandbox = process.cwd();
const { WIRING_WORKSPACE: workspace = sandbox, DATABASE_URL: databaseUrl } = process.env;

function moveToTheSandbox(value) {
  if (typeof value === 'string') {
    if (value.startsWith(LEAVES_THE_WORKSPACE)) return resolve(workspace, value);
    return value.startsWith(workspace) ? value.replace(workspace, sandbox) : value;
  }
  if (Array.isArray(value)) return value.map(moveToTheSandbox);
  if (typeof value !== 'object' || value === null) return value;
  return Object.fromEntries(
    Object.entries(value).map(([key, inside]) => [key, moveToTheSandbox(inside)]),
  );
}

function isUnfitToGradeAWire(file) {
  const source = readFileSync(join(sandbox, file), 'utf8');
  return READS_SOURCE_AS_TEXT.test(source) || OPENS_EVERY_SCREEN.test(source);
}

function gradeWiresWith(suite) {
  const { include, exclude = [] } = suite.test;
  const unfit = globSync(include, { cwd: sandbox }).filter(isUnfitToGradeAWire);
  return {
    ...suite,
    test: { ...suite.test, ...A_FAILURE_SEEN_TWICE, exclude: [...exclude, ...unfit] },
  };
}

function putTheLockfileTheStacksLookFor() {
  if (sandbox === workspace) return;
  copyFileSync(new URL('./pnpm-lock.yaml', import.meta.url), join(sandbox, 'pnpm-lock.yaml'));
}

putTheLockfileTheStacksLookFor();

const requireFromVitest = createRequire(createRequire(import.meta.url).resolve('vitest/config'));
const { loadConfigFromFile } = await import(pathToFileURL(requireFromVitest.resolve('vite')).href);
const { config } = await loadConfigFromFile(
  { command: 'serve', mode: 'test' },
  join(workspace, 'vitest.config.ts'),
);
const own = moveToTheSandbox(config);
const suites = own.test.projects ?? [own];

export default defineConfig({
  root: sandbox,
  server: { fs: { strict: false } },
  test: {
    projects: suites
      .filter(({ test }) => databaseUrl || !test.name?.startsWith(DATABASE_SUITES))
      .map(gradeWiresWith),
  },
});
