import { selectBrowserReportingSettings } from '@borso/shared/observability/browser-reporting-settings';
import { startErrorReporting } from './error-reporting.adapter';

startErrorReporting(
  selectBrowserReportingSettings({
    dsn: import.meta.env.VITE_SENTRY_DSN,
    stage: 'prod',
    apiBase: undefined,
    pageOrigin: window.location.origin,
  }),
);
