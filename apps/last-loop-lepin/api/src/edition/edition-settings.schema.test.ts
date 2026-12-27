import { getTableName } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import {
  editionSettingsInputSchema,
  editionSettingsTable,
  organiserEmailsColumnSchema,
  stationsColumnSchema,
  updateEditionSettingsInputSchema,
} from './edition-settings.schema';

function settingsInput(overrides: Record<string, unknown> = {}): unknown {
  return {
    organiserEmails: ['camille@example.fr'],
    shotgunOpensAt: '2027-01-17T12:00:00+01:00',
    soloSeats: 50,
    relaySeats: 5,
    relayTeamSize: 4,
    priceCents: 4_000,
    relayPriceCents: 10_000,
    payeeIban: 'fr76 3000 6000 0112 3456 7890 189',
    weroHandle: '+33 6 12 34 56 78',
    whatsappUrl: 'https://chat.whatsapp.com/ABCDEF',
    requiresLicenceOrPps: false,
    stations: [
      { id: 's1', name: 'Col', distanceMeters: 1_200 },
      { id: 's2', name: 'Lac', distanceMeters: 3_400 },
    ],
    ...overrides,
  };
}

describe('edition-settings.schema', () => {
  it('names the edition_settings table', () => {
    expect(getTableName(editionSettingsTable)).toBe('edition_settings');
  });

  it('reads the organiser emails column as a list of addresses', () => {
    expect(organiserEmailsColumnSchema.parse(['camille@example.fr'])).toEqual([
      'camille@example.fr',
    ]);
    expect(organiserEmailsColumnSchema.safeParse('camille@example.fr').success).toBe(false);
  });

  it('reads the stations column as a list of named points along the loop', () => {
    expect(stationsColumnSchema.parse([{ id: 's1', name: 'Col', distanceMeters: 1 }])).toHaveLength(
      1,
    );
    expect(
      stationsColumnSchema.safeParse([{ id: 'S 1', name: 'Col', distanceMeters: 1 }]).success,
    ).toBe(false);
  });

  it('accepts a full settings form and writes the IBAN in capitals', () => {
    const settings = editionSettingsInputSchema.parse(settingsInput());
    expect(settings.payeeIban).toBe('FR76 3000 6000 0112 3456 7890 189');
  });

  it('accepts every optional detail left empty', () => {
    const emptyDetails = editionSettingsInputSchema.safeParse(
      settingsInput({
        shotgunOpensAt: null,
        priceCents: null,
        relayPriceCents: null,
        payeeIban: null,
        weroHandle: null,
        whatsappUrl: null,
        stations: [],
      }),
    );
    expect(emptyDetails.success).toBe(true);
  });

  it('refuses two stations with one id, a team of one, a plain-http link and a malformed IBAN', () => {
    expect(
      editionSettingsInputSchema.safeParse(
        settingsInput({
          stations: [
            { id: 's1', name: 'Col', distanceMeters: 1 },
            { id: 's1', name: 'Lac', distanceMeters: 2 },
          ],
        }),
      ).success,
    ).toBe(false);
    expect(editionSettingsInputSchema.safeParse(settingsInput({ relayTeamSize: 1 })).success).toBe(
      false,
    );
    expect(
      editionSettingsInputSchema.safeParse(
        settingsInput({ whatsappUrl: 'http://chat.whatsapp.com/A' }),
      ).success,
    ).toBe(false);
    expect(editionSettingsInputSchema.safeParse(settingsInput({ payeeIban: '1234' })).success).toBe(
      false,
    );
  });

  it('asks for the relay team price in whole cents, within the bib price bounds', () => {
    for (const relayPriceCents of [undefined, -1, 100_001, 40.5]) {
      expect(editionSettingsInputSchema.safeParse(settingsInput({ relayPriceCents })).success).toBe(
        false,
      );
    }
    expect(editionSettingsInputSchema.parse(settingsInput()).relayPriceCents).toBe(10_000);
  });

  it('refuses a change that does not say what its author saw', () => {
    const { data } = editionSettingsInputSchema.safeParse(settingsInput());
    expect(updateEditionSettingsInputSchema.safeParse(data).success).toBe(false);
    expect(updateEditionSettingsInputSchema.safeParse({ ...data, seen: data }).success).toBe(true);
  });
});
