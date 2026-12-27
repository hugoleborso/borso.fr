import { MAXIMUM_ORGANISERS } from '@domain/registration-limits.core';
import { describe, expect, it } from 'vitest';
import type { EditionSettingsDto } from '../../lib/race.types';
import { readStoredValues } from '../../lib/stored-values.utils';
import {
  addOrganiserEmail,
  buildSettingsFormDefaults,
  buildSettingsPayload,
  formatEuroInput,
  listInvalidSettingsFields,
  normaliseIban,
  parseEuroAmount,
  type RegistrationSettingsFormValues,
  removeOrganiserEmail,
  SEAT_COUNTER_BOUNDS,
  selectOrganiserRefusalKey,
  stepCounter,
  STORED_SETTINGS_FIELDS,
  hasInvalidField,
  hasInvalidPrice,
  SETTINGS_TABS,
} from './registration-settings-form.core';

const PLAGE = { id: 'plage', name: 'Plage', distanceMeters: 2_100 };

function buildSettings(overrides: Partial<EditionSettingsDto> = {}): EditionSettingsDto {
  return {
    editionSlug: 'lepin-2027',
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
    organiserEmails: ['hugo@example.test'],
    stations: [PLAGE],
    ...overrides,
  };
}

const VALUES: RegistrationSettingsFormValues = {
  shotgunOpensAt: '2027-01-17T12:00',
  soloSeats: 50,
  relaySeats: 6,
  relayTeamSize: 4,
  price: '40',
  relayPrice: '100',
  payeeIban: 'fr76 3000  6000 0112 3456 7890 189',
  weroHandle: '06 12 34 56 78',
  whatsappUrl: 'https://chat.whatsapp.com/abc',
  requiresLicenceOrPps: true,
  organiserEmails: ['hugo@example.test'],
  stations: [PLAGE],
};

// @FollowsBlueprint test-pure-unit
describe('buildSettingsFormDefaults', () => {
  it('opens empty fields for the settings an edition does not have yet', () => {
    expect(buildSettingsFormDefaults(buildSettings())).toEqual({
      shotgunOpensAt: '',
      soloSeats: 50,
      relaySeats: 0,
      relayTeamSize: 4,
      price: '',
      relayPrice: '',
      payeeIban: '',
      weroHandle: '',
      whatsappUrl: '',
      requiresLicenceOrPps: false,
      organiserEmails: ['hugo@example.test'],
      stations: [PLAGE],
    });
  });

  it('shows the stored opening in local time and the price in euros', () => {
    const defaults = buildSettingsFormDefaults(
      buildSettings({
        shotgunOpensAt: new Date('2027-01-17T12:00').toISOString(),
        priceCents: 4_050,
        relayPriceCents: 10_000,
        payeeIban: 'FR76 3000',
        weroHandle: '0612',
        whatsappUrl: 'https://chat.whatsapp.com/abc',
      }),
    );
    expect(defaults).toMatchObject({
      shotgunOpensAt: '2027-01-17T12:00',
      price: '40,50',
      relayPrice: '100',
      payeeIban: 'FR76 3000',
      weroHandle: '0612',
      whatsappUrl: 'https://chat.whatsapp.com/abc',
    });
  });

  it('shows the bib price as the relay team price of an edition saved before it had one', () => {
    expect(buildSettingsFormDefaults(buildSettings({ priceCents: 4_000 })).relayPrice).toBe('40');
  });
});

describe('formatEuroInput', () => {
  it('writes a round amount without cents', () => {
    expect(formatEuroInput(4_000)).toBe('40');
    expect(formatEuroInput(4_005)).toBe('40,05');
  });
});

describe('parseEuroAmount', () => {
  it('reads a comma or a dot and gives cents', () => {
    expect(parseEuroAmount('40')).toBe(4_000);
    expect(parseEuroAmount(' 40,5 ')).toBe(4_050);
    expect(parseEuroAmount('40.05')).toBe(4_005);
  });

  it('refuses what is not an amount', () => {
    expect(parseEuroAmount('')).toBeNull();
    expect(parseEuroAmount('40 €')).toBeNull();
    expect(parseEuroAmount('4,005')).toBeNull();
  });
});

describe('normaliseIban', () => {
  it('upper-cases and keeps single spaces', () => {
    expect(normaliseIban(' fr76  3000 ')).toBe('FR76 3000');
  });
});

