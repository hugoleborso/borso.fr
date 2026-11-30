// @FollowsBlueprint adapter-external-service
import { runHook } from './hook-runner.adapter.ts';
import { SESSION_START_CHECKS } from './session-start-checks.ts';

await runHook(async (event) =>
  event === 'SessionStart'
    ? SESSION_START_CHECKS
    : ((await import('./hook-events.ts')).CHECKS_BY_EVENT[event] ?? []),
);
