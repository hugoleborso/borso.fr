import { describe, expect, it } from 'vitest';
import {
  describeProfileForm,
  deriveProfileFormGaps,
  deriveShotgunFormGaps,
  hasNoGap,
  selectSubmitIconName,
  countGaps,
  selectOpeningTab,
} from './form-gaps.core';
import {
  buildProfileFormDefaults,
  OPENING_SHOTGUN_CHOICE,
  type ShotgunFormValues,
} from './shotgun-card.core';

const EMPTY: ShotgunFormValues = {
  ...buildProfileFormDefaults(null),
  ...OPENING_SHOTGUN_CHOICE,
};

const FILLED: ShotgunFormValues = {
  kind: 'solo',
  teamName: '',
  birthDate: '1990-04-12',
  emergencyContactName: 'Dominique Roux',
  emergencyContactPhone: '+33 6 12 34 56 78',
  phone: '',
  licenceOrPpsNumber: '',
};

// @FollowsBlueprint test-pure-unit
describe('deriveProfileFormGaps', () => {
  it('finds no gap in a filled profile', () => {
    expect(deriveProfileFormGaps(FILLED, false)).toEqual({ missing: [], invalid: [] });
  });

  it('names each empty required field as missing, in the order of the form', () => {
    const empty = buildProfileFormDefaults(null);
    expect(deriveProfileFormGaps(empty, true)).toEqual({
      missing: [
        'form-gap.birth-date',
        'form-gap.emergency-name',
        'form-gap.emergency-phone',
        'form-gap.licence-or-pps',
      ],
      invalid: [],
    });
  });

  it('counts a blank-only field as empty', () => {
    expect(
      deriveProfileFormGaps({ ...FILLED, emergencyContactName: '   ' }, false).missing,
    ).toEqual(['form-gap.emergency-name']);
  });

  it('asks for a licence or PPS number only when the edition requires one', () => {
    expect(deriveProfileFormGaps(FILLED, false).missing).toEqual([]);
    expect(deriveProfileFormGaps(FILLED, true).missing).toEqual(['form-gap.licence-or-pps']);
    expect(deriveProfileFormGaps({ ...FILLED, licenceOrPpsNumber: 'PPS-1' }, true).missing).toEqual(
      [],
    );
  });

  it('names a filled field that fails its format as invalid, never as missing', () => {
    const gaps = deriveProfileFormGaps(
      {
        ...FILLED,
        emergencyContactPhone: 'call me',
        phone: 'not a phone',
        birthDate: '1990-13-45',
      },
      false,
    );
    expect(gaps).toEqual({
      missing: [],
      invalid: ['form-gap.birth-date', 'form-gap.emergency-phone', 'form-gap.phone'],
    });
  });

  it('flags a licence number past its length limit as invalid', () => {
    expect(
      deriveProfileFormGaps({ ...FILLED, licenceOrPpsNumber: 'x'.repeat(500) }, false).invalid,
    ).toEqual(['form-gap.licence-or-pps']);
  });
});

describe('deriveShotgunFormGaps', () => {
  it('asks a signed-out visitor only for a relay team name', () => {
    expect(deriveShotgunFormGaps(EMPTY, true, false)).toEqual({ missing: [], invalid: [] });
    expect(deriveShotgunFormGaps({ ...EMPTY, kind: 'relay' }, false, false).missing).toEqual([
      'form-gap.team-name',
    ]);
  });

  it('flags a team name past its length limit as invalid', () => {
    expect(
      deriveShotgunFormGaps({ ...FILLED, kind: 'relay', teamName: 'x'.repeat(500) }, false, true)
        .invalid,
    ).toEqual(['form-gap.team-name']);
  });

  it('asks a signed-in runner for the team name then the profile', () => {
    expect(deriveShotgunFormGaps({ ...EMPTY, kind: 'relay' }, false, true).missing).toEqual([
      'form-gap.team-name',
      'form-gap.birth-date',
      'form-gap.emergency-name',
      'form-gap.emergency-phone',
    ]);
  });

  it('finds no gap in a filled solo form', () => {
    expect(hasNoGap(deriveShotgunFormGaps(FILLED, false, true))).toBe(true);
  });
});

describe('hasNoGap', () => {
  it('is false while anything is missing or invalid', () => {
    expect(hasNoGap({ missing: [], invalid: [] })).toBe(true);
    expect(hasNoGap({ missing: ['form-gap.birth-date'], invalid: [] })).toBe(false);
    expect(hasNoGap({ missing: [], invalid: ['form-gap.phone'] })).toBe(false);
  });
});

describe('selectSubmitIconName', () => {
  it('opens the lock once the bib can be taken, and points onward to a full waiting list', () => {
    expect(selectSubmitIconName(false, false)).toBe('lock');
    expect(selectSubmitIconName(true, false)).toBe('arrow-right');
    expect(selectSubmitIconName(false, true)).toBe('arrow-right');
  });
});

describe('countGaps', () => {
  it('adds the missing and the invalid fields', () => {
    expect(
      countGaps({
        missing: ['form-gap.birth-date', 'form-gap.emergency-name'],
        invalid: ['form-gap.phone'],
      }),
    ).toBe(3);
    expect(countGaps({ missing: [], invalid: [] })).toBe(0);
  });
});

describe('selectOpeningTab', () => {
  it('opens on the details while one is missing or invalid', () => {
    expect(selectOpeningTab({ missing: ['form-gap.birth-date'], invalid: [] })).toBe('details');
    expect(selectOpeningTab({ missing: [], invalid: ['form-gap.phone'] })).toBe('details');
  });

  it('opens on the main tab once nothing is missing', () => {
    expect(selectOpeningTab({ missing: [], invalid: [] })).toBe('main');
  });
});

describe('describeProfileForm', () => {
  const FACTS = {
    values: FILLED,
    requiresLicenceOrPps: false,
    isWaiverMissing: false,
    isSubmitting: false,
  };

  it('lets a filled profile leave, once at a time', () => {
    const gaps = { missing: [], invalid: [] };
    expect(describeProfileForm(FACTS)).toEqual({ gaps, canSubmit: true });
    expect(describeProfileForm({ ...FACTS, isSubmitting: true }).canSubmit).toBe(false);
  });

  it('holds a profile with a gap, or without its waiver', () => {
    expect(describeProfileForm({ ...FACTS, requiresLicenceOrPps: true })).toEqual({
      gaps: { missing: ['form-gap.licence-or-pps'], invalid: [] },
      canSubmit: false,
    });
    expect(describeProfileForm({ ...FACTS, isWaiverMissing: true }).canSubmit).toBe(false);
  });
});