describe('listInvalidSettingsFields', () => {
  it('accepts a complete form and an empty optional one', () => {
    expect(listInvalidSettingsFields(VALUES)).toEqual([]);
    expect(
      listInvalidSettingsFields({
        ...VALUES,
        shotgunOpensAt: '',
        price: '',
        relayPrice: '',
        payeeIban: '',
        whatsappUrl: '',
      }),
    ).toEqual([]);
  });

  it('reads a field holding only spaces as empty, and a link padded with spaces as the link', () => {
    expect(
      listInvalidSettingsFields({
        ...VALUES,
        price: ' ',
        relayPrice: ' ',
        payeeIban: ' ',
        whatsappUrl: ' https://chat.whatsapp.com/abc ',
      }),
    ).toEqual([]);
    expect(listInvalidSettingsFields({ ...VALUES, whatsappUrl: '  ' })).toEqual([]);
  });

  it('names each field it cannot send', () => {
    expect(
      listInvalidSettingsFields({
        ...VALUES,
        shotgunOpensAt: 'tomorrow',
        price: 'free',
        relayPrice: 'free',
        payeeIban: 'not an iban',
        whatsappUrl: 'http://chat.whatsapp.com/abc',
      }),
    ).toEqual(['shotgunOpensAt', 'price', 'relayPrice', 'payeeIban', 'whatsappUrl']);
  });

  it('refuses a price above the ceiling', () => {
    expect(listInvalidSettingsFields({ ...VALUES, price: '1000' })).toEqual([]);
    expect(listInvalidSettingsFields({ ...VALUES, price: '1001' })).toEqual(['price']);
    expect(listInvalidSettingsFields({ ...VALUES, relayPrice: '1001' })).toEqual(['relayPrice']);
  });
});

describe('buildSettingsPayload', () => {
  const SAVED = buildSettings({
    shotgunOpensAt: new Date('2027-01-17T12:00').toISOString(),
    relaySeats: 6,
    priceCents: 4_000,
    relayPriceCents: 10_000,
    payeeIban: 'FR76 3000 6000 0112 3456 7890 189',
    weroHandle: '06 12 34 56 78',
    whatsappUrl: 'https://chat.whatsapp.com/abc',
    requiresLicenceOrPps: true,
  });

  it('sends the opening as an instant, the price in cents and a clean IBAN', () => {
    const seen = buildSettings({
      soloSeats: 0,
      relayTeamSize: 2,
      organiserEmails: [],
      stations: [],
    });
    expect(buildSettingsPayload({ seen, edited: VALUES })).toEqual({
      shotgunOpensAt: new Date('2027-01-17T12:00').toISOString(),
      soloSeats: 50,
      relaySeats: 6,
      relayTeamSize: 4,
      priceCents: 4_000,
      relayPriceCents: 10_000,
      payeeIban: 'FR76 3000 6000 0112 3456 7890 189',
      weroHandle: '06 12 34 56 78',
      whatsappUrl: 'https://chat.whatsapp.com/abc',
      requiresLicenceOrPps: true,
      organiserEmails: ['hugo@example.test'],
      stations: [PLAGE],
      seen: {
        shotgunOpensAt: null,
        soloSeats: 0,
        relaySeats: 0,
        relayTeamSize: 2,
        priceCents: null,
        relayPriceCents: null,
        payeeIban: null,
        weroHandle: null,
        whatsappUrl: null,
        requiresLicenceOrPps: false,
        organiserEmails: [],
        stations: [],
      },
    });
  });

  it('trims the payee handle and the group link', () => {
    const edited = {
      ...VALUES,
      weroHandle: ' 07 12 34 56 78 ',
      whatsappUrl: ' https://chat.whatsapp.com/xyz ',
    };
    expect(buildSettingsPayload({ seen: SAVED, edited })).toEqual({
      weroHandle: '07 12 34 56 78',
      whatsappUrl: 'https://chat.whatsapp.com/xyz',
      seen: { weroHandle: SAVED.weroHandle, whatsappUrl: SAVED.whatsappUrl },
    });
  });

  it('sends the emptied fields as null', () => {
    const edited = {
      ...VALUES,
      shotgunOpensAt: '',
      price: '',
      relayPrice: '',
      payeeIban: ' ',
      weroHandle: '',
      whatsappUrl: '',
    };
    expect(buildSettingsPayload({ seen: SAVED, edited })).toMatchObject({
      shotgunOpensAt: null,
      priceCents: null,
      relayPriceCents: null,
      payeeIban: null,
      weroHandle: null,
      whatsappUrl: null,
    });
  });

  it('sends nothing its author did not change', () => {
    expect(buildSettingsPayload({ seen: SAVED, edited: VALUES })).toEqual({ seen: {} });
  });

  it('names the relay price its author saw, which is the bib price while none is set', () => {
    const seen = buildSettings({ priceCents: 4_000 });
    const edited = { ...buildSettingsFormDefaults(seen), relayPrice: '100' };
    expect(buildSettingsPayload({ seen, edited })).toEqual({
      relayPriceCents: 10_000,
      seen: { relayPriceCents: 4_000 },
    });
  });
});

