import type { Reporter, TestModule } from 'vitest/node';
import { describeOversizedFile, selectOversizedFiles } from './test-file-share.core';

export default class TestFileShareReporter implements Reporter {
  onTestRunEnd(modules: readonly TestModule[]): void {
    const files = modules.map((module) => ({
      path: module.relativeModuleId,
      milliseconds: module.diagnostic().duration,
    }));
    const shardCount = modules[0]?.project.vitest.config.shard?.count ?? 1;
    for (const file of selectOversizedFiles(files, shardCount)) {
      console.error(`[test-file-share] ${describeOversizedFile(file)}`);
      process.exitCode = 1;
    }
  }
}
