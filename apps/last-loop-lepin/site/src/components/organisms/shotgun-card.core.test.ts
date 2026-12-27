import { describe, expect, it } from 'vitest';
import { readStoredValues } from '../../lib/stored-values.utils';
import type { PublicRegistrationSettingsDto } from '../../lib/race.types';
import {
  selectClaimFooter,
  areOfferedKindsFull,
  buildProfileFormDefaults,
  buildProfilePayload,
  buildShotgunRequestPayload,
  countOfferedSeats,
  isKindFull,
  formatMinutesAndSeconds,
  isShotgunFormShown,
  listOfferedKinds,
  selectKindLabelKey,
  selectKindTabState,
  selectPriceCents,
  selectPriceLabelKey,
  selectSeatTally,
  selectSeatsLabelKey,
  selectShotgunPhase,
  selectSubmitLabelKey,
  splitCountdown,
  type RunnerProfileFormValues,
  selectScheduleRefetchIntervalMs,
  SHOTGUN_SCHEDULE_POLL_INTERVAL_MS,
  listKindsPricedOnCard,
  STORED_PROFILE_FIELDS,
} from './shotgun-card.core';

const OPENS_AT = '2027-01-17T11:00:00.000Z';
const OPENS_AT_MS = new Date(OPENS_AT).getTime();

function buildSettings(
  overrides: Partial<PublicRegistrationSettingsDto> = {},
): PublicRegistrationSettingsDto {
  return {
    editionSlug: 'lepin-2027',
    shotgunOpensAt: OPENS_AT,
    soloSeats: 50,
    relaySeats: 6,
    soloSeatsLeft: 12,
    relaySeatsLeft: 1,
    relayTeamSize: 4,
    priceCents: 4_000,
    relayPriceCents: 10_000,
    requiresLicenceOrPps: false,
    stations: [],
    ...overrides,
  };
}

const FILLED: RunnerProfileFormValues = {
  birthDate: '1990-04-12',
  emergencyContactName: 'Dominique Roux',
  emergencyContactPhone: '+33 6 12 34 56 78',
  phone: '',
  licenceOrPpsNumber: '',
};

// @FollowsBlueprint test-pure-unit
describe('selectShotgunPhase', () => {
  it('waits for a date while the organisers have set none', () => {
    expect(selectShotgunPhase(null, OPENS_AT_MS)).toBe('unscheduled');
  });

  it('counts down until the opening, then opens at the exact millisecond', () => {
    expect(selectShotgunPhase(OPENS_AT, OPENS_AT_MS - 1)).toBe('before-opening');
    expect(selectShotgunPhase(OPENS_AT, OPENS_AT_MS)).toBe('open');
  });
});

describe('listOfferedKinds', () => {
  it('offers the relay only when the edition has relay seats', () => {
    expect(listOfferedKinds(buildSettings())).toEqual(['solo', 'relay']);
    expect(listOfferedKinds(buildSettings({ relaySeats: 0 }))).toEqual(['solo']);
  });
});

describe('selectSeatTally', () => {
  it('reads the seats left and the quota of the chosen kind', () => {
    expect(selectSeatTally(buildSettings(), 'solo')).toEqual({ left: 12, count: 50 });
    expect(selectSeatTally(buildSettings(), 'relay')).toEqual({ left: 1, count: 6 });
  });
});

describe('isKindFull', () => {
  it('calls a kind full once its last seat is taken', () => {
    expect(isKindFull(buildSettings({ soloSeatsLeft: 0 }), 'solo')).toBe(true);
    expect(isKindFull(buildSettings({ soloSeatsLeft: 1 }), 'solo')).toBe(false);
    expect(isKindFull(buildSettings({ soloSeatsLeft: 0 }), 'relay')).toBe(false);
  });
});

describe('areOfferedKindsFull', () => {
  it('calls the shotgun full only when every offered kind is full', () => {
    expect(areOfferedKindsFull(buildSettings({ soloSeatsLeft: 0, relaySeatsLeft: 0 }))).toBe(true);
    expect(areOfferedKindsFull(buildSettings({ soloSeatsLeft: 0 }))).toBe(false);
    expect(areOfferedKindsFull(buildSettings({ relaySeatsLeft: 0 }))).toBe(false);
  });

  it('ignores the relay when the edition offers none', () => {
    expect(
      areOfferedKindsFull(buildSettings({ soloSeatsLeft: 0, relaySeats: 0, relaySeatsLeft: 3 })),
    ).toBe(true);
  });
});

describe('countOfferedSeats', () => {
  it('adds the seats of every offered kind', () => {
    expect(countOfferedSeats(buildSettings())).toBe(56);
    expect(countOfferedSeats(buildSettings({ relaySeats: 0 }))).toBe(50);
  });
});

describe('selectPriceCents', () => {
  it('reads the bib price for a solo runner and the team price for a relay', () => {
    expect(selectPriceCents(buildSettings(), 'solo')).toBe(4_000);
    expect(selectPriceCents(buildSettings(), 'relay')).toBe(10_000);
    expect(selectPriceCents(buildSettings({ relayPriceCents: null }), 'relay')).toBeNull();
  });
});

