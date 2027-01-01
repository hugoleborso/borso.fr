/** @Feature concert-registrations */

import {
  isSignUpSheetShown,
  selectErrorKeyAt,
  selectSignUpScreen,
  type SignUpErrorKey,
  type SignUpScreen,
  type SignUpScreenParams,
} from '../../routes/concerts/concert-sign-up.core';

export interface SignUpCardFacts extends SignUpScreenParams {
  readonly storedRegistration: object | null;
  readonly isStoredStanding: boolean | undefined;
  readonly hasSignedUpHere: boolean;
  readonly isSignUpRequested: boolean;
  readonly isFollowUpOpen: boolean;
}

export interface SignUpCardView {
  readonly isRegistered: boolean;
  readonly isSheetShown: boolean;
  readonly isFollowUpShown: boolean;
  readonly overlay: SignUpScreen['overlay'];
  readonly emailErrorKey: SignUpErrorKey | null;
  readonly formErrorKey: SignUpErrorKey | null;
}

// @FollowsBlueprint core-view-projection
export function describeSignUpCard(facts: SignUpCardFacts): SignUpCardView {
  const screen = selectSignUpScreen(facts);
  const isRemembered = facts.storedRegistration !== null && facts.isStoredStanding !== false;
  return {
    isRegistered: isRemembered || facts.hasSignedUpHere,
    isSheetShown: isSignUpSheetShown(facts.isSignUpRequested, screen),
    isFollowUpShown: facts.isFollowUpOpen && screen.isAnswerShown,
    overlay: screen.overlay,
    emailErrorKey: selectErrorKeyAt(screen.error, 'email'),
    formErrorKey: selectErrorKeyAt(screen.error, 'form'),
  };
}
