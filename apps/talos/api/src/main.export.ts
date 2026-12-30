import { selectErrorReportingSettings } from '@borso/shared/observability/error-reporting';
import { type ArchivedExport, archiveExport } from './backups/export-archive.adapter';
import {
  reportUnhandledError,
  startErrorReporting,
} from './helpers/observability/error-reporting.adapter';
import { readErrorReportingInputs } from '@borso/shared/observability/error-reporting-inputs';
import { runInWideEvent } from './helpers/observability/wide-event.setup';

startErrorReporting(selectErrorReportingSettings({ ...readErrorReportingInputs(), stage: 'prod' }));

interface InvocationClock {
  readonly getRemainingTimeInMillis: () => number;
}

// @FollowsBlueprint api-lambda-entrypoint
export const handler = async (_event: unknown, clock: InvocationClock): Promise<ArchivedExport> => {
  try {
    return await runInWideEvent({ 'event.kind': 'scheduled', 'scheduled.job': 'export' }, () =>
      archiveExport({ remainingMilliseconds: clock.getRemainingTimeInMillis() }),
    );
  } catch (error) {
    await reportUnhandledError(error);
    throw error;
  }
};
