// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  recordTakeBreadcrumb,
  reportKeptChangeAtRisk,
  reportReadBatchFailed,
  reportRenderFailure,
  reportEntryNoteSaveFailed,
  reportSetlistBatchAddFailed,
  reportStreaksReadFailed,
  reportTakeQueueWriteFailed,
  reportScreenPlacementBreach,
  reportTakeUploadFailed,
  startErrorReporting,
} from './error-reporting.adapter';
import { ApiError } from '../lib/api.client';
import { describeAlert } from '../lib/outbox.core';
import { NetworkDropError } from '../lib/read-batch.core';

const ROUTER_TRACING = { name: 'reactRouterBrowserTracing' };

const sentry = vi.hoisted(() => ({
  init: vi.fn(),
  captureReactException: vi.fn(),
  captureMessage: vi.fn(),
  captureException: vi.fn(),
  addBreadcrumb: vi.fn(),
  reactRouterBrowserTracingIntegration: vi.fn(() => ROUTER_TRACING),
  wrapReactRouterRouting: vi.fn((routes: unknown) => routes),
}));

vi.mock('@sentry/react', () => sentry);

const DSN = 'https://public-key@o1.ingest.de.sentry.io/2';
const API_ONLY = /^https:\/\/pragma\.borso\.fr\/api\//;

function displayStandalone(isStandalone: boolean): void {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: isStandalone && query === '(display-mode: standalone)',
  }));
}

describe('startErrorReporting', () => {
  beforeEach(() => {
    displayStandalone(false);
  });

  it('tags an app opened from the home screen as standalone', () => {
    displayStandalone(true);
    startErrorReporting({
      dsn: DSN,
      environment: 'prod',
      tracesSampleRate: 1,
      tracePropagationTargets: [],
    });

    expect(sentry.init).toHaveBeenCalledWith(
      expect.objectContaining({
        initialScope: { tags: { app: 'pragma', 'display.mode': 'standalone' } },
      }),
    );
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('starts nothing when no project is configured', () => {
    startErrorReporting(undefined);

    expect(sentry.init).not.toHaveBeenCalled();
  });

  it('starts route-named tracing that sends trace headers to the API only, with personal data off', () => {
    startErrorReporting({
      dsn: DSN,
      environment: 'prod',
      tracesSampleRate: 1,
      tracePropagationTargets: [API_ONLY],
    });

    expect(sentry.init).toHaveBeenCalledWith({
      dsn: DSN,
      environment: 'prod',
      initialScope: { tags: { app: 'pragma', 'display.mode': 'browser' } },
      dataCollection: {
        userInfo: false,
        cookies: false,
        httpHeaders: { allow: ['User-Agent'] },
        httpBodies: [],
        urlQueryParams: false,
      },
      tracesSampleRate: 1,
      tracePropagationTargets: [API_ONLY],
      integrations: [ROUTER_TRACING],
    });
    expect(sentry.reactRouterBrowserTracingIntegration).toHaveBeenCalledWith(
      expect.objectContaining({
        useLocation: expect.any(Function),
        useNavigationType: expect.any(Function),
        createRoutesFromChildren: expect.any(Function),
        matchRoutes: expect.any(Function),
      }),
    );
  });
});

describe('reportRenderFailure', () => {
  it('hands the failure and the component stack to the SDK', () => {
    const failure = new Error('render broke');

    reportRenderFailure(failure, '\n    at SongPage');

    expect(sentry.captureReactException).toHaveBeenCalledWith(failure, {
      componentStack: '\n    at SongPage',
    });
  });
});

describe('take failures', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('reports an exhausted upload tagged with the stage and the status', () => {
    reportTakeUploadFailed({ stage: 'put', status: 500 });
    expect(sentry.captureMessage).toHaveBeenCalledWith('TakeUploadFailed', {
      level: 'error',
      tags: { 'take.stage': 'put', 'take.status': '500' },
    });
  });

  it('names a network failure as having no status', () => {
    reportTakeUploadFailed({ stage: 'sign', status: null });
    expect(sentry.captureMessage).toHaveBeenCalledWith('TakeUploadFailed', {
      level: 'error',
      tags: { 'take.stage': 'sign', 'take.status': 'none' },
    });
  });

  it('reports a refused queue write', () => {
    const refusal = new Error('blocked');
    reportTakeQueueWriteFailed(refusal);
    expect(sentry.captureException).toHaveBeenCalledWith(refusal, {
      tags: { 'take.stage': 'queue' },
      extra: { name: 'TakeQueueWriteFailed' },
    });
  });

  it('leaves a breadcrumb rather than an error for an interrupted recording', () => {
    recordTakeBreadcrumb('RecordingInterrupted');
    expect(sentry.addBreadcrumb).toHaveBeenCalledWith({
      category: 'takes',
      message: 'RecordingInterrupted',
      level: 'info',
    });
  });
});

describe('entry note failures', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('reports a note save that failed, tagged with its setlist', () => {
    reportEntryNoteSaveFailed('setlist-1');
    expect(sentry.captureMessage).toHaveBeenCalledWith('EntryNoteSaveError', {
      level: 'error',
      tags: { 'setlist.id': 'setlist-1' },
    });
  });

  it('reports a batch add that failed, tagged with its setlist', () => {
    reportSetlistBatchAddFailed('setlist-2');
    expect(sentry.captureMessage).toHaveBeenCalledWith('SetlistBatchAddError', {
      level: 'error',
      tags: { 'setlist.id': 'setlist-2' },
    });
  });
});