describe('STORED_SETTINGS_FIELDS', () => {
  const FIELDS = STORED_SETTINGS_FIELDS.map(({ field }) => field);

  it('says in words the stored value of each setting a change can be refused for', () => {
    const settings = buildSettings({
      shotgunOpensAt: new Date('2027-01-17T12:00').toISOString(),
      relaySeats: 6,
      priceCents: 4_000,
      relayPriceCents: 10_050,
      payeeIban: 'FR76',
      weroHandle: '06',
      whatsappUrl: 'https://chat.whatsapp.com/abc',
      stations: [PLAGE, { ...PLAGE, id: 'col', name: 'Col' }],
      organiserEmails: ['a@example.test', 'b@example.test'],
    });
    expect(readStoredValues(STORED_SETTINGS_FIELDS, FIELDS, settings, 'fr')).toEqual([
      { labelKey: 'admin.config.shotgun-opens-at', value: '17/01/2027 12:00' },
      { labelKey: 'admin.config.solo-seats', value: '50' },
      { labelKey: 'admin.config.relay-seats', value: '6' },
      { labelKey: 'admin.config.relay-team-size', value: '4' },
      { labelKey: 'admin.config.price', value: '40' },
      { labelKey: 'admin.config.relay-price', value: '100,50' },
      { labelKey: 'admin.config.iban', value: 'FR76' },
      { labelKey: 'admin.config.wero', value: '06' },
      { labelKey: 'admin.config.whatsapp', value: 'https://chat.whatsap…' },
      { labelKey: 'admin.config.stations', value: 'Plage, Col' },
      { labelKey: 'admin.config.organisers', value: 'a@example.test, b@ex…' },
    ]);
  });

  it('writes the opening as its field does in English', () => {
    const settings = buildSettings({
      shotgunOpensAt: new Date(2027, 0, 17, 18, 30).toISOString(),
    });
    expect(readStoredValues(STORED_SETTINGS_FIELDS, ['shotgunOpensAt'], settings, 'en')).toEqual([
      { labelKey: 'admin.config.shotgun-opens-at', value: '17/01/2027, 18:30' },
    ]);
  });

  it('names a field for every setting, but the switch, which has no third value', () => {
    const { editionSlug: _slug, requiresLicenceOrPps: _switch, ...conflicting } = buildSettings();
    expect(FIELDS.toSorted()).toEqual(Object.keys(conflicting).toSorted());
  });

  it('shows an opening that was removed as empty', () => {
    expect(
      readStoredValues(STORED_SETTINGS_FIELDS, ['shotgunOpensAt'], buildSettings(), 'fr'),
    ).toEqual([{ labelKey: 'admin.config.shotgun-opens-at', value: '—' }]);
  });
});

describe('stepCounter', () => {
  it('moves by the step inside the bounds', () => {
    expect(stepCounter(50, 1, SEAT_COUNTER_BOUNDS.soloSeats)).toBe(51);
    expect(stepCounter(0, -1, SEAT_COUNTER_BOUNDS.relaySeats)).toBe(0);
    expect(stepCounter(8, 1, SEAT_COUNTER_BOUNDS.relayTeamSize)).toBe(8);
    expect(stepCounter(2, -1, SEAT_COUNTER_BOUNDS.relayTeamSize)).toBe(2);
  });
});

describe('addOrganiserEmail', () => {
  it('adds a new address in lower case', () => {
    expect(addOrganiserEmail(['hugo@example.test'], ' Tanguy@Example.test ')).toEqual([
      'hugo@example.test',
      'tanguy@example.test',
    ]);
  });

  it('refuses a malformed or duplicate address', () => {
    expect(addOrganiserEmail([], 'tanguy')).toBeNull();
    expect(addOrganiserEmail(['hugo@example.test'], 'HUGO@example.test')).toBeNull();
  });
});

describe('a list of organisers at its bound', () => {
  const lastFree = Array.from(
    { length: MAXIMUM_ORGANISERS - 1 },
    (_, index) => `orga-${index}@example.test`,
  );
  const full = [...lastFree, 'orga-last@example.test'];

  it('takes the last organiser and refuses the next one, naming the bound as the reason', () => {
    expect(addOrganiserEmail(lastFree, 'hugo@example.test')).toHaveLength(MAXIMUM_ORGANISERS);
    expect(selectOrganiserRefusalKey(lastFree)).toBe('admin.config.organiser-invalid');
    expect(addOrganiserEmail(full, 'hugo@example.test')).toBeNull();
    expect(selectOrganiserRefusalKey(full)).toBe('admin.config.organisers-full');
  });
});

describe('removeOrganiserEmail', () => {
  it('drops that address only', () => {
    expect(removeOrganiserEmail(['a@example.test', 'b@example.test'], 'a@example.test')).toEqual([
      'b@example.test',
    ]);
  });
});

describe('hasInvalidField', () => {
  it('marks only the tab that holds the invalid field', () => {
    const invalidDate = new Set(['shotgunOpensAt'] as const);
    const invalidIban = new Set(['payeeIban'] as const);
    expect(SETTINGS_TABS.filter((tab) => hasInvalidField(tab, invalidDate))).toEqual(['shotgun']);
    expect(SETTINGS_TABS.filter((tab) => hasInvalidField(tab, invalidIban))).toEqual(['payment']);
  });
});

describe('hasInvalidPrice', () => {
  it('covers both prices and nothing else', () => {
    expect(hasInvalidPrice(new Set(['price']))).toBe(true);
    expect(hasInvalidPrice(new Set(['relayPrice']))).toBe(true);
    expect(hasInvalidPrice(new Set(['payeeIban']))).toBe(false);
  });
});
