import { type RestoreDrillStep, runRestoreDrill } from './backups/restore-drill.adapter';
import { runInWideEvent } from './helpers/observability/wide-event.adapter';

// @FollowsBlueprint api-lambda-entrypoint
export const handler = async (): Promise<RestoreDrillStep> =>
  await runInWideEvent({ 'event.kind': 'scheduled', 'scheduled.job': 'restore-drill' }, () =>
    runRestoreDrill(),
  );
