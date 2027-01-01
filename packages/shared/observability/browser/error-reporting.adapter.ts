/** @DependsOnExternal sentry */

import * as Sentry from '@sentry/react';
import {
  type BrowserReportingInputs,
  selectBrowserReportingSettings,
} from './error-reporting.core';

type ReportingOptions = NonNullable<Parameters<typeof Sentry.init>[0]>;

const PRIVATE_DATA_COLLECTION: ReportingOptions['dataCollection'] = {
  userInfo: false,
  cookies: false,
  httpHeaders: { allow: ['User-Agent'] },
  httpBodies: [],
  urlQueryParams: false,
};

export interface ReportingSite extends Omit<BrowserReportingInputs, 'pageOrigin'> {
  readonly app: string;
}

// @FollowsBlueprint observability-adapter
export function startErrorReporting({ app, ...inputs }: ReportingSite): void {
  const settings = selectBrowserReportingSettings({
    ...inputs,
    pageOrigin: window.location.origin,
  });
  if (settings === undefined) return;
  Sentry.init({
    dsn: settings.dsn,
    environment: settings.environment,
    initialScope: { tags: { app }, attributes: { app } },
    dataCollection: PRIVATE_DATA_COLLECTION,
    tracesSampleRate: settings.tracesSampleRate,
    tracePropagationTargets: [...settings.tracePropagationTargets],
    integrations: [Sentry.browserTracingIntegration()],
  });
}

export function reportRenderFailure(
  error: unknown,
  componentStack: string | null | undefined,
): void {
  Sentry.captureReactException(error, { componentStack });
}
