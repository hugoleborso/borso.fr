import { posix } from 'node:path';

const TEST_FILE = /\.test\.[cm]?[jt]sx?$/u;
const VITEST_CONFIGURATION = /(?:^|\/)vitest\.[\w.]*config\.ts$/u;
const PART_OF_ANOTHER_CONFIGURATION = /\.(?:mutation|timeout)\.config\.ts$/u;

export function isVitestConfiguration(path: string): boolean {
  return VITEST_CONFIGURATION.test(path);
}

export function listSuiteConfigurations(tracked: readonly string[]): readonly string[] {
  return tracked.filter(
    (path) => isVitestConfiguration(path) && !PART_OF_ANOTHER_CONFIGURATION.test(path),
  );
}

export function listConfigurationsNear(
  path: string,
  configurations: readonly string[],
): readonly string[] {
  const folders = configurations.map((configuration) => posix.dirname(configuration));
  const above = folders.filter((folder) => path.startsWith(`${folder}/`));
  const nearest = above.toSorted((left, right) => right.length - left.length).at(0);
  return configurations.filter((_, index) => folders[index] === '.' || folders[index] === nearest);
}

export function listTestFiles(paths: readonly string[]): readonly string[] {
  return paths.filter((path) => TEST_FILE.test(path));
}

export function listTestsNobodyRuns(
  tests: readonly string[],
  ran: ReadonlySet<string>,
): readonly string[] {
  return tests.filter((test) => !ran.has(test)).toSorted();
}
