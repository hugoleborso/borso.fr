import { onReadBatchFailed } from '../lib/api.client';
import { onBandAlert, onStorageFailure } from '../lib/band/band.setup';
import {
  reportBandAlert,
  reportChangeStorageFailed,
  reportReadBatchFailed,
  startErrorReporting,
} from './error-reporting.adapter';
import { selectBrowserReportingSettings } from '@borso/shared/observability/browser-reporting-settings';

startErrorReporting(
  selectBrowserReportingSettings({
    dsn: import.meta.env.VITE_SENTRY_DSN,
    stage: import.meta.env.VITE_STAGE,
    apiBase: import.meta.env.VITE_API_BASE,
    pageOrigin: window.location.origin,
  }),
);
onReadBatchFailed(reportReadBatchFailed);
onStorageFailure(reportChangeStorageFailed);
onBandAlert(reportBandAlert);
