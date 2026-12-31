import { onReadBatchFailed } from '../lib/api.client';
import { reportBandFailures } from '../lib/band/band.setup';
import {
  reportBandAlert,
  reportChangeStorageFailed,
  reportReadBatchFailed,
  reportStreaksReadFailed,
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
reportBandFailures({
  storageFailed: reportChangeStorageFailed,
  alerted: reportBandAlert,
  streaksUnread: reportStreaksReadFailed,
});
