import type { PublicRegistrationSettingsDto, RegistrationKindDto } from '../../lib/race.types';
import {
  deriveShotgunFormGaps,
  hasNoGap,
  type ProfileFormView,
  selectSubmitIconName,
  type SubmitIconName,
} from './form-gaps.core';
import {
  areOfferedKindsFull,
  type CountdownParts,
  isKindFull,
  listOfferedKinds,
  type RunnerProfileFormValues,
  selectShotgunPhase,
  selectSubmitLabelKey,
  type ShotgunChoice,
  type ShotgunPhase,
  splitCountdown,
  type SubmitLabelKey,
} from './shotgun-card.core';

export interface ShotgunCardView {
  readonly phase: ShotgunPhase;
  readonly isFull: boolean;
  readonly countdown: CountdownParts;
}

// @FollowsBlueprint core-view-projection
export function describeShotgunCard(
  settings: PublicRegistrationSettingsDto,
  nowMs: number,
): ShotgunCardView {
  const { shotgunOpensAt } = settings;
  const phase = selectShotgunPhase(shotgunOpensAt, nowMs);
  return {
    phase,
    isFull: phase === 'open' && areOfferedKindsFull(settings),
    countdown: splitCountdown(
      shotgunOpensAt === null ? 0 : new Date(shotgunOpensAt).getTime() - nowMs,
    ),
  };
}

export interface ShotgunFormFacts {
  readonly values: RunnerProfileFormValues;
  readonly choice: ShotgunChoice;
  readonly settings: PublicRegistrationSettingsDto;
  readonly isOpen: boolean;
  readonly isSignedIn: boolean;
  readonly hasAcceptedWaiver: boolean;
  readonly isSubmitting: boolean;
}

export interface ShotgunFormView extends ProfileFormView {
  readonly kindChoices: readonly RegistrationKindDto[];
  readonly isChosenKindFullNoted: boolean;
  readonly submitLabelKey: SubmitLabelKey;
  readonly submitIconName: SubmitIconName;
}

// @FollowsBlueprint core-view-projection
export function describeShotgunForm(facts: ShotgunFormFacts): ShotgunFormView {
  const { choice, settings, isOpen, isSignedIn, isSubmitting } = facts;
  const gaps = deriveShotgunFormGaps(
    { ...facts.values, ...choice },
    settings.requiresLicenceOrPps,
    isSignedIn,
  );
  const hasWaiverItNeeds = !isSignedIn || facts.hasAcceptedWaiver;
  const canSubmit = isOpen && hasNoGap(gaps) && hasWaiverItNeeds && !isSubmitting;
  const isChosenKindFull = isOpen && isKindFull(settings, choice.kind);
  const kinds = listOfferedKinds(settings);
  return {
    gaps,
    canSubmit,
    kindChoices: kinds.length > 1 ? kinds : [],
    isChosenKindFullNoted: isChosenKindFull && !areOfferedKindsFull(settings),
    submitLabelKey: selectSubmitLabelKey(isSubmitting, isChosenKindFull),
    submitIconName: selectSubmitIconName(canSubmit, isChosenKindFull),
  };
}
