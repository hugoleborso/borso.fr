import { handle, type LambdaContext, type LambdaEvent } from '@hono/aws-lambda';
import { createApp } from './app';
import {
  isRegistrationSweepEvent,
  type RegistrationSweepEvent,
} from './helpers/lambda-event/lambda-event.core';
import {
  flushErrorReports,
  reportUnhandledError,
  startErrorReporting,
} from './helpers/observability/error-reporting.adapter';
import { selectErrorReportingSettings } from './helpers/observability/error-reporting.core';
import { readErrorReportingInputs } from './helpers/observability/error-reporting.environment';
import { runInWideEvent } from './helpers/observability/wide-event.adapter';
import { sweepRegistrations } from './registration/registration-sweep.service';

/**
 * @Blueprint api-lambda-entrypoint
 * @BlueprintName API Lambda Entrypoint
 * @BlueprintUsage Use for the Lambda handler of a Hono API. Build the app once, export the adapted handler, declare no route here.
 * @BlueprintDescription Calls `createApp` at module scope so the router is assembled during the cold start and reused by every warm invocation, then exports only the result of `handle`, which keeps the composition root the single place routes are declared.
 */
startErrorReporting(selectErrorReportingSettings(readErrorReportingInputs()));

const app = createApp();

const httpHandler = handle(app);

async function runScheduledSweep(now: Date): Promise<void> {
  try {
    await sweepRegistrations(now);
  } catch (error) {
    reportUnhandledError(error);
    throw error;
  } finally {
    await flushErrorReports();
  }
}

export const handler = async (
  event: LambdaEvent | RegistrationSweepEvent,
  lambdaContext?: LambdaContext,
) => {
  const isScheduledSweep = isRegistrationSweepEvent(event);
  if (isScheduledSweep) {
    await runInWideEvent({ 'event.kind': 'scheduled', 'scheduled.job': event.job }, () =>
      runScheduledSweep(new Date()),
    );
    return;
  }
  return httpHandler(event, lambdaContext);
};
