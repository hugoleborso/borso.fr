import { MAXIMUM_TEAM_NAME_LENGTH } from '@domain/registration-limits.core';
import { z } from 'zod';
import {
  runnerProfileFormSchema,
  type RunnerProfileFormValues,
  type ShotgunFormValues,
} from './shotgun-card.core';

export type FormGapKey =
  | 'form-gap.team-name'
  | 'form-gap.birth-date'
  | 'form-gap.emergency-name'
  | 'form-gap.emergency-phone'
  | 'form-gap.phone'
  | 'form-gap.licence-or-pps';

export interface FormGaps {
  readonly missing: readonly FormGapKey[];
  readonly invalid: readonly FormGapKey[];
}

interface FieldCheck {
  readonly gap: FormGapKey;
  readonly isEmpty: boolean;
  readonly isValid: boolean;
  readonly isRequired: boolean;
}

function checkText(
  gap: FormGapKey,
  value: string,
  schema: z.ZodType,
  isRequired: boolean,
): FieldCheck {
  return {
    gap,
    isEmpty: value.trim() === '',
    isValid: schema.safeParse(value).success,
    isRequired,
  };
}

const teamNameSchema = z.string().trim().min(1).max(MAXIMUM_TEAM_NAME_LENGTH);
const profileShape = runnerProfileFormSchema.shape;

function listProfileChecks(
  values: RunnerProfileFormValues,
  requiresLicenceOrPps: boolean,
): readonly FieldCheck[] {
  return [
    checkText('form-gap.birth-date', values.birthDate, profileShape.birthDate, true),
    checkText(
      'form-gap.emergency-name',
      values.emergencyContactName,
      profileShape.emergencyContactName,
      true,
    ),
    checkText(
      'form-gap.emergency-phone',
      values.emergencyContactPhone,
      profileShape.emergencyContactPhone,
      true,
    ),
    checkText('form-gap.phone', values.phone, profileShape.phone, false),
    checkText(
      'form-gap.licence-or-pps',
      values.licenceOrPpsNumber,
      profileShape.licenceOrPpsNumber,
      requiresLicenceOrPps,
    ),
  ];
}

function collectGaps(checks: readonly FieldCheck[]): FormGaps {
  return {
    missing: checks.filter((check) => check.isEmpty && check.isRequired).map((check) => check.gap),
    invalid: checks.filter((check) => !check.isEmpty && !check.isValid).map((check) => check.gap),
  };
}

export function hasNoGap(gaps: FormGaps): boolean {
  return gaps.missing.length === 0 && gaps.invalid.length === 0;
}

export function countGaps(gaps: FormGaps): number {
  return gaps.missing.length + gaps.invalid.length;
}

export type RegistrationFormTab = 'main' | 'details';

// @FollowsBlueprint core-view-intent
export function selectOpeningTab(gaps: FormGaps): RegistrationFormTab {
  return hasNoGap(gaps) ? 'main' : 'details';
}

// @FollowsBlueprint core-view-intent
export function deriveProfileFormGaps(
  values: RunnerProfileFormValues,
  requiresLicenceOrPps: boolean,
): FormGaps {
  return collectGaps(listProfileChecks(values, requiresLicenceOrPps));
}

// @FollowsBlueprint core-view-intent
export function deriveShotgunFormGaps(
  values: ShotgunFormValues,
  requiresLicenceOrPps: boolean,
  isSignedIn: boolean,
): FormGaps {
  const clickChecks =
    values.kind === 'relay'
      ? [checkText('form-gap.team-name', values.teamName, teamNameSchema, true)]
      : [];
  if (!isSignedIn) return collectGaps(clickChecks);
  return collectGaps([...clickChecks, ...listProfileChecks(values, requiresLicenceOrPps)]);
}

export type SubmitIconName = 'arrow-right' | 'lock';

// @FollowsBlueprint core-view-intent
export function selectSubmitIconName(
  canSubmit: boolean,
  isChosenKindFull: boolean,
): SubmitIconName {
  return canSubmit || isChosenKindFull ? 'arrow-right' : 'lock';
}

export interface ProfileFormFacts {
  readonly values: RunnerProfileFormValues;
  readonly requiresLicenceOrPps: boolean;
  readonly isWaiverMissing: boolean;
  readonly isSubmitting: boolean;
}

export interface ProfileFormView {
  readonly gaps: FormGaps;
  readonly canSubmit: boolean;
}

// @FollowsBlueprint core-view-projection
export function describeProfileForm(facts: ProfileFormFacts): ProfileFormView {
  const gaps = deriveProfileFormGaps(facts.values, facts.requiresLicenceOrPps);
  return { gaps, canSubmit: hasNoGap(gaps) && !facts.isWaiverMissing && !facts.isSubmitting };
}
