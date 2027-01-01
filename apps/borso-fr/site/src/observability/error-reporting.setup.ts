import { startErrorReporting } from '@borso/shared/observability/browser-reporting-loaded-later';

// @FollowsBlueprint start-site-error-reporting
startErrorReporting({
  app: 'borso-fr',
  dsn: import.meta.env.VITE_SENTRY_DSN,
  stage: import.meta.env.VITE_STAGE,
});