describe('buildProfileFormDefaults', () => {
  it('opens empty for a runner with no profile yet', () => {
    expect(buildProfileFormDefaults(null)).toEqual({
      birthDate: '',
      emergencyContactName: '',
      emergencyContactPhone: '',
      phone: '',
      licenceOrPpsNumber: '',
    });
  });

  it('opens with the profile the runner saved before', () => {
    expect(
      buildProfileFormDefaults({
        birthDate: '1990-04-12',
        emergencyContactName: 'Dominique Roux',
        emergencyContactPhone: '0612345678',
        phone: '0700000000',
        licenceOrPpsNumber: 'PPS-1',
      }),
    ).toEqual({
      birthDate: '1990-04-12',
      emergencyContactName: 'Dominique Roux',
      emergencyContactPhone: '0612345678',
      phone: '0700000000',
      licenceOrPpsNumber: 'PPS-1',
    });
  });
});

describe('buildProfilePayload', () => {
  const SAVED = {
    birthDate: '1990-04-12',
    emergencyContactName: 'Dominique Roux',
    emergencyContactPhone: '0612345678',
    phone: '0700000000',
    licenceOrPpsNumber: 'PPS-1',
  };

  it('trims a first profile and leaves out the details left empty', () => {
    expect(
      buildProfilePayload({
        seen: null,
        edited: {
          ...FILLED,
          emergencyContactName: ' Dominique ',
          emergencyContactPhone: ' +33 6 12 34 56 78 ',
          phone: '  ',
          licenceOrPpsNumber: ' PPS-1 ',
        },
      }),
    ).toEqual({
      birthDate: '1990-04-12',
      emergencyContactName: 'Dominique',
      emergencyContactPhone: '+33 6 12 34 56 78',
      licenceOrPpsNumber: 'PPS-1',
      seen: {
        birthDate: null,
        emergencyContactName: null,
        emergencyContactPhone: null,
        licenceOrPpsNumber: null,
      },
    });
  });

  it('sends the one detail a runner changed and the one it replaces, null when emptied', () => {
    const edited = { ...buildProfileFormDefaults(SAVED), phone: '' };
    expect(buildProfilePayload({ seen: SAVED, edited })).toEqual({
      phone: null,
      seen: { phone: '0700000000' },
    });
  });

  it('says the stored value of each detail a change can be refused for', () => {
    expect(readStoredValues(STORED_PROFILE_FIELDS, Object.keys(SAVED), SAVED, 'fr')).toEqual([
      { labelKey: 'profile.birth-date', value: '12/04/1990' },
      { labelKey: 'profile.emergency-name', value: 'Dominique Roux' },
      { labelKey: 'profile.emergency-phone', value: '0612345678' },
      { labelKey: 'profile.phone', value: '0700000000' },
      { labelKey: 'profile.licence-or-pps', value: 'PPS-1' },
    ]);
  });

  it('writes the birth date as its field does in English, and an emptied one as empty', () => {
    for (const [birthDate, value] of [
      ['1991-05-13', '13/05/1991'],
      [null, '—'],
    ] as const) {
      expect(
        readStoredValues(STORED_PROFILE_FIELDS, ['birthDate'], { ...SAVED, birthDate }, 'en'),
      ).toEqual([{ labelKey: 'profile.birth-date', value }]);
    }
  });
});

describe('buildShotgunRequestPayload', () => {
  it('sends a solo click without a team name', () => {
    expect(buildShotgunRequestPayload('lepin-2027', { kind: 'solo', teamName: 'ignored' })).toEqual(
      { editionSlug: 'lepin-2027', kind: 'solo' },
    );
  });

  it('sends a relay click with its trimmed team name', () => {
    expect(
      buildShotgunRequestPayload('lepin-2027', {
        kind: 'relay',
        teamName: ' Les Lacustres ',
      }),
    ).toEqual({ editionSlug: 'lepin-2027', kind: 'relay', teamName: 'Les Lacustres' });
  });
});

describe('selectScheduleRefetchIntervalMs', () => {
  it('keeps reading the opening time the server holds while the shotgun is not open, so a moved time reaches an open page', () => {
    expect(selectScheduleRefetchIntervalMs(buildSettings(), OPENS_AT_MS - 1)).toBe(
      SHOTGUN_SCHEDULE_POLL_INTERVAL_MS,
    );
    expect(
      selectScheduleRefetchIntervalMs(buildSettings({ shotgunOpensAt: null }), OPENS_AT_MS),
    ).toBe(SHOTGUN_SCHEDULE_POLL_INTERVAL_MS);
  });

  it('stops once the shotgun is open, and before the first answer', () => {
    expect(selectScheduleRefetchIntervalMs(buildSettings(), OPENS_AT_MS)).toBe(false);
    expect(selectScheduleRefetchIntervalMs(undefined, OPENS_AT_MS)).toBe(false);
  });
});

