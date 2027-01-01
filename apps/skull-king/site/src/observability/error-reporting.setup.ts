import { selectBrowserReportingSettings } from '@borso/shared/observability/browser-reporting-settings';
import { startErrorReporting } from './error-reporting.adapter';

startErrorReporting(
  selectBrowserReportingSettings({
    dsn: import.meta.env.VITE_SENTRY_DSN,
    stage: import.meta.env.VITE_STAGE,
    apiBase: import.meta.env.VITE_API_BASE,
    pageOrigin: window.location.origin,
  }),
);
