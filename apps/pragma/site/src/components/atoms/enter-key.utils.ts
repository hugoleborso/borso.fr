import type { KeyboardEvent } from 'react';

const ENTER_KEY = 'Enter';

// @FollowsBlueprint utils-pure-module
export function keepEnterFromSubmitting(
  event: Pick<KeyboardEvent, 'key' | 'preventDefault'>,
): void {
  if (event.key === ENTER_KEY) event.preventDefault();
}
