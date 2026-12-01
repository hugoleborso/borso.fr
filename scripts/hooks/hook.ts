// @FollowsBlueprint adapter-external-service
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { loadChecksOrRerun } from './load-checks.core.ts';
import { runHook } from './hook-runner.adapter.ts';

const INSTALL_SCRIPT = join(import.meta.dirname, '..', 'install-repo-deps.sh');
const RERUN_MARKER = 'BORSO_HOOK_RERUN_AFTER_INSTALL';

const checks = await loadChecksOrRerun({
  importChecks: async () => (await import('./hook-events.ts')).CHECKS_BY_EVENT,
  isRerun: process.env[RERUN_MARKER] === '1',
  install: () => {
    spawnSync('bash', [INSTALL_SCRIPT], { stdio: ['ignore', process.stderr, process.stderr] });
  },
  rerun: () =>
    spawnSync(process.execPath, [...process.execArgv, ...process.argv.slice(1)], {
      stdio: 'inherit',
      env: { ...process.env, [RERUN_MARKER]: '1' },
    }).status ?? 1,
  exit: (status) => process.exit(status),
});

runHook(checks);
