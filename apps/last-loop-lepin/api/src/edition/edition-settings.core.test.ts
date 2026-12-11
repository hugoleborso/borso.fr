import { describe, expect, it } from 'vitest';
import {
  buildDefaultEditionSettings,
  isShotgunOpen,
  projectPublicRegistrationSettings,
  selectRelayPriceCents,
  selectSeatCounts,
} from './edition-settings.core';

const OPENING = new Date('2027-01-17T11:00:00Z');

// @FollowsBlueprint test-pure-unit
describe('edition settings', () => {
  it('starts an edition with 50 solo seats, no relay seat, teams of 4 and the shotgun closed', () => {
    expect(buildDefaultEditionSettings('lepin-2027')).toEqual({
      editionSlug: 'lepin-2027',
      organiserEmails: [],
      shotgunOpensAt: null,
      soloSeats: 50,
      relaySeats: 0,
      relayTeamSize: 4,
      priceCents: null,
      relayPriceCents: null,
      payeeIban: null,
      weroHandle: null,
      whatsappUrl: null,
      requiresLicenceOrPps: false,
      stations: [],
      updatedAt: null,
      updatedByAccountId: null,
    });
  });

  it('shows the public what it needs and never the payee details, the group link or the organisers', () => {
    const settings = {
      ...buildDefaultEditionSettings('lepin-2027'),
      shotgunOpensAt: OPENING,
      payeeIban: 'FR76 3000',
      weroHandle: '+33 6',
      whatsappUrl: 'https://chat.whatsapp.com/A',
      organiserEmails: ['a@example.fr'],
    };
    const shown = projectPublicRegistrationSettings(settings);
    expect(shown.shotgunOpensAt).toBe('2027-01-17T11:00:00.000Z');
    expect(JSON.stringify(shown)).not.toMatch(/FR76|\+33|whatsapp|example\.fr/);
    expect(
      projectPublicRegistrationSettings(buildDefaultEditionSettings('x')).shotgunOpensAt,
    ).toBeNull();
  });

  it('charges a relay team its own price, and the bib price while none is set', () => {
    const settings = { ...buildDefaultEditionSettings('x'), priceCents: 4_000 };
    expect(selectRelayPriceCents({ ...settings, relayPriceCents: 10_000 })).toBe(10_000);
    expect(selectRelayPriceCents({ ...settings, relayPriceCents: 0 })).toBe(0);
    expect(selectRelayPriceCents(settings)).toBe(4_000);
    expect(selectRelayPriceCents(buildDefaultEditionSettings('x'))).toBeNull();
  });

  it('shows the public the relay team price, or the bib price while none is set', () => {
    const settings = { ...buildDefaultEditionSettings('x'), priceCents: 4_000 };
    expect(
      projectPublicRegistrationSettings({ ...settings, relayPriceCents: 10_000 }),
    ).toMatchObject({ priceCents: 4_000, relayPriceCents: 10_000 });
    expect(projectPublicRegistrationSettings(settings).relayPriceCents).toBe(4_000);
  });

  it('reads the seat counts per kind', () => {
    expect(
      selectSeatCounts({ ...buildDefaultEditionSettings('x'), soloSeats: 3, relaySeats: 2 }),
    ).toEqual({ solo: 3, relay: 2 });
  });

  it('opens the shotgun at its opening time and not a millisecond before', () => {
    const settings = { ...buildDefaultEditionSettings('x'), shotgunOpensAt: OPENING };
    expect(isShotgunOpen(settings, new Date(OPENING.getTime() - 1))).toBe(false);
    expect(isShotgunOpen(settings, OPENING)).toBe(true);
    expect(isShotgunOpen(buildDefaultEditionSettings('x'), OPENING)).toBe(false);
  });
});
