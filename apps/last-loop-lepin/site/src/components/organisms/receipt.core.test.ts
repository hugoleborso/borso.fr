import { describe, expect, it } from 'vitest';
import type { RegistrationDto } from '../../lib/race.types';
import { buildReceipt } from './receipt.core';

function buildRegistration(overrides: Partial<RegistrationDto> = {}): RegistrationDto {
  return {
    requestId: 'request-1',
    editionSlug: 'lepin-2027',
    kind: 'solo',
    role: 'solo',
    status: 'confirmed',
    rank: 1,
    waitlistPosition: null,
    deadline: null,
    requestedAt: '2027-01-17T11:00:00.120Z',
    paymentStatus: 'paid',
    paymentMethod: 'transfer',
    paymentReference: '3L-7K2Q',
    transferDeclaredAt: '2027-01-17T18:00:00.000Z',
    paidAt: '2027-01-18T09:30:00.000Z',
    paymentInstructions: null,
    amountDueCents: 4_000,
    bibLabel: '#17',
    runnerSlug: 'camille-martin',
    whatsappUrl: null,
    team: null,
    waiver: { currentVersion: '2027-01', acceptedVersion: '2027-01', acceptedAt: null },
    ...overrides,
  };
}

// @FollowsBlueprint test-pure-unit
describe('buildReceipt', () => {
  it('writes the receipt of a paid solo bib in the runner name', () => {
    expect(buildReceipt(buildRegistration(), 'Last Loop Lépin 2027', 'Camille Martin')).toEqual({
      editionName: 'Last Loop Lépin 2027',
      holderName: 'Camille Martin',
      bibLabel: '#17',
      amountCents: 4_000,
      paymentReference: '3L-7K2Q',
      paymentMethod: 'transfer',
      paidAt: '2027-01-18T09:30:00.000Z',
    });
  });

  it('writes a relay receipt in the team name', () => {
    const team = {
      name: 'Les Lacustres',
      code: '3L-EQX7',
      members: [],
      completeness: { memberCount: 4, signedCount: 4, size: 4 },
    };
    expect(buildReceipt(buildRegistration({ team }), '3L 2027', 'Gus')?.holderName).toBe(
      'Les Lacustres',
    );
  });

  it('gives no receipt before the payment is recorded', () => {
    expect(buildReceipt(buildRegistration({ paymentStatus: 'declared' }), '3L', 'Camille')).toBe(
      null,
    );
  });

  it('gives no receipt without an amount or a paid date', () => {
    expect(buildReceipt(buildRegistration({ amountDueCents: null }), '3L', 'Camille')).toBeNull();
    expect(buildReceipt(buildRegistration({ paidAt: null }), '3L', 'Camille')).toBeNull();
  });
});
