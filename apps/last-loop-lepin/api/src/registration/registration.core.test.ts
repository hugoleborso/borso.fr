import { describe, expect, it } from 'vitest';
import { RELAY_BIB_OFFSET } from '@domain/registration-limits.core';
import { buildDefaultEditionSettings } from '../edition/edition-settings.core';
import {
  buildPaymentChange,
  selectShotgunOpeningRefusal,
  selectRunnerProfileRefusal,
  selectAmountDueCents,
  buildRequestTeam,
  compareAdminRows,
  isProfileComplete,
  isRequestPaid,
  listFreeSlotIndexes,
  projectAdminRegistrationRow,
  projectRegistrationView,
  projectTeamView,
  selectHttpStatusForRefusal,
  selectRoleForKind,
  selectShotgunRefusal,
  selectTeamJoinRefusal,
  selectUnpayableRequestRefusal,
} from './registration.core';
import type { ShotgunRequestRecord } from './registration.types';

const NOW = new Date('2027-01-17T11:05:00Z');
const DEADLINE = new Date('2027-01-20T11:00:00Z');

const COMPLETE_PROFILE = {
  birthDate: '1990-04-12',
  emergencyContactName: 'Dominique',
  emergencyContactPhone: '+33 6 00 00 00 00',
  licenceOrPpsNumber: null,
};

function request(overrides: Partial<ShotgunRequestRecord> = {}): ShotgunRequestRecord {
  return {
    id: 'request-1',
    editionSlug: 'lepin-2027',
    accountId: 'camille',
    claimTokenSha256: null,
    claimDeadline: null,
    pendingTeamName: null,
    kind: 'solo',
    teamId: null,
    requestedAt: new Date('2027-01-17T11:00:00Z'),
    holdingSince: new Date('2027-01-17T11:00:00Z'),
    expiredAt: null,
    withdrawnAt: null,
    paymentMethod: 'transfer',
    paymentReference: '3L-K7QM',
    paymentStatus: 'unpaid',
    transferDeclaredAt: null,
    paidAt: null,
    paidByAccountId: null,
    paidAmountCents: null,
    refundedAt: null,
    refundedByAccountId: null,
    runnerSlug: null,
    ...overrides,
  };
}

const SETTINGS = {
  ...buildDefaultEditionSettings('lepin-2027'),
  priceCents: 4_000,
  relayPriceCents: 10_000,
  payeeIban: 'FR76 3000',
  weroHandle: '+33 6',
  whatsappUrl: 'https://chat.whatsapp.com/A',
};

const TEAM = {
  id: 'team-1',
  editionSlug: 'lepin-2027',
  name: 'Les Lents',
  captainAccountId: 'camille',
  createdAt: NOW,
};

const MEMBERS = [
  { teamId: 'team-1', slotIndex: 2, accountId: 'louis', joinedAt: NOW },
  { teamId: 'team-1', slotIndex: 1, accountId: 'camille', joinedAt: NOW },
  { teamId: 'team-1', slotIndex: 3, accountId: 'ghost', joinedAt: NOW },
];

const TEAM_VIEW = projectTeamView(
  { team: TEAM, code: '3L-K7QM', members: MEMBERS },
  new Map([
    ['camille', 'Camille'],
    ['louis', 'Louis'],
  ]),
  new Set(['camille', 'ghost']),
  4,
);

function waitlistedRow(requestId: string, requestedAt: string) {
  return projectAdminRegistrationRow({
    request: request({ id: requestId, requestedAt: new Date(requestedAt) }),
    allocation: { requestId, status: 'waitlisted', rank: 1, deadline: null },
    displayName: '',
    email: '',
    team: null,
    hasSignedWaiver: false,
    bib: null,
  });
}

