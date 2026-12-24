import { strykerPlugins as vitestRunnerPlugins } from '@stryker-mutator/vitest-runner';

export const ZERO_TEST_GUARD_REPORTER = 'zero-test-guard';

export const EVERY_SUITE_LOADS_RUNNER = 'vitest-every-suite-loads';

const SURVIVED = 'Survived';

const FAILURE_EXIT_CODE = 1;

const PATTERN_CHARACTERS = /[*?[\]{}!:]/;

function selectNamedFilesWithNoMutant(mutate, files) {
  return mutate.filter((entry) => !PATTERN_CHARACTERS.test(entry) && !(entry in files));
}

function isCoveredMutantThatRanNoTests(mutant) {
  const coveringTestCount = mutant.coveredBy?.length ?? 0;
  return mutant.status === SURVIVED && coveringTestCount > 0 && mutant.testsCompleted === 0;
}

function selectCoveredMutantsThatRanNoTests(files) {
  return Object.entries(files).flatMap(([fileName, { mutants }]) =>
    mutants
      .filter(isCoveredMutantThatRanNoTests)
      .map((mutant) => `${fileName}:${mutant.location.start.line} ${mutant.mutatorName}`),
  );
}

class ZeroTestGuardReporter {
  static inject = ['logger', 'options'];

  constructor(logger, options) {
    this.logger = logger;
    this.mutate = options.mutate;
  }

  onMutationTestReportReady(report) {
    for (const fileName of selectNamedFilesWithNoMutant(this.mutate, report.files)) {
      this.logger.info(
        `${fileName} has no row: Stryker made no mutant in it, so its tests are its only pin. See docs/knowledge/a-file-of-constant-tables-passes-mutation-with-no-mutant.md.`,
      );
    }
    const offenders = selectCoveredMutantsThatRanNoTests(report.files);
    if (offenders.length === 0) return;
    this.logger.error(
      [
        `${offenders.length} mutant(s) have covering tests but their run executed none, so "Survived" is the test runner failing to select tests, not a weak test.`,
        'The score above is not a measurement. See docs/dantotsus/vitest-5-ran-no-test-against-any-mutant.md.',
        ...offenders.slice(0, 10).map((offender) => `  ${offender}`),
      ].join('\n'),
    );
    process.exitCode = FAILURE_EXIT_CODE;
  }
}

function listSuitesThatFailedToLoad(files) {
  return files
    .filter((file) => file.result?.state === 'fail' && file.tasks.length === 0)
    .map((file) => `${file.name}: ${file.result.errors?.[0]?.message}`);
}

function createEverySuiteLoadsRunner(injector) {
  const [vitestRunner] = vitestRunnerPlugins;
  const runner = injector.injectFunction(vitestRunner.factory);
  const dryRun = runner.dryRun.bind(runner);
  runner.dryRun = async (options) => {
    const result = await dryRun(options);
    const unloaded = listSuitesThatFailedToLoad(runner.ctx.state.getFiles());
    if (unloaded.length === 0) return result;
    const errorMessage = `${unloaded.length} suite(s) failed to load, and Stryker drops them without a word. See docs/dantotsus/the-dry-run-that-passed-on-41-tests-of-1374.md. First: ${unloaded[0]}`;
    return { status: 'error', errorMessage };
  };
  return runner;
}
createEverySuiteLoadsRunner.inject = ['$injector'];

export const strykerPlugins = [
  { kind: 'TestRunner', name: EVERY_SUITE_LOADS_RUNNER, factory: createEverySuiteLoadsRunner },
  { kind: 'Reporter', name: ZERO_TEST_GUARD_REPORTER, injectableClass: ZeroTestGuardReporter },
];
