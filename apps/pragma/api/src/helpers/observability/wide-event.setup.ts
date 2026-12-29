import { buildRequestTracing } from '@borso/shared/observability/request-tracing';
import { buildWideEventRun } from '@borso/shared/observability/wide-event';
import { buildWideEventRecording } from '@borso/shared/observability/wide-event-recording';
import {
  findActiveTraceId,
  recordAttributesOnActiveSpan,
  traceIncomingRequest,
} from './error-reporting.adapter';

/**
 * @Blueprint setup-app-observability
 * @BlueprintName What one API gives the shared logging
 * @BlueprintUsage Use for the one file where an API hands the shared wide event its own name and the functions that write to its Sentry.
 * @BlueprintDescription Builds the wide event and the request tracing of `@borso/shared/observability` from the service name and the three Sentry functions of the application, and exports the results the entry points import. Nothing else about the event is decided here, so a correction to it is made in the package and reaches every API.
 */
export const runInWideEvent = buildWideEventRun({
  serviceName: 'pragma-api',
  recordOnSpan: recordAttributesOnActiveSpan,
});

export const recordWideEvents = buildWideEventRecording(runInWideEvent, findActiveTraceId);

export const traceRequests = buildRequestTracing(traceIncomingRequest);
