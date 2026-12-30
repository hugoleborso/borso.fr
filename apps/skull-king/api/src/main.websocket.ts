import { selectErrorReportingSettings } from '@borso/shared/observability/error-reporting';
import { readErrorReportingInputs } from '@borso/shared/observability/error-reporting-inputs';
import { buildSocketAnswer } from '@borso/shared/realtime/socket-answer';
import {
  reportHandlerFailures,
  startErrorReporting,
} from './helpers/observability/error-reporting.adapter';
import { runInWideEvent } from './helpers/observability/wide-event.setup';
import { buildSocketReply } from './realtime/realtime.service';

startErrorReporting(selectErrorReportingSettings(readErrorReportingInputs()));

// @FollowsBlueprint api-lambda-entrypoint
export const handler = reportHandlerFailures(buildSocketAnswer(runInWideEvent, buildSocketReply));
