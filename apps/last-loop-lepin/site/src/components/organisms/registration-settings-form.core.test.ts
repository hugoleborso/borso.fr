import { MAXIMUM_ORGANISERS, MAXIMUM_STATIONS } from '@domain/registration-limits.core';
import { describe, expect, it } from 'vitest';
import { ApiError } from '../../lib/api-error';
import type { EditionSettingsDto } from '../../lib/race.types';
import {
  describeSettingsForm,
  isOrganiserListFull,
  addOrganiserEmail,
  buildSettingsFormDefaults,
  buildSettingsPayload,
  formatEuroInput,
  listInvalidSettingsFields,
  normaliseIban,
  parseEuroAmount,
  readRefusedSettings,
  type RegistrationSettingsFormValues,
  removeOrganiserEmail,
  SEAT_COUNTER_BOUNDS,
  stepCounter,
  hasInvalidField,
  selectPaymentLabelRoom,
  hasInvalidPrice,
  SETTINGS_TABS,
  type SettingsEditValues,
  takeSavedSettings,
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

const EDITED: SettingsEditValues = {
  ...VALUES,
  seen: buildSettingsFormDefaults(buildSettings()).seen,
};

// @FollowsBlueprint test-pure-unit
describe('buildSettingsFormDefaults', () => {
  it('opens empty fields for the settings an edition does not have yet', () => {
    expect(buildSettingsFormDefaults(buildSettings()).seen).toEqual({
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

  it('refuses more stations or organisers than an edition holds', () => {
    const stations = Array.from({ length: MAXIMUM_STATIONS }, () => PLAGE);
    const organiserEmails = Array.from({ length: MAXIMUM_ORGANISERS }, () => 'a@example.test');
    expect(listInvalidSettingsFields({ ...VALUES, stations, organiserEmails })).toEqual([]);
    expect(
      listInvalidSettingsFields({
        ...VALUES,
        stations: [...stations, PLAGE],
        organiserEmails: [...organiserEmails, 'b@example.test'],
      }),
    ).toEqual(['stations', 'organiserEmails']);
  });

  it('refuses a price above the ceiling', () => {
    expect(listInvalidSettingsFields({ ...VALUES, price: '1000' })).toEqual([]);
    expect(listInvalidSettingsFields({ ...VALUES, price: '1001' })).toEqual(['price']);
    expect(listInvalidSettingsFields({ ...VALUES, relayPrice: '1001' })).toEqual(['relayPrice']);
  });
});

describe('buildSettingsPayload', () => {
  it('sends the opening as an instant, the price in cents and a clean IBAN', () => {
    expect(buildSettingsPayload(EDITED)).toEqual({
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
      },
    });
  });

  it('trims the payee handle and the group link', () => {
    expect(
      buildSettingsPayload({
        ...EDITED,
        weroHandle: ' 06 12 34 56 78 ',
        whatsappUrl: ' https://chat.whatsapp.com/abc ',
      }),
    ).toMatchObject({
      weroHandle: '06 12 34 56 78',
      whatsappUrl: 'https://chat.whatsapp.com/abc',
    });
  });

  it('sends the empty fields as null', () => {
    expect(
      buildSettingsPayload({
        ...EDITED,
        shotgunOpensAt: '',
        price: '',
        relayPrice: '',
        payeeIban: ' ',
        weroHandle: '',
        whatsappUrl: '',
      }),
    ).toMatchObject({
      shotgunOpensAt: null,
      priceCents: null,
      relayPriceCents: null,
      payeeIban: null,
      weroHandle: null,
      whatsappUrl: null,
    });
  });
});

describe('takeSavedSettings', () => {
  it('keeps what was typed, takes the rest from the saved settings, and has now seen them', () => {
    const { seen } = buildSettingsFormDefaults(buildSettings());
    const col = { id: 'col', name: 'Col', distanceMeters: 900 };
    const saved = buildSettings({
      soloSeats: 60,
      relaySeats: 8,
      stations: [col],
      organiserEmails: ['hugo@example.test', 'lou@example.test'],
    });
    const typed = { ...seen, soloSeats: 70, organiserEmails: ['tanguy@example.test'], seen };
    const held = takeSavedSettings(typed, seen, saved);
    expect(held).toEqual({
      ...buildSettingsFormDefaults(saved),
      soloSeats: 70,
      stations: [col],
      organiserEmails: ['lou@example.test', 'tanguy@example.test'],
    });
  });
});

describe('readRefusedSettings', () => {
  it('reads the saved settings a refusal carries, and nothing off any other failure', () => {
    const current = buildSettings({ soloSeats: 60 });
    expect(readRefusedSettings(new ApiError(409, { current }))?.soloSeats).toBe(60);
    expect(readRefusedSettings(new ApiError(400, null))).toBeNull();
    expect(
      readRefusedSettings(Object.assign(new TypeError('Failed to fetch'), { body: { current } })),
    ).toBeNull();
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

describe('removeOrganiserEmail', () => {
  it('drops that address only', () => {
    expect(removeOrganiserEmail(['a@example.test', 'b@example.test'], 'a@example.test')).toEqual([
      'b@example.test',
    ]);
  });
});

describe('selectPaymentLabelRoom', () => {
  it.each([
    [[], 'clear'],
    [['whatsappUrl'], 'clear'],
    [['price', 'relayPrice', 'payeeIban'], 'clear'],
    [['price', 'whatsappUrl'], 'none'],
    [['relayPrice', 'whatsappUrl'], 'none'],
    [['payeeIban', 'whatsappUrl'], 'none'],
  ] as const)('with %s wrong, gives the labels of the payment tab %s room', (wrong, room) => {
    expect(selectPaymentLabelRoom(new Set(wrong))).toBe(room);
  });
});

describe('hasInvalidField', () => {
  it('marks only the tab that holds the invalid field', () => {
    const invalidDate = new Set(['shotgunOpensAt'] as const);
    const invalidIban = new Set(['payeeIban'] as const);
    expect(SETTINGS_TABS.filter((tab) => hasInvalidField(tab, invalidDate))).toEqual(['shotgun']);
    expect(SETTINGS_TABS.filter((tab) => hasInvalidField(tab, invalidIban))).toEqual(['payment']);
    const tooMany = new Set(['stations', 'organiserEmails'] as const);
    expect(SETTINGS_TABS.filter((tab) => hasInvalidField(tab, tooMany))).toEqual([
      'stations',
      'organisers',
    ]);
  });
});

describe('hasInvalidPrice', () => {
  it('covers both prices and nothing else', () => {
    expect(hasInvalidPrice(new Set(['price']))).toBe(true);
    expect(hasInvalidPrice(new Set(['relayPrice']))).toBe(true);
    expect(hasInvalidPrice(new Set(['payeeIban']))).toBe(false);
  });
});

describe('isOrganiserListFull', () => {
  it('is full at the last organiser allowed', () => {
    const emails = Array.from({ length: MAXIMUM_ORGANISERS }, (_, rank) => `o${rank}@example.test`);
    expect(isOrganiserListFull(emails)).toBe(true);
    expect(isOrganiserListFull(emails.slice(1))).toBe(false);
  });
});

describe('describeSettingsForm', () => {
  const AT_REST = { isSaving: false, isRefused: false };

  it('lets a valid form be saved, once at a time', () => {
    expect(describeSettingsForm(VALUES, AT_REST)).toEqual({
      invalidFields: new Set(),
      isTight: false,
      paymentLabelRoom: selectPaymentLabelRoom(new Set()),
      isPriceInvalid: false,
      isIbanInvalid: false,
      isPaymentRowInvalid: false,
      canSave: true,
    });
    expect(describeSettingsForm(VALUES, { ...AT_REST, isSaving: true }).canSave).toBe(false);
  });

  it('makes room for the message of a refusal without holding the save', () => {
    const view = describeSettingsForm(VALUES, { ...AT_REST, isRefused: true });
    expect(view).toMatchObject({ isTight: true, canSave: true });
  });

  it('names the field to mend in the row of the price and the account', () => {
    expect(describeSettingsForm({ ...VALUES, price: 'free' }, AT_REST)).toMatchObject({
      isTight: true,
      isPriceInvalid: true,
      isIbanInvalid: false,
      isPaymentRowInvalid: true,
      canSave: false,
    });
    expect(describeSettingsForm({ ...VALUES, payeeIban: 'FR00' }, AT_REST)).toMatchObject({
      isPriceInvalid: false,
      isIbanInvalid: true,
      isPaymentRowInvalid: true,
    });
  });
});
