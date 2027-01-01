import { isInvalidRequest } from '../lib/consent-request.core';

type ConsentStep = 'loading' | 'question' | 'invalid' | 'unreachable';

interface ConsentProgress {
  readonly isDescribed: boolean;
  readonly readFailure: unknown;
  readonly answerFailure: unknown;
  readonly isAnswering: boolean;
  readonly hasAnswered: boolean;
}

export interface ConsentView {
  readonly step: ConsentStep;
  readonly isAnswered: boolean;
}

function selectConsentStep(progress: ConsentProgress): ConsentStep {
  const { isDescribed, readFailure, answerFailure } = progress;
  if ([readFailure, answerFailure].some(isInvalidRequest)) return 'invalid';
  if (isDescribed) return 'question';
  return readFailure === null ? 'loading' : 'unreachable';
}

// @FollowsBlueprint core-view-projection
export function describeConsent(progress: ConsentProgress): ConsentView {
  return {
    step: selectConsentStep(progress),
    isAnswered: progress.isAnswering || progress.hasAnswered,
  };
}