describe('isShotgunFormShown', () => {
  const SIGNED_OUT = {
    isSignedOut: true,
    hasReadSignedInState: false,
    registrationStatus: null,
    hasLiveUnclaimedRequest: false,
  };
  const SIGNED_IN = { ...SIGNED_OUT, isSignedOut: false, hasReadSignedInState: true };

  it('shows the click to a signed-out visitor until this browser holds a click to claim', () => {
    expect(isShotgunFormShown(SIGNED_OUT)).toBe(true);
    expect(isShotgunFormShown({ ...SIGNED_OUT, hasLiveUnclaimedRequest: true })).toBe(false);
  });

  it('shows the click to a signed-in runner with no registration, once both are read', () => {
    expect(isShotgunFormShown(SIGNED_IN)).toBe(true);
    expect(isShotgunFormShown({ ...SIGNED_IN, hasReadSignedInState: false })).toBe(false);
    expect(isShotgunFormShown({ ...SIGNED_IN, hasLiveUnclaimedRequest: true })).toBe(false);
  });

  it('hides the click from a runner with a live place or a bib, and shows it again once the place ended', () => {
    for (const live of ['waitlisted', 'holding', 'confirmed'] as const) {
      expect(isShotgunFormShown({ ...SIGNED_IN, registrationStatus: live })).toBe(false);
    }
    for (const ended of ['expired', 'withdrawn', 'refunded'] as const) {
      expect(isShotgunFormShown({ ...SIGNED_IN, registrationStatus: ended })).toBe(true);
    }
  });
});

describe('selectClaimFooter', () => {
  it('asks a signed-out visitor to sign in and a signed-in runner to claim, only while a click is claimable', () => {
    expect(selectClaimFooter(true, false)).toBe('sign-in');
    expect(selectClaimFooter(true, true)).toBe('claim');
    expect(selectClaimFooter(false, false)).toBe('none');
    expect(selectClaimFooter(false, true)).toBe('none');
  });
});

describe('formatMinutesAndSeconds', () => {
  it('shows the time left to claim as minutes and two-digit seconds', () => {
    expect(formatMinutesAndSeconds(9 * 60_000 + 5_999)).toBe('9:05');
    expect(formatMinutesAndSeconds(10 * 60_000)).toBe('10:00');
    expect(formatMinutesAndSeconds(61 * 60_000 + 12_000)).toBe('61:12');
    expect(formatMinutesAndSeconds(-1)).toBe('0:00');
  });
});

describe('splitCountdown', () => {
  it('splits the time left into days, hours, minutes and seconds', () => {
    expect(splitCountdown(((3 * 24 + 5) * 3_600 + 7 * 60 + 9) * 1_000 + 999)).toEqual({
      days: 3,
      hours: 5,
      minutes: 7,
      seconds: 9,
    });
  });

  it('stops at zero once the opening has passed', () => {
    expect(splitCountdown(-5_000)).toEqual({ days: 0, hours: 0, minutes: 0, seconds: 0 });
  });
});

describe('selectSeatsLabelKey and selectKindLabelKey', () => {
  it('names each kind of registration', () => {
    expect(selectSeatsLabelKey('solo')).toBe('shotgun.seats.solo');
    expect(selectSeatsLabelKey('relay')).toBe('shotgun.seats.relay');
    expect(selectKindLabelKey('solo')).toBe('shotgun.kind.solo');
    expect(selectKindLabelKey('relay')).toBe('shotgun.kind.relay');
    expect(selectPriceLabelKey('solo')).toBe('shotgun.price.solo');
    expect(selectPriceLabelKey('relay')).toBe('shotgun.price.relay');
  });
});

describe('selectKindTabState', () => {
  it('marks the chosen kind as active', () => {
    expect(selectKindTabState('relay', 'relay')).toBe('active');
    expect(selectKindTabState('relay', 'solo')).toBe('inactive');
  });
});

describe('selectSubmitLabelKey', () => {
  it('asks for a bib while seats are left, and for the waiting list once the kind is full', () => {
    expect(selectSubmitLabelKey(false, false)).toBe('shotgun.submit');
    expect(selectSubmitLabelKey(false, true)).toBe('shotgun.full.waitlist');
  });

  it('shows the request is on its way whatever the seats', () => {
    expect(selectSubmitLabelKey(true, true)).toBe('shotgun.submitting');
  });
});

describe('listKindsPricedOnCard', () => {
  it('prices every offered kind on the home page', () => {
    expect(listKindsPricedOnCard('home', buildSettings())).toEqual(['solo', 'relay']);
  });

  it('leaves the prices to the choice of kind on the shotgun page', () => {
    expect(listKindsPricedOnCard('shotgun', buildSettings())).toEqual([]);
  });

  it('keeps the price on the shotgun page when there is no kind to choose', () => {
    expect(listKindsPricedOnCard('shotgun', buildSettings({ relaySeats: 0 }))).toEqual(['solo']);
  });
});
