import { describe, expect, it } from 'vitest';
import {
  hasDistinctStationIds,
  buildDefaultEditionSettings,
  isShotgunOpen,
  mergeEditionSettings,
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

describe('mergeEditionSettings', () => {
  const saved = {
    ...buildDefaultEditionSettings('lepin-2027'),
    priceCents: 4_000,
    updatedAt: OPENING,
  };
  const { stations, organiserEmails, ...unpriced } = buildDefaultEditionSettings('lepin-2027');
  const withPrices = (priceCents: number | null, relayPriceCents: number | null) => ({
    fields: { ...unpriced, priceCents, relayPriceCents },
    stations,
    organiserEmails,
  });

  it('keeps the relay team price a form showed when the bib price it came from changes', () => {
    const { merged, conflicts } = mergeEditionSettings(
      withPrices(4_000, 4_000),
      withPrices(5_000, 4_000),
      saved,
    );
    expect(merged).toMatchObject({ priceCents: 5_000, relayPriceCents: 4_000 });
    expect(conflicts).toEqual([]);
  });

  it('keeps a first relay team price beside a first bib price set by another organiser', () => {
    const { merged, conflicts } = mergeEditionSettings(
      withPrices(null, null),
      withPrices(null, 10_000),
      saved,
    );
    expect(merged).toMatchObject({ priceCents: 4_000, relayPriceCents: 10_000 });
    expect(conflicts).toEqual([]);
  });

  it('takes a relay team price two organisers both emptied', () => {
    const { merged, conflicts } = mergeEditionSettings(
      withPrices(4_000, 9_000),
      withPrices(4_000, null),
      { ...saved, relayPriceCents: null },
    );
    expect(merged).toMatchObject({ priceCents: 4_000, relayPriceCents: null });
    expect(conflicts).toEqual([]);
  });

  it('refuses to empty a relay team price another organiser changed', () => {
    const { conflicts } = mergeEditionSettings(withPrices(4_000, 9_000), withPrices(4_000, null), {
      ...saved,
      relayPriceCents: 10_000,
    });
    expect(conflicts).toEqual([{ part: 'relayPriceCents', stationName: null }]);
  });

  it('names the relay team price both changed, and leaves the edition its own', () => {
    const { merged, conflicts } = mergeEditionSettings(
      withPrices(4_000, 4_000),
      withPrices(4_000, 9_000),
      { ...saved, relayPriceCents: 10_000 },
    );
    expect(conflicts).toEqual([{ part: 'relayPriceCents', stationName: null }]);
    expect(merged.editionSlug).toBe('lepin-2027');
  });
});

describe('hasDistinctStationIds', () => {
  it('tells stations that share an identifier from stations that do not', () => {
    expect(hasDistinctStationIds([{ id: 'plage' }, { id: 'eglise' }])).toBe(true);
    expect(hasDistinctStationIds([{ id: 'plage' }, { id: 'plage' }])).toBe(false);
  });
});