describe('flame read failures', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('leaves out a read the network dropped, which no code of ours can fix', () => {
    sentry.captureException.mockClear();
    reportStreaksReadFailed(new NetworkDropError(new TypeError('Load failed')));
    expect(sentry.captureException).not.toHaveBeenCalled();
  });

  it('reports an answer it cannot read with its name', () => {
    const failure = new SyntaxError('Unexpected token');
    sentry.captureException.mockClear();
    reportStreaksReadFailed(failure);
    expect(sentry.captureException.mock.calls).toStrictEqual([
      [failure, { extra: { name: 'StreaksReadFailed' } }],
    ]);
  });

  it('carries the body the API answered so the refusal can be told apart', () => {
    const failure = new ApiError(503, 'streaks 503', { error: 'auth-not-bootstrapped' });
    reportStreaksReadFailed(failure);
    expect(sentry.captureException).toHaveBeenCalledWith(failure, {
      extra: { name: 'StreaksReadFailed', body: { error: 'auth-not-bootstrapped' } },
    });
  });

  it('leaves out an ended session, which the session gate already handles', () => {
    sentry.captureException.mockClear();
    reportStreaksReadFailed(new ApiError(401, 'streaks 401', { error: 'session-required' }));
    expect(sentry.captureException).not.toHaveBeenCalled();
  });
});

describe('reportReadBatchFailed', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('reports a refused batch with its status and its size', () => {
    reportReadBatchFailed({ status: 503, size: 4 });

    expect(sentry.captureMessage).toHaveBeenCalledWith('read-batch-failed', {
      level: 'error',
      tags: { 'read_batch.status': '503', 'read_batch.size': '4' },
    });
  });

  it('reports a batch whose answer cannot be read with no status', () => {
    reportReadBatchFailed({ status: null, size: 2 });

    expect(sentry.captureMessage).toHaveBeenCalledWith('read-batch-failed', {
      level: 'error',
      tags: { 'read_batch.status': 'none', 'read_batch.size': '2' },
    });
  });
});

describe('screen placement', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('reports a breach tagged with its kind and the measured spans', () => {
    const measurement = {
      element: { top: 744, bottom: 800 },
      visible: { top: 0, bottom: 500 },
      layoutHeight: 800,
    };
    reportScreenPlacementBreach('tab-bar-off-visible-bottom', measurement);
    expect(sentry.captureMessage).toHaveBeenCalledWith('ScreenPlacementBreach', {
      level: 'error',
      tags: { 'screen.breach': 'tab-bar-off-visible-bottom' },
      extra: measurement,
    });
  });
});

describe('reportKeptChangeAtRisk', () => {
  const change = {
    key: 'secret-key',
    memberId: 'secret-member',
    root: 'tasks',
    sequence: 1,
    method: 'PUT',
    path: '/api/tasks/secret-task',
    body: '{"title":"secret words"}',
    headers: {},
    madeAt: 1,
    state: 'waiting',
    canSendAgain: false,
    serverErrors: null,
    isOverdueReported: false,
  } as const;

  beforeEach(() => sentry.captureMessage.mockClear());

  it.each([
    [
      { kind: 'not-kept', change, error: new DOMException('secret', 'QuotaExceededError') },
      'KeptChangeNotWritten',
      'none',
      'QuotaExceededError',
    ],
    [{ kind: 'refused', change, status: 409 }, 'KeptChangeRefusedAfterRestart', '409', 'none'],
    [{ kind: 'overdue', change }, 'KeptChangeStillWaiting', 'none', 'none'],
  ] as const)(
    'reports %o without what was written nor who wrote it',
    (cause, name, status, error) => {
      reportKeptChangeAtRisk(describeAlert(cause));

      expect(sentry.captureMessage).toHaveBeenCalledWith(name, {
        level: 'error',
        tags: {
          'outbox.root': 'tasks',
          'outbox.method': 'PUT',
          'outbox.status': status,
          'outbox.error': error,
        },
      });
      expect(JSON.stringify(sentry.captureMessage.mock.calls)).not.toContain('secret');
    },
  );

  it('reports that the kept changes could not be read', () => {
    const error = new DOMException('secret', 'UnknownError');
    reportKeptChangeAtRisk(describeAlert({ kind: 'not-read', error }));

    expect(sentry.captureMessage).toHaveBeenCalledWith('KeptChangesNotRead', {
      level: 'error',
      tags: {
        'outbox.root': 'none',
        'outbox.method': 'none',
        'outbox.status': 'none',
        'outbox.error': 'UnknownError',
      },
    });
  });
});