// @FollowsBlueprint test-pure-unit
describe('selectShotgunRefusal', () => {
  const eligible = {
    isShotgunOpen: true,
    kind: 'solo' as const,
    relaySeats: 2,
    requiresLicenceOrPps: false,
    profile: COMPLETE_PROFILE,
  };

  it('lets an eligible runner click', () => {
    expect(selectShotgunRefusal(eligible)).toBeNull();
    expect(selectShotgunRefusal({ ...eligible, kind: 'relay' })).toBeNull();
  });

  it('refuses a click before the opening', () => {
    expect(selectShotgunRefusal({ ...eligible, isShotgunOpen: false })).toBe('shotgun-not-open');
  });

  it('refuses a relay click when the edition opens no relay seat, but not a solo one', () => {
    expect(selectShotgunRefusal({ ...eligible, kind: 'relay', relaySeats: 0 })).toBe(
      'relay-unavailable',
    );
    expect(selectShotgunRefusal({ ...eligible, relaySeats: 0 })).toBeNull();
  });

  it('refuses a runner whose birth date or emergency contact is missing', () => {
    for (const missing of ['birthDate', 'emergencyContactName', 'emergencyContactPhone']) {
      expect(
        selectShotgunRefusal({ ...eligible, profile: { ...COMPLETE_PROFILE, [missing]: null } }),
      ).toBe('profile-incomplete');
    }
  });

  it('asks for a licence or PPS number only when the edition switch is on', () => {
    expect(selectShotgunRefusal({ ...eligible, requiresLicenceOrPps: true })).toBe(
      'licence-required',
    );
    expect(
      selectShotgunRefusal({
        ...eligible,
        requiresLicenceOrPps: true,
        profile: { ...COMPLETE_PROFILE, licenceOrPpsNumber: 'P123' },
      }),
    ).toBeNull();
  });
});

describe('selectTeamJoinRefusal', () => {
  it('refuses to join a team whose seat expired, was withdrawn or refunded', () => {
    for (const teamStatus of ['expired', 'withdrawn', 'refunded'] as const) {
      expect(
        selectTeamJoinRefusal({
          teamStatus,
          requiresLicenceOrPps: false,
          profile: COMPLETE_PROFILE,
        }),
      ).toBe('team-closed');
    }
  });

  it('lets a member join a waitlisted, holding or confirmed team with a complete profile', () => {
    for (const teamStatus of ['waitlisted', 'holding', 'confirmed'] as const) {
      expect(
        selectTeamJoinRefusal({
          teamStatus,
          requiresLicenceOrPps: false,
          profile: COMPLETE_PROFILE,
        }),
      ).toBeNull();
    }
    expect(
      selectTeamJoinRefusal({
        teamStatus: 'holding',
        requiresLicenceOrPps: true,
        profile: COMPLETE_PROFILE,
      }),
    ).toBe('licence-required');
  });
});

describe('registration rules', () => {
  it('maps each refusal onto its status', () => {
    expect(selectHttpStatusForRefusal('shotgun-not-open')).toBe(409);
    expect(selectHttpStatusForRefusal('licence-required')).toBe(422);
    expect(selectHttpStatusForRefusal('not-request-owner')).toBe(403);
    expect(selectHttpStatusForRefusal('team-not-found')).toBe(404);
    expect(selectHttpStatusForRefusal('runner-has-raced')).toBe(409);
    expect(selectHttpStatusForRefusal('claim-token-invalid')).toBe(403);
    expect(selectHttpStatusForRefusal('claim-expired')).toBe(409);
    expect(selectHttpStatusForRefusal('click-already-claimed')).toBe(409);
    expect(selectHttpStatusForRefusal('request-unclaimed')).toBe(409);
  });

  it('reads a profile as complete with a birth date and an emergency contact', () => {
    expect(isProfileComplete(COMPLETE_PROFILE)).toBe(true);
    expect(isProfileComplete({ ...COMPLETE_PROFILE, birthDate: null })).toBe(false);
  });

  it('lists the free slots of a team, captain slot first', () => {
    expect(listFreeSlotIndexes([1, 3], 4)).toEqual([2, 4]);
    expect(listFreeSlotIndexes([1, 2, 3, 4], 4)).toEqual([]);
  });

  it('says why a request can no longer be paid, and nothing for one already paid', () => {
    const priced = { priceCents: 4_500, relayPriceCents: null };
    expect(selectUnpayableRequestRefusal(request({ paymentStatus: 'refunded' }), priced)).toBe(
      'request-refunded',
    );
    expect(selectUnpayableRequestRefusal(request({ withdrawnAt: NOW }), priced)).toBe(
      'request-withdrawn',
    );
    expect(selectUnpayableRequestRefusal(request({ expiredAt: NOW }), priced)).toBe('seat-expired');
    expect(selectUnpayableRequestRefusal(request({ paymentStatus: 'paid' }), priced)).toBeNull();
    expect(selectUnpayableRequestRefusal(request(), priced)).toBeNull();
  });

  it('refuses to take a payment while the price of its kind is unset', () => {
    const unpriced = { priceCents: null, relayPriceCents: null };
    expect(selectUnpayableRequestRefusal(request(), unpriced)).toBe('price-unset');
    expect(selectUnpayableRequestRefusal(request({ kind: 'relay' }), unpriced)).toBe('price-unset');
    expect(selectUnpayableRequestRefusal(request({ paymentStatus: 'paid' }), unpriced)).toBeNull();
  });

  it('makes a solo clicker a solo participant and a relay clicker the team captain', () => {
    expect(selectRoleForKind('solo')).toBe('solo');
    expect(selectRoleForKind('relay')).toBe('relay-captain');
  });

  it('builds a team only for a relay click', () => {
    expect(
      buildRequestTeam({ editionSlug: 'lepin-2027', kind: 'solo' }, 't', 'camille', NOW),
    ).toBeNull();
    expect(
      buildRequestTeam(
        { editionSlug: 'lepin-2027', kind: 'relay', teamName: 'Les Lents' },
        'team-1',
        'camille',
        NOW,
      ),
    ).toEqual(TEAM);
  });
});

