import type { Reporter, TestModule } from 'vitest/node';
import { describeOversizedFile, selectOversizedFiles } from './test-file-share.core';

export default class TestFileShareReporter implements Reporter {
  onTestRunEnd(modules: readonly TestModule[]): void {
    const files = modules.map((module) => ({
      path: module.relativeModuleId,
      milliseconds: module.diagnostic().duration,
    }));
    for (const file of selectOversizedFiles(files)) {
      console.error(`[test-file-share] ${describeOversizedFile(file)}`);
      process.exitCode = 1;
    }
  }
}
