// @FollowsBlueprint adapter-external-service
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { runHook } from './hook-runner.adapter.ts';
import { loadChecksOrRerun, standInForUnloadableChecks } from './load-checks.core.ts';

const RERUN_MARKER = 'BORSO_HOOK_RERUN_AFTER_INSTALL';
const INSTALL_SCRIPT = join(import.meta.dirname, '..', 'install-repo-deps.sh');

function installAndRerun(): never {
  spawnSync('bash', [INSTALL_SCRIPT], { stdio: ['ignore', process.stderr, process.stderr] });
  const env = { ...process.env, [RERUN_MARKER]: '1' };
  const argv = [...process.execArgv, ...process.argv.slice(1)];
  process.exit(spawnSync(process.execPath, argv, { stdio: 'inherit', env }).status ?? 1);
}

const importChecks = async () => (await import('./hook-events.ts')).CHECKS_BY_EVENT;
const checks = await loadChecksOrRerun(
  importChecks,
  process.env[RERUN_MARKER] ? null : installAndRerun,
).catch(standInForUnloadableChecks);
runHook(checks);