describe('projectTeamView', () => {
  it('lists the members by slot, marks the captain and counts the signed waivers', () => {
    expect(TEAM_VIEW).toEqual({
      name: 'Les Lents',
      code: '3L-K7QM',
      members: [
        { slotIndex: 1, displayName: 'Camille', isCaptain: true, hasSignedWaiver: true },
        { slotIndex: 2, displayName: 'Louis', isCaptain: false, hasSignedWaiver: false },
        { slotIndex: 3, displayName: '', isCaptain: false, hasSignedWaiver: true },
      ],
      completeness: { memberCount: 3, signedCount: 2, size: 4 },
    });
  });
});

describe('projectRegistrationView', () => {
  const holding = {
    requestId: 'request-1',
    status: 'holding' as const,
    rank: 1,
    deadline: DEADLINE,
  };

  it('shows a holder how to pay before the deadline, and no group link yet', () => {
    const view = projectRegistrationView({
      request: request(),
      role: 'solo',
      allocation: holding,
      settings: SETTINGS,
      bib: null,
      team: null,
      waiver: null,
      currentWaiverVersion: '2027-01',
      waitlistPosition: null,
    });
    expect(view).toMatchObject({
      status: 'holding',
      rank: 1,
      deadline: '2027-01-20T11:00:00.000Z',
      paymentInstructions: {
        amountCents: 4_000,
        iban: 'FR76 3000',
        reference: '3L-K7QM',
        weroHandle: '+33 6',
      },
      amountDueCents: 4_000,
      bibLabel: null,
      runnerSlug: null,
      whatsappUrl: null,
      waiver: { currentVersion: '2027-01', acceptedVersion: null, acceptedAt: null },
    });
  });

  it('carries the waiting-list position, the payment method and the paid date for the receipt', () => {
    const view = projectRegistrationView({
      request: request({ paidAt: new Date('2027-01-18T09:30:00Z') }),
      role: 'solo',
      allocation: { requestId: 'request-1', status: 'confirmed', rank: 1, deadline: null },
      settings: SETTINGS,
      bib: 17,
      team: null,
      waiver: null,
      currentWaiverVersion: '2027-01',
      waitlistPosition: 4,
    });
    expect(view).toMatchObject({
      waitlistPosition: 4,
      paymentMethod: 'transfer',
      paidAt: '2027-01-18T09:30:00.000Z',
    });
  });

  it('asks a holding relay team its team price, even before the bib price is set', () => {
    const facts = {
      request: request({ kind: 'relay', teamId: 'team-1' }),
      role: 'relay-captain' as const,
      allocation: holding,
      bib: null,
      team: null,
      waiver: null,
      currentWaiverVersion: '2027-01',
      waitlistPosition: null,
    };
    expect(
      projectRegistrationView({ ...facts, settings: SETTINGS }).paymentInstructions?.amountCents,
    ).toBe(10_000);
    expect(
      projectRegistrationView({ ...facts, settings: { ...SETTINGS, priceCents: null } })
        .paymentInstructions?.amountCents,
    ).toBe(10_000);
  });

  it('keeps the amount due once the seat is confirmed, and none while the price is unset', () => {
    const facts = {
      request: request(),
      role: 'solo' as const,
      allocation: { requestId: 'request-1', status: 'confirmed' as const, rank: 1, deadline: null },
      bib: 17,
      team: null,
      waiver: null,
      currentWaiverVersion: '2027-01',
      waitlistPosition: null,
    };
    expect(projectRegistrationView({ ...facts, settings: SETTINGS }).amountDueCents).toBe(4_000);
    expect(
      projectRegistrationView({
        ...facts,
        request: request({ paidAmountCents: 3_500 }),
        settings: { ...SETTINGS, priceCents: 4_500 },
      }).amountDueCents,
    ).toBe(3_500);
    expect(
      projectRegistrationView({ ...facts, settings: { ...SETTINGS, priceCents: null } })
        .amountDueCents,
    ).toBeNull();
  });

  it('gives no payment instruction while the price is unset or the seat is not held', () => {
    const base = {
      request: request(),
      role: 'solo' as const,
      settings: SETTINGS,
      bib: null,
      team: null,
      waiver: null,
      currentWaiverVersion: '2027-01',
      waitlistPosition: null,
    };
    expect(
      projectRegistrationView({
        ...base,
        allocation: holding,
        settings: { ...SETTINGS, priceCents: null },
      }).paymentInstructions,
    ).toBeNull();
    expect(
      projectRegistrationView({
        ...base,
        allocation: { requestId: 'request-1', status: 'waitlisted', rank: 9, deadline: null },
      }).paymentInstructions,
    ).toBeNull();
  });

  it('shows a confirmed relay its bib, the group link, its team and the signed waiver', () => {
    const view = projectRegistrationView({
      request: request({
        kind: 'relay',
        teamId: 'team-1',
        paymentStatus: 'paid',
        transferDeclaredAt: NOW,
        runnerSlug: 'les-lacustres',
      }),
      role: 'relay-captain',
      allocation: { requestId: 'request-1', status: 'confirmed', rank: 1, deadline: null },
      settings: SETTINGS,
      bib: RELAY_BIB_OFFSET + 3,
      team: TEAM_VIEW,
      waiver: {
        editionSlug: 'lepin-2027',
        accountId: 'camille',
        textVersion: '2027-01',
        textSha256: 'abc',
        acceptedAt: NOW,
      },
      currentWaiverVersion: '2027-01',
      waitlistPosition: null,
    });
    expect(view).toMatchObject({
      bibLabel: 'R3',
      runnerSlug: 'les-lacustres',
      whatsappUrl: 'https://chat.whatsapp.com/A',
      transferDeclaredAt: NOW.toISOString(),
      team: { completeness: { memberCount: 3, signedCount: 2, size: 4 } },
      waiver: { acceptedVersion: '2027-01', acceptedAt: NOW.toISOString() },
      deadline: null,
    });
  });
});

