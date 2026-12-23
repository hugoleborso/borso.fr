import { selectErrorReportingSettings } from '@domain/error-reporting.core';
import { type ArchivedExport, archiveExport } from './backups/export-archive.adapter';
import {
  reportUnhandledError,
  startErrorReporting,
} from './helpers/observability/error-reporting.adapter';
import { readErrorReportingInputs } from './helpers/observability/error-reporting.environment';
import { runInWideEvent } from './helpers/observability/wide-event.adapter';

startErrorReporting(selectErrorReportingSettings(readErrorReportingInputs()));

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
