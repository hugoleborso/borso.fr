import { isInvalidRequest } from '../lib/consent-request.core';

type ConsentView = 'loading' | 'question' | 'invalid' | 'unreachable';

interface ConsentProgress {
  readonly isDescribed: boolean;
  readonly readFailure: unknown;
  readonly answerFailure: unknown;
}

// @FollowsBlueprint core-view-intent
export function selectConsentView(progress: ConsentProgress): ConsentView {
  const { isDescribed, readFailure, answerFailure } = progress;
  if ([readFailure, answerFailure].some(isInvalidRequest)) return 'invalid';
  if (isDescribed) return 'question';
  return readFailure === null ? 'loading' : 'unreachable';
}
