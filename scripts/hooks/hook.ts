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

async function importChecks(): Promise<ChecksByEvent> {
  const { CHECKS_BY_EVENT } = await import('./hook-events.ts');
  return CHECKS_BY_EVENT;
}

async function loadChecks(): Promise<ChecksByEvent> {
  try {
    return await importChecks();
  } catch (error) {
    if (!isMissingPackage(error)) throw error;
    spawnSync('bash', [INSTALL_SCRIPT], { stdio: ['ignore', process.stderr, process.stderr] });
    return importChecks();
  }
}

runHook(await loadChecks());
