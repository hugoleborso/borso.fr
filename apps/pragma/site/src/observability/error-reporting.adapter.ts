/**
 * @DependsOnExternal sentry
 */

import * as Sentry from '@sentry/react';
import {
  createRoutesFromChildren,
  matchRoutes,
  Routes,
  useLocation,
  useNavigationType,
} from 'react-router-dom';
import { ApiError } from '../lib/api.client';
import type { BandAlert } from '../lib/band/band-alert.core';
import type { StorageFailure } from '../lib/band/change-storage.adapter';
import type { ReadBatchFailure } from '../lib/read-batch.adapter';
import { NetworkDropError } from '../lib/read-batch.core';
import type {
  ScreenPlacementBreach,
  ScreenPlacementMeasurement,
} from '../lib/screen-placement.core';
import type { TakeStepFailure } from '../lib/take-queue.core';
import type { BrowserReportingSettings } from '@borso/shared/observability/browser-reporting-settings';

type ReportingOptions = NonNullable<Parameters<typeof Sentry.init>[0]>;

type OfflineTransport = ReturnType<typeof Sentry.makeBrowserOfflineTransport>;
type TransportOptions = Parameters<OfflineTransport>[0];
type ShouldStore = NonNullable<TransportOptions['shouldStore']>;

const PRIVATE_DATA_COLLECTION: ReportingOptions['dataCollection'] = {
  userInfo: false,
  cookies: false,
  httpHeaders: { allow: ['User-Agent'] },
  httpBodies: [],
  urlQueryParams: false,
};

const SHARED_PROJECT_APP_TAGS = { app: 'pragma' } as const;

const STANDALONE_DISPLAY_QUERY = '(display-mode: standalone)';

const REPORT_ITEM = 'event';

function isReport([, items]: Parameters<ShouldStore>[0]): boolean {
  return items.some(([{ type }]) => type === REPORT_ITEM);
}

function sendOnceOnline(options: TransportOptions): ReturnType<OfflineTransport> {
  const openTransport = Sentry.makeBrowserOfflineTransport(Sentry.makeFetchTransport);
  return openTransport({ ...options, flushAtStartup: true, shouldStore: isReport });
}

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
    transport: sendOnceOnline,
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
  error: unknown,
  componentStack: string | null | undefined,
): void {
  Sentry.captureReactException(error, { componentStack });
}

const TAKE_UPLOAD_FAILED = 'TakeUploadFailed';
const TAKE_QUEUE_WRITE_FAILED = 'TakeQueueWriteFailed';
const TAKES_BREADCRUMB_CATEGORY = 'takes';
const NO_STATUS = 'none';

export function reportTakeUploadFailed(failure: TakeStepFailure): void {
  Sentry.captureMessage(TAKE_UPLOAD_FAILED, {
    level: 'error',
    tags: { 'take.stage': failure.stage, 'take.status': String(failure.status ?? NO_STATUS) },
  });
}

export function reportTakeQueueWriteFailed(error: unknown): void {
  Sentry.captureException(error, {
    tags: { 'take.stage': 'queue' },
    extra: { name: TAKE_QUEUE_WRITE_FAILED },
  });
}

const ENTRY_NOTE_SAVE_ERROR = 'EntryNoteSaveError';

export function reportEntryNoteSaveFailed(setlistId: string): void {
  Sentry.captureMessage(ENTRY_NOTE_SAVE_ERROR, {
    level: 'error',
    tags: { 'setlist.id': setlistId },
  });
}

const SETLIST_BATCH_ADD_ERROR = 'SetlistBatchAddError';

export function reportSetlistBatchAddFailed(setlistId: string): void {
  Sentry.captureMessage(SETLIST_BATCH_ADD_ERROR, {
    level: 'error',
    tags: { 'setlist.id': setlistId },
  });
}

const STREAKS_READ_FAILED = 'StreaksReadFailed';

const UNAUTHORIZED_STATUS = 401;

export function reportStreaksReadFailed(error: Error): void {
  if (error instanceof NetworkDropError) return;
  if (!(error instanceof ApiError)) {
    Sentry.captureException(error, { extra: { name: STREAKS_READ_FAILED } });
    return;
  }
  if (error.status === UNAUTHORIZED_STATUS) return;
  Sentry.captureException(error, { extra: { name: STREAKS_READ_FAILED, body: error.body } });
}

const READ_BATCH_FAILED = 'read-batch-failed';

export function reportReadBatchFailed(failure: ReadBatchFailure): void {
  Sentry.captureMessage(READ_BATCH_FAILED, {
    level: 'error',
    tags: {
      'read_batch.status': String(failure.status ?? NO_STATUS),
      'read_batch.size': String(failure.size),
    },
  });
}

const CHANGE_STORAGE_FAILED = {
  'not-kept': 'KeptChangeNotWritten',
  'not-read': 'KeptChangesNotRead',
} as const satisfies Record<StorageFailure['kind'], string>;

function readErrorName(error: unknown): string {
  return error instanceof Error || error instanceof DOMException ? error.name : NO_STATUS;
}

export function reportChangeStorageFailed({ kind, error }: StorageFailure): void {
  Sentry.captureMessage(CHANGE_STORAGE_FAILED[kind], {
    level: 'error',
    tags: { 'change.error': readErrorName(error) },
  });
}

const BAND_ALERT = {
  'set-aside': 'KeptChangeSetAside',
  'refused-after-restart': 'KeptChangeRefusedAfterRestart',
  overdue: 'KeptChangeStillWaiting',
  'opened-empty': 'BandListsOpenedEmpty',
} as const satisfies Record<BandAlert['kind'], string>;

export function reportBandAlert(alert: BandAlert): void {
  const isAboutLists = alert.kind === 'opened-empty';
  Sentry.captureMessage(BAND_ALERT[alert.kind], {
    level: 'error',
    tags: isAboutLists
      ? { 'band.lists': alert.collections.join(' ') || NO_STATUS }
      : {
          'change.request': alert.request,
          'change.status': String('status' in alert ? alert.status : NO_STATUS),
        },
  });
}

const SCREEN_PLACEMENT_BREACH = 'ScreenPlacementBreach';

export function reportScreenPlacementBreach(
  breach: ScreenPlacementBreach,
  measurement: ScreenPlacementMeasurement,
): void {
  Sentry.captureMessage(SCREEN_PLACEMENT_BREACH, {
    level: 'error',
    tags: { 'screen.breach': breach },
    extra: {
      element: measurement.element,
      visible: measurement.visible,
      layoutHeight: measurement.layoutHeight,
      zoom: measurement.zoom,
    },
  });
}

export type TakeBreadcrumb = 'RecordingInterrupted' | 'take_upload_retried';

export function recordTakeBreadcrumb(message: TakeBreadcrumb): void {
  Sentry.addBreadcrumb({ category: TAKES_BREADCRUMB_CATEGORY, message, level: 'info' });
}

export const TracedRoutes = Sentry.wrapReactRouterRouting(Routes);
