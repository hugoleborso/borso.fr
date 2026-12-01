// @FollowsBlueprint adapter-external-service
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import type { Check, HookEvent } from './check.core.ts';
import { runHook } from './hook-runner.adapter.ts';

type ChecksByEvent = Readonly<Record<HookEvent, readonly Check[]>>;

const INSTALL_SCRIPT = join(import.meta.dirname, '..', 'install-repo-deps.sh');

function isMissingPackage(error: unknown): boolean {
  return error instanceof Error && 'code' in error && error.code === 'ERR_MODULE_NOT_FOUND';
}

async function loadChecks(): Promise<ChecksByEvent> {
  try {
    const { CHECKS_BY_EVENT } = await import('./hook-events.ts');
    return CHECKS_BY_EVENT;
  } catch (error) {
    if (!isMissingPackage(error)) throw error;
    spawnSync('bash', [INSTALL_SCRIPT], { stdio: ['ignore', process.stderr, process.stderr] });
    const rerun = spawnSync(process.execPath, process.argv.slice(1), { stdio: 'inherit' });
    process.exit(rerun.status ?? 1);
  }
}

runHook(await loadChecks());
