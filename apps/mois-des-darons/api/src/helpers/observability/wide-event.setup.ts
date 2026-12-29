import { buildRequestTracing } from '@borso/shared/observability/request-tracing';
import { buildWideEventRun } from '@borso/shared/observability/wide-event';
import { buildWideEventRecording } from '@borso/shared/observability/wide-event-recording';
import {
  findActiveTraceId,
  recordAttributesOnActiveSpan,
  traceIncomingRequest,
} from './error-reporting.adapter';

// @FollowsBlueprint setup-app-observability
export const runInWideEvent = buildWideEventRun({
  serviceName: 'mois-des-darons-api',
  recordOnSpan: recordAttributesOnActiveSpan,
});

export const recordWideEvents = buildWideEventRecording(runInWideEvent, findActiveTraceId);

export const traceRequests = buildRequestTracing(traceIncomingRequest);
