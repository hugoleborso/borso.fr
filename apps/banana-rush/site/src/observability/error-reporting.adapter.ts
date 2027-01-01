/**
 * @DependsOnExternal sentry
 */

import type { BrowserReportingSettings } from '@borso/shared/observability/browser-reporting-settings';
import * as Sentry from '@sentry/react';
import {
  createRoutesFromChildren,
  matchRoutes,
  Routes,
  useLocation,
  useNavigationType,
} from 'react-router-dom';

type ReportingOptions = NonNullable<Parameters<typeof Sentry.init>[0]>;

const PRIVATE_DATA_COLLECTION: ReportingOptions['dataCollection'] = {
  userInfo: false,
  cookies: false,
  httpHeaders: { allow: ['User-Agent'] },
  httpBodies: [],
  urlQueryParams: false,
};

const SHARED_PROJECT_APP_TAGS = { app: 'banana-rush' } as const;

const STANDALONE_DISPLAY_QUERY = '(display-mode: standalone)';

function readDisplayMode(): 'standalone' | 'browser' {
  const isStandalone = window.matchMedia(STANDALONE_DISPLAY_QUERY).matches;
  return isStandalone ? 'standalone' : 'browser';
}

// @FollowsBlueprint adapter-external-service
export function startErrorReporting(settings: BrowserReportingSettings | undefined): void {
  if (settings === undefined) return;
  Sentry.init({
    dsn: settings.dsn,
    environment: settings.environment,
    initialScope: { tags: { ...SHARED_PROJECT_APP_TAGS, 'display.mode': readDisplayMode() } },
    dataCollection: PRIVATE_DATA_COLLECTION,
    tracesSampleRate: settings.tracesSampleRate,
    tracePropagationTargets: [...settings.tracePropagationTargets],
    integrations: [
      Sentry.reactRouterBrowserTracingIntegration({
        useLocation,
        useNavigationType,
        createRoutesFromChildren,
        matchRoutes,
      }),
    ],
  });
}

export function reportRenderFailure(
  failure: unknown,
  componentStack: string | null | undefined,
): void {
  Sentry.captureReactException(failure, { componentStack });
}

export const TracedRoutes = Sentry.wrapReactRouterRouting(Routes);