describe('projectAdminRegistrationRow', () => {
  it('shows an organiser the request, its team completeness, the waiver and the bib', () => {
    const row = projectAdminRegistrationRow({
      request: request({ kind: 'relay', paymentStatus: 'paid', paidAt: NOW, refundedAt: NOW }),
      allocation: { requestId: 'request-1', status: 'confirmed', rank: 2, deadline: null },
      displayName: 'Camille',
      email: 'camille@example.fr',
      team: TEAM_VIEW,
      hasSignedWaiver: true,
      bib: RELAY_BIB_OFFSET + 1,
    });
    expect(row).toMatchObject({
      rank: 2,
      teamName: 'Les Lents',
      teamCompleteness: { memberCount: 3, signedCount: 2, size: 4 },
      paidAt: NOW.toISOString(),
      refundedAt: NOW.toISOString(),
      bibLabel: 'R1',
      deadline: null,
    });
  });

  it('shows a solo holder with no team and no bib', () => {
    const row = projectAdminRegistrationRow({
      request: request(),
      allocation: { requestId: 'request-1', status: 'holding', rank: 1, deadline: DEADLINE },
      displayName: 'Camille',
      email: 'camille@example.fr',
      team: null,
      hasSignedWaiver: false,
      bib: null,
    });
    expect(row).toMatchObject({
      teamName: null,
      teamCompleteness: null,
      bibLabel: null,
      deadline: DEADLINE.toISOString(),
    });
  });

  it('orders rows by request time, then by id', () => {
    const rows = [
      waitlistedRow('b', '2027-01-17T11:00:00Z'),
      waitlistedRow('c', '2027-01-17T10:00:00Z'),
      waitlistedRow('a', '2027-01-17T11:00:00Z'),
    ];
    expect(rows.toSorted(compareAdminRows).map((entry) => entry.requestId)).toEqual([
      'c',
      'a',
      'b',
    ]);
  });
});

