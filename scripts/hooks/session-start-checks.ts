// @FollowsBlueprint core-lookup-table
import type { Check } from './check.core.ts';
import { sessionEnv } from './checks/session-env.core.ts';
import { sessionStart } from './checks/session-start.core.ts';

export const SESSION_START_CHECKS: readonly Check[] = [sessionStart, sessionEnv];
