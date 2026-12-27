import { describe, expect, it } from 'vitest';
import {
  applySettingsChange,
  buildDefaultEditionSettings,
  isShotgunOpen,
  listUnseenSettings,
  projectPublicRegistrationSettings,
  selectRelayPriceCents,
  selectSeatCounts,
  selectSeatsToGive,
} from './edition-settings.core';

const OPENING = new Date('2027-01-17T11:00:00Z');
const SEATS_LEFT = { solo: 12, relay: 1 };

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
    const shown = projectPublicRegistrationSettings(settings, SEATS_LEFT);
    expect(shown.shotgunOpensAt).toBe('2027-01-17T11:00:00.000Z');
    expect(JSON.stringify(shown)).not.toMatch(/FR76|\+33|whatsapp|example\.fr/);
    expect(
      projectPublicRegistrationSettings(buildDefaultEditionSettings('x'), SEATS_LEFT)
        .shotgunOpensAt,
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
      projectPublicRegistrationSettings({ ...settings, relayPriceCents: 10_000 }, SEATS_LEFT),
    ).toMatchObject({ priceCents: 4_000, relayPriceCents: 10_000 });
    expect(projectPublicRegistrationSettings(settings, SEATS_LEFT).relayPriceCents).toBe(4_000);
  });

  it('shows the public the seats left of each kind beside the seat counts', () => {
    expect(
      projectPublicRegistrationSettings(
        { ...buildDefaultEditionSettings('x'), soloSeats: 50, relaySeats: 2 },
        SEATS_LEFT,
      ),
    ).toMatchObject({ soloSeats: 50, relaySeats: 2, soloSeatsLeft: 12, relaySeatsLeft: 1 });
  });

  it('reads the seat counts per kind', () => {
    expect(
      selectSeatCounts({ ...buildDefaultEditionSettings('x'), soloSeats: 3, relaySeats: 2 }),
    ).toEqual({ solo: 3, relay: 2 });
  });

  it('gives the seats of an edition that is kept, and none of a deleted one', () => {
    const settings = { ...buildDefaultEditionSettings('x'), soloSeats: 3, relaySeats: 2 };
    expect(selectSeatsToGive(settings, true)).toEqual({ solo: 3, relay: 2 });
    expect(selectSeatsToGive(settings, false)).toEqual({ solo: 0, relay: 0 });
  });

  it('opens the shotgun at its opening time and not a millisecond before', () => {
    const settings = { ...buildDefaultEditionSettings('x'), shotgunOpensAt: OPENING };
    expect(isShotgunOpen(settings, new Date(OPENING.getTime() - 1))).toBe(false);
    expect(isShotgunOpen(settings, OPENING)).toBe(true);
    expect(isShotgunOpen(buildDefaultEditionSettings('x'), OPENING)).toBe(false);
  });
});

describe('applySettingsChange', () => {
  const SAVED = {
    ...buildDefaultEditionSettings('lepin-2027'),
    shotgunOpensAt: OPENING,
    organiserEmails: ['camille@example.fr'],
    priceCents: 4_000,
  };

  it('keeps every setting the change does not name', () => {
    expect(applySettingsChange(SAVED, {})).toEqual(SAVED);
    expect(applySettingsChange(SAVED, { soloSeats: 60 })).toEqual({ ...SAVED, soloSeats: 60 });
  });

  it('moves the opening, or closes it', () => {
    const moved = applySettingsChange(SAVED, { shotgunOpensAt: '2027-02-01T11:00:00Z' });
    expect(moved.shotgunOpensAt).toEqual(new Date('2027-02-01T11:00:00Z'));
    expect(applySettingsChange(SAVED, { shotgunOpensAt: null }).shotgunOpensAt).toBeNull();
  });

  it('writes each organiser once, in lower case', () => {
    const change = { organiserEmails: ['Louis@Example.fr', 'louis@example.fr'] };
    expect(applySettingsChange(SAVED, change).organiserEmails).toEqual(['louis@example.fr']);
  });

  it('keeps what a relay team pays when only the bib price changes', () => {
    expect(applySettingsChange(SAVED, { priceCents: 5_000 })).toMatchObject({
      priceCents: 5_000,
      relayPriceCents: 4_000,
    });
    expect(
      applySettingsChange(SAVED, { priceCents: 5_000, relayPriceCents: 9_000 }).relayPriceCents,
    ).toBe(9_000);
  });
});

describe('listUnseenSettings', () => {
  const PRICED = { ...buildDefaultEditionSettings('lepin-2027'), priceCents: 4_000 };

  function listUnseen(
    seenRelayPrice: number | null,
    change: { readonly priceCents?: number; readonly relayPriceCents?: number | null },
    stored: { readonly priceCents: number | null; readonly relayPriceCents: number | null },
  ): readonly string[] {
    const existing = { ...PRICED, ...stored };
    const changed = applySettingsChange(existing, change);
    return listUnseenSettings({ relayPriceCents: seenRelayPrice }, changed, existing);
  }

  it('names a relay price another organiser changed to a different one', () => {
    const repriced = { priceCents: 4_000, relayPriceCents: 9_000 };
    expect(listUnseen(10_000, { relayPriceCents: 11_000 }, repriced)).toEqual(['relayPriceCents']);
    expect(listUnseen(10_000, { relayPriceCents: null }, repriced)).toEqual(['relayPriceCents']);
    const emptied = { priceCents: 4_000, relayPriceCents: null };
    expect(listUnseen(10_000, { relayPriceCents: 11_000 }, emptied)).toEqual(['relayPriceCents']);
  });

  it('names no relay price its author saw, as it is stored or as a team pays it', () => {
    const emptied = { priceCents: 4_000, relayPriceCents: null };
    expect(listUnseen(4_000, { relayPriceCents: 11_000 }, emptied)).toEqual([]);
    expect(listUnseen(null, { relayPriceCents: 11_000 }, emptied)).toEqual([]);
  });

  it('names no relay price asked for as it is stored or as a team pays it', () => {
    const emptied = { priceCents: 4_000, relayPriceCents: null };
    expect(listUnseen(9_000, { relayPriceCents: null }, emptied)).toEqual([]);
    expect(listUnseen(9_000, { relayPriceCents: null, priceCents: 5_000 }, emptied)).toEqual([]);
    expect(listUnseen(9_000, { relayPriceCents: 4_000 }, emptied)).toEqual([]);
    const typed = { priceCents: 4_000, relayPriceCents: 4_000 };
    expect(listUnseen(9_000, { relayPriceCents: null }, typed)).toEqual([]);
  });

  it('names every other setting that moved unseen, and none for a page that says nothing seen', () => {
    const changed = applySettingsChange(PRICED, { priceCents: 6_000, soloSeats: 60 });
    expect(listUnseenSettings({ priceCents: 3_000, soloSeats: 40 }, changed, PRICED)).toEqual([
      'priceCents',
      'soloSeats',
    ]);
    expect(listUnseenSettings(undefined, changed, PRICED)).toEqual([]);
  });
});
