import { isRunnerProfileComplete } from '@domain/runner-profile.core';
import {
  isPlaceLive,
  type RegistrationErrorKey,
  selectRegistrationErrorKey,
} from '../components/organisms/registration-status.core';
import {
  type ClaimFooter,
  isShotgunFormShown,
  selectClaimFooter,
} from '../components/organisms/shotgun-card.core';
import { hasRead, type QueryRead } from '@borso/shared/query-cache/query-read';
import type {
  PublicRegistrationSettingsDto,
  RegistrationDto,
  RunnerProfileDto,
} from '../lib/race.types';
import { isClaimable, type UnclaimedRequestDto } from '../lib/unclaimed-request.utils';
import { selectSignInOffer, type SignInOffer } from './team-join.core';

export type ShotgunAction = 'claim' | 'seat' | 'profile' | 'alert';

export interface ShotgunPageFacts {
  readonly nowMs: number;
  readonly edition: QueryRead<{ readonly edition: unknown }>;
  readonly account: QueryRead<{ readonly account: unknown }>;
  readonly registration: QueryRead<{ readonly registration: RegistrationDto | null }>;
  readonly profile: QueryRead<{ readonly profile: RunnerProfileDto | null }>;
  readonly settings: QueryRead<{
    readonly registration: Pick<PublicRegistrationSettingsDto, 'requiresLicenceOrPps'>;
  }>;
  readonly unclaimedRequests: readonly UnclaimedRequestDto[];
  readonly hasAskedToSignIn: boolean;
  readonly hasOpenedProfile: boolean;
  readonly latestAction: ShotgunAction;
  readonly claimError: unknown;
}

export interface ShotgunPageView {
  readonly signInOffer: SignInOffer;
  readonly isMissingEditionNoted: boolean;
  readonly isTitleShown: boolean;
  readonly isFormShown: boolean;
  readonly claimableRequests: readonly UnclaimedRequestDto[];
  readonly claimFooter: ClaimFooter;
  readonly claimErrorKey: RegistrationErrorKey | null;
  readonly isProfileOpening: boolean;
  readonly isProfileShown: boolean;
}

function isProfileToComplete(facts: ShotgunPageFacts): boolean {
  const registration = facts.registration.data?.registration ?? null;
  if (registration === null || facts.profile.data === undefined) return false;
  const requiresLicenceOrPps = facts.settings.data?.registration.requiresLicenceOrPps ?? false;
  return (
    isPlaceLive(registration.status) &&
    !isRunnerProfileComplete(facts.profile.data.profile, requiresLicenceOrPps)
  );
}

function selectClaimErrorKey(facts: ShotgunPageFacts): RegistrationErrorKey | null {
  if (facts.latestAction !== 'claim' || facts.claimError === null) return null;
  return selectRegistrationErrorKey(facts.claimError);
}

// @FollowsBlueprint core-view-projection
export function describeShotgunPage(facts: ShotgunPageFacts): ShotgunPageView {
  const claimableRequests = facts.unclaimedRequests.filter((stored) =>
    isClaimable(stored, facts.nowMs),
  );
  const hasClaimable = claimableRequests.length > 0;
  const isFormShown = isShotgunFormShown({
    isSignedOut: facts.account.data?.account === null,
    hasReadSignedInState: hasRead(facts.registration) && hasRead(facts.profile),
    registrationStatus: facts.registration.data?.registration?.status ?? null,
    hasLiveUnclaimedRequest: hasClaimable,
  });
  const signInOffer = selectSignInOffer(facts);
  const isCompletionNeeded = isProfileToComplete(facts);
  return {
    signInOffer: signInOffer === 'button' && hasClaimable ? 'none' : signInOffer,
    isMissingEditionNoted: facts.edition.data?.edition === null,
    isTitleShown: !(hasRead(facts.settings) && isFormShown),
    isFormShown,
    claimableRequests,
    claimFooter: selectClaimFooter(hasClaimable, (facts.account.data?.account ?? null) !== null),
    claimErrorKey: selectClaimErrorKey(facts),
    isProfileOpening: isCompletionNeeded && !facts.hasOpenedProfile,
    isProfileShown: isCompletionNeeded || facts.hasOpenedProfile,
  };
}
