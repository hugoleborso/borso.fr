import { startErrorReporting } from '@borso/shared/observability/browser-reporting';

// @FollowsBlueprint start-site-error-reporting
startErrorReporting({
  app: 'last-loop-lepin',
  dsn: import.meta.env.VITE_SENTRY_DSN,
  stage: import.meta.env.VITE_STAGE,
  apiBase: import.meta.env.VITE_API_BASE,
});
