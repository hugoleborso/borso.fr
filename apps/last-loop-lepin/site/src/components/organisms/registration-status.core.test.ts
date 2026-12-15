import { describe, expect, it } from 'vitest';
import { ApiError } from '../../lib/api-error';
import type { RegistrationDto } from '../../lib/race.types';
import {
  canDeclareTransfer,
  canWithdraw,
  formatEuros,
  hasEmergencyContact,
  hasSignedCurrentWaiver,
  isRegistrationConfirmed,
  isTeamFull,
  isTeamFullySigned,
  requiresWaiverSignature,
  isRunnerProfileComplete,
  selectRegistrationErrorKey,
  selectUnclaimedStatusLabelKey,
  selectRegistrationPath,
  selectRegistrationStep,
  selectPaidAmountCents,
  selectSeatStatusLabelKey,
} from './registration-status.core';

function buildRegistration(overrides: Partial<RegistrationDto> = {}): RegistrationDto {
  return {
    requestId: '0c8f6a8e-9d1e-4b37-9c55-0a6c2f0d5e11',
    editionSlug: 'lepin-2027',
    kind: 'solo',
    role: 'solo',
    status: 'holding',
    rank: 3,
    waitlistPosition: null,
    deadline: '2027-01-20T11:00:00.000Z',
    requestedAt: '2027-01-17T11:00:00.120Z',
    paymentStatus: 'unpaid',
    paymentMethod: 'transfer',
    paymentReference: '3L-7K2Q',
    transferDeclaredAt: null,
    paidAt: null,
    paymentInstructions: null,
    amountDueCents: 4_000,
    bibLabel: null,
    runnerSlug: null,
    whatsappUrl: null,
    team: null,
    waiver: { currentVersion: '2027-01', acceptedVersion: null, acceptedAt: null },
    ...overrides,
  };
}

// @FollowsBlueprint test-pure-unit
describe('selectRegistrationStep', () => {
  it('sends a holder to pay, a waitlisted runner to wait and a paid runner to the confirmation', () => {
    expect(selectRegistrationStep('holding')).toBe('pay');
    expect(selectRegistrationStep('waitlisted')).toBe('waitlisted');
    expect(selectRegistrationStep('confirmed')).toBe('confirmed');
  });

  it('closes an expired, withdrawn or refunded request', () => {
    expect(selectRegistrationStep('expired')).toBe('closed');
    expect(selectRegistrationStep('withdrawn')).toBe('closed');
    expect(selectRegistrationStep('refunded')).toBe('closed');
  });
});

describe('selectRegistrationPath', () => {
  it('sends a runner with no request to the shotgun', () => {
    expect(selectRegistrationPath(null)).toBe('/shotgun');
  });

  it('sends a confirmed runner to the confirmation, anyone else to the payment page', () => {
    expect(selectRegistrationPath(buildRegistration({ status: 'confirmed' }))).toBe(
      '/confirmation',
    );
    expect(selectRegistrationPath(buildRegistration({ status: 'waitlisted' }))).toBe('/paiement');
    expect(selectRegistrationPath(buildRegistration({ status: 'expired' }))).toBe('/paiement');
  });
});

describe('selectSeatStatusLabelKey', () => {
  it('names each seat status', () => {
    expect(selectSeatStatusLabelKey('waitlisted')).toBe('registration.status.waitlisted');
    expect(selectSeatStatusLabelKey('refunded')).toBe('registration.status.refunded');
  });
});

describe('hasSignedCurrentWaiver', () => {
  it('counts only an acceptance of the current version', () => {
    expect(
      hasSignedCurrentWaiver({
        currentVersion: '2027-01',
        acceptedVersion: null,
        acceptedAt: null,
      }),
    ).toBe(false);
    expect(
      hasSignedCurrentWaiver({
        currentVersion: '2027-02',
        acceptedVersion: '2027-01',
        acceptedAt: '2027-01-17T12:00:00.000Z',
      }),
    ).toBe(false);
    expect(
      hasSignedCurrentWaiver({
        currentVersion: '2027-01',
        acceptedVersion: '2027-01',
        acceptedAt: '2027-01-17T12:00:00.000Z',
      }),
    ).toBe(true);
  });
});

describe('isTeamFull', () => {
  it('is true once every slot of the team is taken, signed or not', () => {
    expect(isTeamFull({ memberCount: 3, signedCount: 3, size: 4 })).toBe(false);
    expect(isTeamFull({ memberCount: 4, signedCount: 1, size: 4 })).toBe(true);
    expect(isTeamFull({ memberCount: 5, signedCount: 0, size: 4 })).toBe(true);
  });
});

describe('isTeamFullySigned', () => {
  it('is true only once every slot has a signed member', () => {
    expect(isTeamFullySigned({ memberCount: 4, signedCount: 3, size: 4 })).toBe(false);
    expect(isTeamFullySigned({ memberCount: 4, signedCount: 4, size: 4 })).toBe(true);
  });
});

describe('canWithdraw', () => {
  it('lets a holder or a waitlisted runner withdraw', () => {
    expect(canWithdraw(buildRegistration())).toBe(true);
    expect(canWithdraw(buildRegistration({ status: 'waitlisted' }))).toBe(true);
  });

  it('refuses a confirmed runner, who asks the organisers for a refund, and a relay member', () => {
    expect(canWithdraw(buildRegistration({ status: 'confirmed' }))).toBe(false);
    expect(canWithdraw(buildRegistration({ role: 'relay-member' }))).toBe(false);
  });
});

