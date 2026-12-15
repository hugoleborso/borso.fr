export interface RunnerProfileFields {
  readonly birthDate: string | null;
  readonly emergencyContactName: string | null;
  readonly emergencyContactPhone: string | null;
  readonly licenceOrPpsNumber: string | null;
}

export type RunnerProfileGap = 'profile-incomplete' | 'licence-required';

export function hasEmergencyContact(profile: RunnerProfileFields | null): boolean {
  if (profile === null) return false;
  return profile.emergencyContactName !== null && profile.emergencyContactPhone !== null;
}

// @FollowsBlueprint domain-shared-selection
export function selectRunnerProfileGap(
  profile: RunnerProfileFields | null,
  requiresLicenceOrPps: boolean,
): RunnerProfileGap | null {
  if (profile === null) return 'profile-incomplete';
  if (profile.birthDate === null || !hasEmergencyContact(profile)) return 'profile-incomplete';
  if (requiresLicenceOrPps && profile.licenceOrPpsNumber === null) return 'licence-required';
  return null;
}

export function isRunnerProfileComplete(
  profile: RunnerProfileFields | null,
  requiresLicenceOrPps: boolean,
): boolean {
  return selectRunnerProfileGap(profile, requiresLicenceOrPps) === null;
}
