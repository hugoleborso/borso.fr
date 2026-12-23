import { afterEach, describe, expect, it, vi } from 'vitest';
import { reportRenderFailure, startErrorReporting } from './error-reporting.adapter';

const BROWSER_TRACING = { name: 'BrowserTracing' };

const sentry = vi.hoisted(() => ({
  init: vi.fn(),
  captureReactException: vi.fn(),
  browserTracingIntegration: vi.fn(() => BROWSER_TRACING),
}));

vi.mock('@sentry/react', () => sentry);

const DSN = 'https://public-key@o1.ingest.de.sentry.io/2';
const API_ONLY = /^https:\/\/mois-des-darons\.borso\.fr\/api\//;

// @FollowsBlueprint test-pure-unit
describe('startErrorReporting', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('starts nothing when no project is configured', () => {
    startErrorReporting(undefined);
    expect(sentry.init).not.toHaveBeenCalled();
  });

  it('names the app, sends trace headers to the API only, and collects no personal data', () => {
    startErrorReporting({
      dsn: DSN,
      environment: 'prod',
      tracesSampleRate: 1,
      tracePropagationTargets: [API_ONLY],
    });
    expect(sentry.init).toHaveBeenCalledWith({
      dsn: DSN,
      environment: 'prod',
      initialScope: { tags: { app: 'mois-des-darons' } },
      dataCollection: {
        userInfo: false,
        cookies: false,
        httpHeaders: { allow: ['User-Agent'] },
        httpBodies: [],
        urlQueryParams: false,
      },
      tracesSampleRate: 1,
      tracePropagationTargets: [API_ONLY],
      integrations: [BROWSER_TRACING],
    });
  });
});

describe('reportRenderFailure', () => {
  it('hands the failure and the component stack to the SDK', () => {
    const failure = new Error('render broke');
    reportRenderFailure(failure, '\n    at TasksPage');
    expect(sentry.captureReactException).toHaveBeenCalledWith(failure, {
      componentStack: '\n    at TasksPage',
    });
  });
});