describe('payment', () => {
  it('reads only a paid request as paid', () => {
    expect(isRequestPaid({ paymentStatus: 'paid' })).toBe(true);
    expect(isRequestPaid({ paymentStatus: 'declared' })).toBe(false);
  });

  const PAYMENT = { runnerSlug: 'camille', paidByAccountId: 'organiser', paidAt: NOW };

  it('marks an unpaid request paid by the organiser, with its new runner and the amount due now', () => {
    expect(buildPaymentChange(request({ paymentStatus: 'declared' }), SETTINGS, PAYMENT)).toEqual({
      runnerSlug: 'camille',
      paymentStatus: 'paid',
      paidAt: NOW,
      paidByAccountId: 'organiser',
      paidAmountCents: 4_000,
    });
  });

  it('records the team price as the amount paid by a relay team', () => {
    expect(buildPaymentChange(request({ kind: 'relay' }), SETTINGS, PAYMENT)).toMatchObject({
      paidAmountCents: 10_000,
    });
  });

  it('keeps the first payment of a request paid twice, and the runner it already has', () => {
    const paid = request({ paymentStatus: 'paid', runnerSlug: 'camille', paidAmountCents: 3_500 });
    expect(buildPaymentChange(paid, SETTINGS, PAYMENT)).toEqual({});
    expect(buildPaymentChange({ ...paid, runnerSlug: null }, SETTINGS, PAYMENT)).toEqual({
      runnerSlug: 'camille',
    });
  });

  it('reads the amount recorded at payment, whatever the price says now', () => {
    expect(selectAmountDueCents(request({ paidAmountCents: 3_500 }), SETTINGS)).toBe(3_500);
    expect(
      selectAmountDueCents(request({ paidAmountCents: 3_500 }), { ...SETTINGS, priceCents: null }),
    ).toBe(3_500);
  });

  it('falls back to the current price for a bib paid before the amount was recorded', () => {
    expect(selectAmountDueCents(request({ paymentStatus: 'paid' }), SETTINGS)).toBe(4_000);
    expect(selectAmountDueCents(request({ kind: 'relay' }), SETTINGS)).toBe(10_000);
  });
});

describe('selectShotgunOpeningRefusal', () => {
  it('lets a click through once the shotgun is open, whatever the profile', () => {
    expect(
      selectShotgunOpeningRefusal({ isShotgunOpen: true, kind: 'relay', relaySeats: 1 }),
    ).toBeNull();
    expect(selectShotgunOpeningRefusal({ isShotgunOpen: false, kind: 'solo', relaySeats: 1 })).toBe(
      'shotgun-not-open',
    );
    expect(selectShotgunOpeningRefusal({ isShotgunOpen: true, kind: 'relay', relaySeats: 0 })).toBe(
      'relay-unavailable',
    );
  });
});

describe('selectRunnerProfileRefusal', () => {
  it('asks a claimed click for the runner details, and the licence when the edition asks for one, before payment', () => {
    expect(selectRunnerProfileRefusal(null, false)).toBe('profile-incomplete');
    expect(selectRunnerProfileRefusal({ ...COMPLETE_PROFILE, birthDate: null }, false)).toBe(
      'profile-incomplete',
    );
    expect(selectRunnerProfileRefusal(COMPLETE_PROFILE, true)).toBe('licence-required');
    expect(selectRunnerProfileRefusal(COMPLETE_PROFILE, false)).toBeNull();
    expect(
      selectRunnerProfileRefusal({ ...COMPLETE_PROFILE, licenceOrPpsNumber: 'PPS-123' }, true),
    ).toBeNull();
  });
});
