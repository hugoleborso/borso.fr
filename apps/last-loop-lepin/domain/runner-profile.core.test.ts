import { describe, expect, it } from 'vitest';
import {
  hasEmergencyContact,
  isRunnerProfileComplete,
  type RunnerProfileFields,
  selectRunnerProfileGap,
} from './runner-profile.core';

const COMPLETE: RunnerProfileFields = {
  birthDate: '1990-04-12',
  emergencyContactName: 'Dominique Roux',
  emergencyContactPhone: '+33 6 12 34 56 78',
  licenceOrPpsNumber: null,
};

// @FollowsBlueprint test-pure-unit
describe('selectRunnerProfileGap', () => {
  it('asks for the runner details while the birth date or the emergency contact is missing', () => {
    expect(selectRunnerProfileGap(null, false)).toBe('profile-incomplete');
    expect(selectRunnerProfileGap({ ...COMPLETE, birthDate: null }, false)).toBe(
      'profile-incomplete',
    );
    expect(selectRunnerProfileGap({ ...COMPLETE, emergencyContactName: null }, false)).toBe(
      'profile-incomplete',
    );
    expect(selectRunnerProfileGap({ ...COMPLETE, emergencyContactPhone: null }, true)).toBe(
      'profile-incomplete',
    );
  });

  it('asks for the licence only when the edition does', () => {
    expect(selectRunnerProfileGap(COMPLETE, false)).toBeNull();
    expect(selectRunnerProfileGap(COMPLETE, true)).toBe('licence-required');
    expect(selectRunnerProfileGap({ ...COMPLETE, licenceOrPpsNumber: 'PPS-1' }, true)).toBeNull();
  });
});

describe('isRunnerProfileComplete', () => {
  it('reads complete only when nothing is missing', () => {
    expect(isRunnerProfileComplete(COMPLETE, false)).toBe(true);
    expect(isRunnerProfileComplete(COMPLETE, true)).toBe(false);
    expect(isRunnerProfileComplete(null, false)).toBe(false);
  });
});

describe('hasEmergencyContact', () => {
  it('needs both the name and the phone', () => {
    expect(hasEmergencyContact(COMPLETE)).toBe(true);
    expect(hasEmergencyContact(null)).toBe(false);
    expect(hasEmergencyContact({ ...COMPLETE, emergencyContactName: null })).toBe(false);
    expect(hasEmergencyContact({ ...COMPLETE, emergencyContactPhone: null })).toBe(false);
  });
});
