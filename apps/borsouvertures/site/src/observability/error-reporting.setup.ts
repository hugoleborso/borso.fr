import { startErrorReporting } from '@borso/shared/observability/browser-reporting-loaded-later';

// @FollowsBlueprint start-site-error-reporting
startErrorReporting({
  app: 'borsouvertures',
  dsn: import.meta.env.VITE_SENTRY_DSN,
  stage: import.meta.env.VITE_STAGE,
});
