import { describe, expect, it } from 'vitest';
import { ApiError } from '../../lib/api-error';
import { ChangedMeanwhileUnreadError } from '../../lib/change-conflict.utils';
import type { RegistrationDto } from '../../lib/race.types';
import {
  describeWaiverSigning,
  canDeclareTransfer,
  canWithdraw,
  formatEuros,
  hasSignedCurrentWaiver,
  isPlaceLive,
  isRegistrationConfirmed,
  isRunnerProfileRefusal,
  isTeamFull,
  requiresWaiverSignature,
  selectFailedReadKey,
  selectRegistrationErrorKey,
  selectUnclaimedStatusLabelKey,
  selectRegistrationPath,
  selectRegistrationStep,
  selectPaidAmountCents,
  selectSeatStatusLabelKey,
  selectPaymentRefusalPlace,
  selectPaymentView,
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

describe('selectFailedReadKey', () => {
  const answered = { data: { edition: null }, error: null };
  const waiting = { data: undefined, error: null };
  const lost = { data: undefined, error: new TypeError('Failed to fetch') };

  it('names the first read that failed with nothing to show', () => {
    const refused = { data: undefined, error: new ApiError(401, null) };
    expect(selectFailedReadKey(false, [answered, refused, lost])).toBe('admin.session-expired');
  });

  it('names nothing while a read waits, or when a second read failed after an answer', () => {
    const failedAgain = { data: { edition: null }, error: new ApiError(500, null) };
    expect(selectFailedReadKey(false, [answered, waiting, failedAgain])).toBeNull();
  });

  it('names nothing to a runner who has to sign in first', () => {
    expect(selectFailedReadKey(true, [lost])).toBeNull();
  });
});

describe('selectRegistrationErrorKey', () => {
  it('names a lost session and a lost network', () => {
    expect(selectRegistrationErrorKey(new ApiError(401, { error: 'sign-in-required' }))).toBe(
      'admin.session-expired',
    );
    expect(selectRegistrationErrorKey(new TypeError('Failed to fetch'))).toBe(
      'self-punch.no-connection',
    );
    expect(selectRegistrationErrorKey({ status: 401 })).toBe('registration.error.generic');
  });

  it.each(['claim-token-invalid', 'click-already-claimed', 'claim-expired', 'request-unclaimed'])(
    'names the claim refusal %s',
    (refusal) => {
      expect(selectRegistrationErrorKey(new ApiError(409, { error: refusal }))).toBe(
        `registration.error.${refusal}`,
      );
    },
  );

  it('names the edition deleted before its bib is marked paid', () => {
    expect(selectRegistrationErrorKey(new ApiError(404, { error: 'edition-not-found' }))).toBe(
      'registration.error.edition-not-found',
    );
  });

  it('says a detail was changed meanwhile', () => {
    const body = { error: 'change-conflict', fields: ['phone'] };
    expect(selectRegistrationErrorKey(new ApiError(409, body))).toBe('common.changed-meanwhile');
    expect(selectRegistrationErrorKey(new ChangedMeanwhileUnreadError())).toBe(
      'common.changed-meanwhile-unread',
    );
  });

  it('names the refusal the server gave', () => {
    expect(selectRegistrationErrorKey(new ApiError(409, { error: 'shotgun-not-open' }))).toBe(
      'registration.error.shotgun-not-open',
    );
    expect(selectRegistrationErrorKey(new ApiError(409, { error: 'team-full' }))).toBe(
      'registration.error.team-full',
    );
  });

  it('falls back to a generic failure for an unknown body or an unknown error', () => {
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

describe('isPlaceLive', () => {
  it('keeps a waitlisted, held or confirmed place live, so the shotgun page links to it and asks for its profile', () => {
    for (const live of ['waitlisted', 'holding', 'confirmed'] as const) {
      expect(isPlaceLive(live)).toBe(true);
    }
  });

  it('ends an expired, withdrawn or refunded place, so the shotgun page offers no link to it and no second profile form', () => {
    for (const ended of ['expired', 'withdrawn', 'refunded'] as const) {
      expect(isPlaceLive(ended)).toBe(false);
    }
  });
});

describe('isRegistrationConfirmed', () => {
  it('is true only for a paid, confirmed bib', () => {
    expect(isRegistrationConfirmed(buildRegistration({ status: 'confirmed' }))).toBe(true);
    expect(isRegistrationConfirmed(buildRegistration())).toBe(false);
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

describe('selectUnclaimedStatusLabelKey', () => {
  it('reads a seat held by a signed-out click as reserved, and every other status as usual', () => {
    expect(selectUnclaimedStatusLabelKey('holding')).toBe('shotgun.claim.held');
    expect(selectUnclaimedStatusLabelKey('waitlisted')).toBe('registration.status.waitlisted');
  });
});

describe('isRunnerProfileRefusal', () => {
  it('points a refusal about the runner details to the profile form, and no other', () => {
    expect(isRunnerProfileRefusal('registration.error.profile-incomplete')).toBe(true);
    expect(isRunnerProfileRefusal('registration.error.licence-required')).toBe(true);
    expect(isRunnerProfileRefusal('registration.error.not-holding')).toBe(false);
    expect(isRunnerProfileRefusal('registration.error.generic')).toBe(false);
  });
});

describe('selectPaymentRefusalPlace', () => {
  it.each([
    ['declare', 'transfer-and-waiver', 'transfer', 'transfer'],
    ['declare', 'transfer-and-waiver', 'waiver', 'page'],
    ['declare', 'transfer', 'waiver', 'transfer'],
    ['declare', 'waiver', 'transfer', 'page'],
    ['declare', 'none', 'transfer', 'page'],
    ['sign', 'transfer-and-waiver', 'waiver', 'waiver'],
    ['sign', 'transfer-and-waiver', 'transfer', 'page'],
    ['sign', 'waiver', 'transfer', 'waiver'],
    ['sign', 'transfer', 'waiver', 'page'],
    ['withdraw', 'none', 'transfer', 'page'],
    ['withdraw', 'transfer', 'transfer', 'page'],
  ] as const)(
    'says the refusal of %s, with the view %s and the tab %s, beside its button or on the %s',
    (action, view, selected, place) => {
      expect(selectPaymentRefusalPlace(action, view, selected)).toBe(place);
    },
  );
});

describe('selectPaymentView', () => {
  const signed = { currentVersion: '2027-01', acceptedVersion: '2027-01', acceptedAt: null };

  it('shows the transfer and the waiver while both are owed', () => {
    expect(selectPaymentView(buildRegistration())).toBe('transfer-and-waiver');
  });

  it('shows the transfer alone once the waiver is signed', () => {
    expect(selectPaymentView(buildRegistration({ waiver: signed }))).toBe('transfer');
  });

  it('shows the waiver alone once the place is confirmed', () => {
    expect(selectPaymentView(buildRegistration({ status: 'confirmed' }))).toBe('waiver');
  });

  it('shows neither once the place is confirmed and the waiver signed', () => {
    expect(selectPaymentView(buildRegistration({ status: 'confirmed', waiver: signed }))).toBe(
      'none',
    );
  });
});

describe('describeWaiverSigning', () => {
  it('signs a ticked waiver, once at a time', () => {
    expect(describeWaiverSigning(false, false)).toEqual({
      canSign: false,
      labelKey: 'payment.sign',
    });
    expect(describeWaiverSigning(true, false)).toEqual({ canSign: true, labelKey: 'payment.sign' });
    expect(describeWaiverSigning(true, true)).toEqual({
      canSign: false,
      labelKey: 'payment.signing',
    });
  });
});
