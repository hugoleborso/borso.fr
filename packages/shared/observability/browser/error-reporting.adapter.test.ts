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
const SITE = { app: 'an-app', dsn: DSN, stage: 'prod', apiBase: 'https://an-app.borso.fr' };
const API_ONLY = /^https:\/\/an-app\.borso\.fr\/api\//;

// @FollowsBlueprint test-pure-unit
describe('startErrorReporting', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('starts nothing when no project is configured', () => {
    startErrorReporting({ ...SITE, dsn: '' });
    expect(sentry.init).not.toHaveBeenCalled();
  });

  it('names the app, sends trace headers to the API only, and collects no personal data', () => {
    startErrorReporting(SITE);
    expect(sentry.init).toHaveBeenCalledWith({
      dsn: DSN,
      environment: 'prod',
      initialScope: { tags: { app: 'an-app' }, attributes: { app: 'an-app' } },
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

it('sends trace headers to the page origin when the site has no API address of its own', () => {
  startErrorReporting({ ...SITE, apiBase: '' });

  const [options] = sentry.init.mock.calls[0] ?? [];
  expect(options).toMatchObject({
    tracePropagationTargets: [
      new RegExp(`^${window.location.origin.replaceAll('/', '\\/')}\\/api\\/`),
    ],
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
