export interface PrivateEventContent {
  readonly request?: unknown;
  readonly user?: unknown;
  readonly breadcrumbs?: unknown;
  readonly extra?: unknown;
}

// @FollowsBlueprint core-decision
export function withoutPrivateContent<Event extends PrivateEventContent>(
  event: Event,
): Omit<Event, keyof PrivateEventContent> {
  const { request, user, breadcrumbs, extra, ...reportable } = event;
  return reportable;
}
