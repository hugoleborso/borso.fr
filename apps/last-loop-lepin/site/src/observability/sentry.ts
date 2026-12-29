import * as Sentry from '@sentry/react';

/**
 * @Blueprint observability-adapter
 * @BlueprintName Observability Adapter
 * @BlueprintUsage Use for the one module a front end calls to report an event, so no component imports the vendor SDK.
 * @BlueprintDescription Wraps `Sentry.addBreadcrumb` behind a function whose `event` parameter is a closed union of the event names this application emits, so a typo is a type error rather than a name that never appears in a dashboard. The category, type, and level are fixed here, which is what makes the recorded events comparable.
 */
export function recordAnalyticsEvent(
  event: 'loop_punched' | 'dnf_validated' | 'correction_applied' | 'gpx_uploaded' | 'race_finished',
  payload: Record<string, unknown> = {},
): void {
  Sentry.addBreadcrumb({
    category: 'analytics',
    type: 'info',
    level: 'info',
    message: event,
    data: payload,
  });
}

// @FollowsBlueprint observability-adapter
export function recordDiagnosticEvent(
  subject: 'runner_photo' | 'course_map',
  event: 'runner_photo_load_failed' | 'runner_positions_projected',
  payload: Record<string, unknown> = {},
): void {
  Sentry.addBreadcrumb({
    category: subject,
    type: 'debug',
    level: 'info',
    message: event,
    data: payload,
  });
}
