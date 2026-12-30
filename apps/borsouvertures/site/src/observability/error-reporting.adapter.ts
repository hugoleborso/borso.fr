/**
 * @DependsOnExternal sentry
 */

import * as Sentry from '@sentry/react';
import type { ProductEvent } from './error-reporting.core';

// @FollowsBlueprint observability-adapter
export function recordProductEvent(event: ProductEvent): void {
  const { name, ...details } = event;
  Sentry.addBreadcrumb({
    category: 'product',
    type: 'info',
    level: 'info',
    message: name,
    data: details,
  });
}

export function reportTaggedError(error: unknown, tags: Record<string, string>): void {
  Sentry.captureException(error, { tags });
}
