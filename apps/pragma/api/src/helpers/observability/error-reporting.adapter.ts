/**
 * @DependsOnExternal sentry
 */

import * as Sentry from '@sentry/aws-serverless';
import { redactDatabaseSpan } from '@borso/shared/observability/database-span';
import { redactErrorEvent } from '@borso/shared/observability/failed-query';
import type { ErrorReportingSettings } from '@borso/shared/observability/error-reporting';
import { isUnrecordedOutgoingRequest } from './error-reporting.core';

const FLUSH_TIMEOUT_MILLISECONDS = 2_000;

const REQUEST_SPAN_OPERATION = 'http.server';

const OUTGOING_TRACE_PROPAGATION_TARGETS: string[] = [];

type ReportingOptions = NonNullable<Parameters<typeof Sentry.init>[0]>;

const PRIVATE_DATA_COLLECTION: ReportingOptions['dataCollection'] = {
  userInfo: false,
  cookies: false,
  httpHeaders: false,
  httpBodies: [],
  urlQueryParams: false,
  databaseQueryData: false,
  stackFrameVariables: false,
};

const UNREPORTED_SPANS: ReportingOptions['ignoreSpans'] = [{ op: 'middleware' }];

const SHARED_PROJECT_APP_TAGS = { app: 'pragma' } as const;

export interface IncomingRequest {
  readonly method: string;
  readonly sentryTrace: string | undefined;
  readonly baggage: string | undefined;
}

export interface AnsweredRequest {
  readonly route: string;
  readonly status: number;
}

// @FollowsBlueprint adapter-external-service
export function startErrorReporting(settings: ErrorReportingSettings | undefined): void {
  if (settings === undefined) return;
  Sentry.init({
    dsn: settings.dsn,
    environment: settings.environment,
    ...(settings.release === undefined ? {} : { release: settings.release }),
    initialScope: { tags: SHARED_PROJECT_APP_TAGS },
    tracesSampleRate: settings.tracesSampleRate,
    tracePropagationTargets: OUTGOING_TRACE_PROPAGATION_TARGETS,
    dataCollection: PRIVATE_DATA_COLLECTION,
    enableRuntimeChannelInjection: false,
    ignoreSpans: UNREPORTED_SPANS,
    integrations: [
      Sentry.nativeNodeFetchIntegration({ ignoreOutgoingRequests: isUnrecordedOutgoingRequest }),
      Sentry.postgresJsIntegration(),
    ],
    beforeSend: redactErrorEvent,
    beforeSendSpan: redactDatabaseSpan,
  });
}

export function reportUnhandledError(error: unknown): void {
  Sentry.captureException(error);
}

export async function flushErrorReports(): Promise<void> {
  await Sentry.flush(FLUSH_TIMEOUT_MILLISECONDS);
}

const READ_BATCH_SIZE_ATTRIBUTE = 'read_batch.size';

export function recordReadBatchSize(size: number): void {
  Sentry.getActiveSpan()?.setAttribute(READ_BATCH_SIZE_ATTRIBUTE, size);
}

export type SpanAttributeValue = string | number | boolean | readonly string[];

export function recordAttributesOnActiveSpan(
  attributes: Readonly<Record<string, SpanAttributeValue>>,
): void {
  const span = Sentry.getActiveSpan();
  if (span === undefined) return;
  for (const [key, value] of Object.entries(attributes)) {
    span.setAttribute(key, typeof value === 'object' ? [...value] : value);
  }
}

export function findActiveTraceId(): string | null {
  return Sentry.getActiveSpan()?.spanContext().traceId ?? null;
}

export interface TaggedFailure {
  readonly name: string;
  readonly tags: Readonly<Record<string, string>>;
}

export function reportTaggedFailure(failure: TaggedFailure): void {
  Sentry.captureMessage(failure.name, { level: 'error', tags: { ...failure.tags } });
}

async function answerInRequestSpan(
  request: IncomingRequest,
  answer: () => Promise<AnsweredRequest>,
): Promise<void> {
  await Sentry.startSpan(
    {
      name: request.method,
      op: REQUEST_SPAN_OPERATION,
      // eslint-disable-next-line typescript/no-deprecated -- the request span is a root span under continueTrace and error-reporting.adapter.test.ts asserts this option; replacing it with the root-span pattern Sentry's deprecation notice points to is a tracing change, to be reviewed as one.
      forceTransaction: true,
      attributes: { 'http.request.method': request.method },
    },
    async (span) => {
      const answered = await answer();
      Sentry.updateSpanName(span, `${request.method} ${answered.route}`);
      span.setAttribute('http.route', answered.route);
      Sentry.setHttpStatus(span, answered.status);
    },
  );
}

export async function traceIncomingRequest(
  request: IncomingRequest,
  answer: () => Promise<AnsweredRequest>,
): Promise<void> {
  const isReporting = Sentry.isInitialized();
  if (!isReporting) {
    await answer();
    return;
  }
  await Sentry.withIsolationScope(() =>
    Sentry.continueTrace({ sentryTrace: request.sentryTrace, baggage: request.baggage }, () =>
      answerInRequestSpan(request, answer),
    ),
  );
}
