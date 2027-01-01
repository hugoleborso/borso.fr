import { findWaiverText } from '@api/registration/waiver-text.core';
import type { Answer, Api } from './api.fixture';
import { EDITION_SLUG, RUNNER_SLUG, STATIONS } from './race.fixture';

type Settings = Answer<Api['editions'][':slug']['registration']['$get']>['registration'];
type AdminSettings = Answer<Api['admin']['editions'][':slug']['settings']['$get']>['settings'];
type Registration = NonNullable<Answer<Api['me']['registration']['$get']>['registration']>;
type Account = NonNullable<Answer<Api['auth']['me']['$get']>['account']>;
type Team = Answer<Api['teams'][':code']['$get']>['team'];
type AdminRow = Answer<Api['admin']['registrations']['$get']>['registrations'][number];

export const ACCOUNT: Account = {
  id: 'account-ada',
  email: 'ada.lovelace@example.fr',
  displayName: 'Ada Lovelace',
  isOrganiser: false,
};

export const ORGANISER: Account = { ...ACCOUNT, id: 'account-orga', isOrganiser: true };

export const SETTINGS: Settings = {
  editionSlug: EDITION_SLUG,
  shotgunOpensAt: '2027-03-01T18:00:00.000Z',
  soloSeats: 60,
  relaySeats: 12,
  soloSeatsLeft: 23,
  relaySeatsLeft: 4,
  relayTeamSize: 4,
  priceCents: 2_500,
  relayPriceCents: 7_000,
  requiresLicenceOrPps: true,
  stations: STATIONS,
};

export const ADMIN_SETTINGS: AdminSettings = {
  editionSlug: EDITION_SLUG,
  shotgunOpensAt: '2027-03-01T18:00:00.000Z',
  soloSeats: 60,
  relaySeats: 12,
  relayTeamSize: 4,
  priceCents: 2_500,
  relayPriceCents: 7_000,
  requiresLicenceOrPps: true,
  stations: Array.from({ length: 12 }, (_unused, index) => ({
    id: `poste-${String(index + 1)}`,
    name: `Poste de la corniche ${String(index + 1)}`,
    distanceMeters: (index + 1) * 450,
  })),
  organiserEmails: Array.from(
    { length: 12 },
    (_unused, index) => `organisateur.${String(index + 1)}@lastlooplepin.fr`,
  ),
  payeeIban: 'FR7630006000011234567890189',
  weroHandle: '+33 6 12 34 56 78',
  whatsappUrl: 'https://chat.whatsapp.com/AbCdEfGhIjKl',
  updatedAt: '2027-03-01T10:00:00.000Z',
  updatedByAccountId: 'account-orga',
};

export const PROFILE: Answer<Api['me']['profile']['$get']> = {
  profile: {
    id: 'account-ada',
    email: 'ada.lovelace@example.fr',
    displayName: 'Ada Lovelace',
    birthDate: '1992-04-12',
    emergencyContactName: 'Charles Babbage',
    emergencyContactPhone: '+33 6 11 22 33 44',
    phone: '+33 6 55 66 77 88',
    licenceOrPpsNumber: 'P1234567890',
  },
};

export const PROFILE_TO_FILL: typeof PROFILE = {
  profile: {
    ...PROFILE.profile,
    birthDate: null,
    emergencyContactName: null,
    emergencyContactPhone: null,
    phone: null,
    licenceOrPpsNumber: null,
  },
};

export const WAIVER_VERSION = '2027-01';

export const WAIVER: Answer<Api['waiver']['current']['$get']> = {
  waiver: {
    version: WAIVER_VERSION,
    locale: 'fr',
    text: findWaiverText(WAIVER_VERSION)?.text ?? '',
    sha256: 'a3f1c9d2b7e845f0a1c2d3e4f5061728394a5b6c7d8e9f0a1b2c3d4e5f607182',
  },
};

const MEMBER_NAMES = ['Ada Lovelace', 'Camille Dupont', 'Diane Kruger', 'Elliot Roux'];

