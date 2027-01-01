import { startErrorReporting } from '@borso/shared/observability/browser-reporting';

/**
 * @Blueprint start-site-error-reporting
 * @BlueprintName What one site gives the shared error reporting
 * @BlueprintUsage Use for the one file `main.tsx` imports first, where a site hands the shared error reporting its own name.
 * @BlueprintDescription Starts Sentry in the browser when it is imported, from the name of the application and the values its build carries. What is reported and what is hidden is decided in `@borso/shared/observability`, so a correction reaches every site that uses it.
 */
startErrorReporting({
  app: 'archipel',
  dsn: import.meta.env.VITE_SENTRY_DSN,
  stage: import.meta.env.VITE_STAGE,
  apiBase: import.meta.env.VITE_API_BASE,
});