describe('canDeclareTransfer', () => {
  it('lets a holder who has not declared it say the transfer is sent', () => {
    expect(canDeclareTransfer(buildRegistration())).toBe(true);
  });

  it('hides it once declared, for a relay member and outside a held seat', () => {
    expect(
      canDeclareTransfer(buildRegistration({ transferDeclaredAt: '2027-01-18T09:00:00.000Z' })),
    ).toBe(false);
    expect(canDeclareTransfer(buildRegistration({ role: 'relay-member' }))).toBe(false);
    expect(canDeclareTransfer(buildRegistration({ status: 'waitlisted' }))).toBe(false);
  });
});

describe('formatEuros', () => {
  it('drops the cents on a round amount and keeps them otherwise', () => {
    expect(formatEuros(4_000, 'fr').replaceAll(/\s/gu, ' ')).toBe('40 €');
    expect(formatEuros(4_050, 'en')).toBe('€40.50');
  });
});

describe('selectRegistrationErrorKey', () => {
  it.each(['claim-token-invalid', 'click-already-claimed', 'claim-expired', 'request-unclaimed'])(
    'names the claim refusal %s',
    (refusal) => {
      expect(selectRegistrationErrorKey(new ApiError(409, { error: refusal }))).toBe(
        `registration.error.${refusal}`,
      );
    },
  );

  it('names the refusal the server gave', () => {
    expect(selectRegistrationErrorKey(new ApiError(409, { error: 'shotgun-not-open' }))).toBe(
      'registration.error.shotgun-not-open',
    );
    expect(selectRegistrationErrorKey(new ApiError(409, { error: 'team-full' }))).toBe(
      'registration.error.team-full',
    );
  });

  it('falls back to a generic failure for an unknown body or a network error', () => {
    expect(selectRegistrationErrorKey(new ApiError(500, { error: 'boom' }))).toBe(
      'registration.error.generic',
    );
    expect(selectRegistrationErrorKey(new Error('offline'))).toBe('registration.error.generic');
    expect(selectRegistrationErrorKey({ body: { error: 'team-full' } })).toBe(
      'registration.error.generic',
    );
  });

  it('trusts a refusal only from an API answer', () => {
    expect(selectRegistrationErrorKey({ body: { error: 'team-full' } })).toBe(
      'registration.error.generic',
    );
  });
});

describe('requiresWaiverSignature', () => {
  it('asks a runner still in the race for a signature until the current version is signed', () => {
    expect(requiresWaiverSignature(buildRegistration())).toBe(true);
    expect(
      requiresWaiverSignature(
        buildRegistration({
          waiver: {
            currentVersion: '2027-01',
            acceptedVersion: '2027-01',
            acceptedAt: '2027-01-17T12:00:00.000Z',
          },
        }),
      ),
    ).toBe(false);
  });

  it('stops asking once the request is closed', () => {
    expect(requiresWaiverSignature(buildRegistration({ status: 'withdrawn' }))).toBe(false);
  });
});

describe('isRegistrationConfirmed', () => {
  it('is true only for a paid, confirmed bib', () => {
    expect(isRegistrationConfirmed(buildRegistration({ status: 'confirmed' }))).toBe(true);
    expect(isRegistrationConfirmed(buildRegistration())).toBe(false);
  });
});

describe('hasEmergencyContact', () => {
  const profile = {
    birthDate: '1990-04-02',
    emergencyContactName: 'Claire',
    emergencyContactPhone: '+33600000000',
    phone: null,
    licenceOrPpsNumber: null,
  };

  it('is false without a profile', () => {
    expect(hasEmergencyContact(null)).toBe(false);
  });

  it('is true when the name and the phone are set', () => {
    expect(hasEmergencyContact(profile)).toBe(true);
  });

  it('is false when the phone is missing', () => {
    expect(hasEmergencyContact({ ...profile, emergencyContactPhone: null })).toBe(false);
  });

  it('is false when the name is missing', () => {
    expect(hasEmergencyContact({ ...profile, emergencyContactName: null })).toBe(false);
  });
});

describe('selectPaidAmountCents', () => {
  it('gives the amount once the bib is paid', () => {
    expect(selectPaidAmountCents(buildRegistration({ paymentStatus: 'paid' }))).toBe(4_000);
  });

  it('gives nothing while the transfer is only declared', () => {
    expect(selectPaidAmountCents(buildRegistration({ paymentStatus: 'declared' }))).toBeNull();
  });
});

describe('isRunnerProfileComplete', () => {
  const COMPLETE = {
    birthDate: '1990-04-12',
    emergencyContactName: 'Dominique',
    emergencyContactPhone: '+33 6 00 00 00 00',
    phone: null,
    licenceOrPpsNumber: null,
  };

  it('asks for the birth date and the emergency contact, and the licence only when the edition does', () => {
    expect(isRunnerProfileComplete(COMPLETE, false)).toBe(true);
    expect(isRunnerProfileComplete(null, false)).toBe(false);
    expect(isRunnerProfileComplete({ ...COMPLETE, birthDate: null }, false)).toBe(false);
    expect(isRunnerProfileComplete({ ...COMPLETE, emergencyContactPhone: null }, false)).toBe(
      false,
    );
    expect(isRunnerProfileComplete(COMPLETE, true)).toBe(false);
    expect(isRunnerProfileComplete({ ...COMPLETE, licenceOrPpsNumber: 'PPS-1' }, true)).toBe(true);
  });
});

describe('selectUnclaimedStatusLabelKey', () => {
  it('reads a seat held by a signed-out click as reserved, and every other status as usual', () => {
    expect(selectUnclaimedStatusLabelKey('holding')).toBe('shotgun.claim.held');
    expect(selectUnclaimedStatusLabelKey('waitlisted')).toBe('registration.status.waitlisted');
  });
});