export function buildTeam(memberCount: number, size = 4): Team {
  return {
    name: 'Les Marmottes',
    code: 'L3L-ABCD',
    members: MEMBER_NAMES.slice(0, memberCount).map((displayName, index) => ({
      slotIndex: index + 1,
      displayName,
      isCaptain: index === 0,
      hasSignedWaiver: index % 2 === 0,
    })),
    completeness: { memberCount, signedCount: Math.ceil(memberCount / 2), size },
  };
}

export const HELD: Registration = {
  requestId: 'request-ada',
  editionSlug: EDITION_SLUG,
  kind: 'solo',
  role: 'solo',
  status: 'holding',
  rank: 12,
  waitlistPosition: null,
  deadline: '2027-03-04T18:00:00.000Z',
  requestedAt: '2027-03-01T18:00:01.000Z',
  paymentStatus: 'unpaid',
  paymentMethod: 'transfer',
  paymentReference: 'L3L-7KQ2',
  transferDeclaredAt: null,
  paidAt: null,
  paymentInstructions: {
    method: 'transfer',
    amountCents: 2_500,
    iban: 'FR7630006000011234567890189',
    reference: 'L3L-7KQ2',
    weroHandle: '+33 6 12 34 56 78',
    deadline: '2027-03-04T18:00:00.000Z',
  },
  amountDueCents: 2_500,
  bibLabel: null,
  runnerSlug: null,
  whatsappUrl: null,
  team: null,
  waiver: { currentVersion: WAIVER_VERSION, acceptedVersion: null, acceptedAt: null },
};

export const SIGNED_WAIVER: Registration['waiver'] = {
  currentVersion: WAIVER_VERSION,
  acceptedVersion: WAIVER_VERSION,
  acceptedAt: '2027-03-01T18:01:00.000Z',
};

export const CONFIRMED: Registration = {
  ...HELD,
  status: 'confirmed',
  paymentStatus: 'paid',
  paidAt: '2027-03-02T09:00:00.000Z',
  paymentInstructions: null,
  bibLabel: '12',
  runnerSlug: RUNNER_SLUG,
  whatsappUrl: 'https://chat.whatsapp.com/AbCdEfGhIjKl',
  waiver: SIGNED_WAIVER,
};

export const RELAY_CONFIRMED: Registration = {
  ...CONFIRMED,
  kind: 'relay',
  role: 'relay-captain',
  team: buildTeam(3),
  waiver: HELD.waiver,
};

export const UNCLAIMED_REQUEST = {
  requestId: 'click-1',
  editionSlug: EDITION_SLUG,
  kind: 'solo' as const,
  status: 'holding' as const,
  rank: 4,
  waitlistPosition: null,
  claimDeadline: '2027-03-02T10:08:00.000Z',
  claimToken: 'token-1',
};

const ROW_STATUSES: readonly AdminRow['status'][] = [
  'holding',
  'confirmed',
  'waitlisted',
  'expired',
  'withdrawn',
  'refunded',
];

export const ADMIN_ROWS: Answer<Api['admin']['registrations']['$get']> = {
  registrations: Array.from({ length: 14 }, (_unused, index) => {
    const status = ROW_STATUSES[index % ROW_STATUSES.length] ?? 'holding';
    const isRelay = index % 3 === 0;
    return {
      requestId: `row-${String(index + 1)}`,
      kind: isRelay ? 'relay' : 'solo',
      status,
      rank: index + 1,
      requestedAt: '2027-03-01T18:00:01.000Z',
      deadline: status === 'holding' ? '2027-03-04T18:00:00.000Z' : null,
      displayName: index === 3 ? '' : `Camille Dupont ${String(index + 1)}`,
      email: `camille.dupont.${String(index + 1)}@example.fr`,
      usesPassword: index % 2 === 0,
      teamName: isRelay ? 'Les Marmottes' : null,
      teamCompleteness: isRelay ? { memberCount: 3, signedCount: 2, size: 4 } : null,
      paymentReference: `L3L-7K${String(index)}`,
      paymentStatus: status === 'confirmed' ? 'paid' : 'declared',
      transferDeclaredAt: status === 'holding' ? '2027-03-02T08:00:00.000Z' : null,
      paidAt: status === 'confirmed' ? '2027-03-02T09:00:00.000Z' : null,
      refundedAt: null,
      hasSignedWaiver: index % 2 === 0,
      bibLabel: status === 'confirmed' ? String(index + 1) : null,
    };
  }),
};
