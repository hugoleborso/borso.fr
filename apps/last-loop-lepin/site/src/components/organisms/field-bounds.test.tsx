// @vitest-environment jsdom
import {
  MAXIMUM_EDITION_NAME_LENGTH,
  MAXIMUM_EDITION_SLUG_LENGTH,
} from '@domain/edition-limits.core';
import {
  MAXIMUM_CONTACT_NAME_LENGTH,
  MAXIMUM_LICENCE_LENGTH,
  MAXIMUM_ORGANISERS,
  MAXIMUM_STATION_NAME_LENGTH,
  MAXIMUM_STATIONS,
  MAXIMUM_TEAM_NAME_LENGTH,
  MAXIMUM_WERO_HANDLE_LENGTH,
  MAXIMUM_URL_LENGTH,
} from '@domain/registration-limits.core';
import { MAXIMUM_RUNNER_NAME_LENGTH } from '@domain/runner-limits.core';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import english from '../../i18n/en.json';
import { i18next } from '../../i18n/i18n';
import type {
  EditionSettingsDto,
  PublicRegistrationSettingsDto,
  RaceEditionDto,
} from '../../lib/race.types';
import { CreateEditionForm } from './CreateEditionForm';
import { EditionEditForm } from './EditionEditForm';
import { RegistrationSettingsForm } from './RegistrationSettingsForm';
import { RunnerAdminPanel } from './RunnerAdminPanel';
import { RunnerProfileForm } from './RunnerProfileForm';
import { ShotgunForm } from './ShotgunForm';

const EDITION: RaceEditionDto = {
  slug: 'lepin-2027',
  displayName: 'Lépin 2027',
  startsAt: '2027-05-15T04:00:00.000Z',
  endsAt: '2027-05-15T20:00:00.000Z',
  sunriseAt: '2027-05-15T04:05:00.000Z',
  sunsetAt: '2027-05-15T19:00:00.000Z',
  intervalMinutes: 60,
  status: 'setup',
  gpx: {
    distanceMeters: 5_800,
    elevationGainMeters: 250,
    trackJson: { points: [] },
    startLatLng: { lat: 45.55, lng: 5.78 },
  },
};

const PUBLIC_SETTINGS: PublicRegistrationSettingsDto = {
  editionSlug: 'lepin-2027',
  shotgunOpensAt: '2027-01-17T11:00:00.000Z',
  soloSeats: 50,
  relaySeats: 10,
  soloSeatsLeft: 50,
  relaySeatsLeft: 10,
  relayTeamSize: 4,
  priceCents: 4_000,
  relayPriceCents: 10_000,
  requiresLicenceOrPps: true,
  stations: [],
};

const SETTINGS: EditionSettingsDto = {
  ...PUBLIC_SETTINGS,
  payeeIban: null,
  weroHandle: null,
  whatsappUrl: null,
  organiserEmails: [],
};

const CREATE_FORM = (
  <CreateEditionForm
    currentEdition={null}
    titleKey="admin.setup.create-title"
    now={new Date('2027-01-01T00:00:00Z')}
  />
);
const EDIT_FORM = <EditionEditForm edition={EDITION} />;
const RUNNER_FORM = <RunnerAdminPanel edition={EDITION} />;
const SETTINGS_FORM = (
  <RegistrationSettingsForm settings={SETTINGS} locale="en" signedInEmail="orga@example.test" />
);
const PROFILE_FORM = <RunnerProfileForm profile={null} requiresLicenceOrPps nextPath="/" />;
const TEAM_CLICK_FORM = (
  <ShotgunForm
    editionSlug="lepin-2027"
    settings={PUBLIC_SETTINGS}
    profile={null}
    waiverVersion="1"
    isOpen
    isSignedIn={false}
    card={null}
    choice={{ kind: 'relay', teamName: '' }}
    onChoiceChange={() => null}
  />
);

const { setup, config, runners } = english.admin;

// @FollowsBlueprint test-component-render
describe('a value past its bound', () => {
  beforeAll(async () => {
    await i18next.changeLanguage('en');
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it.each<[string, ReactNode, string | null, string, number]>([
    ['slug of a new edition', CREATE_FORM, null, setup.slug, MAXIMUM_EDITION_SLUG_LENGTH],
    ['name of a new edition', CREATE_FORM, null, setup.name, MAXIMUM_EDITION_NAME_LENGTH],
    ['name of an edition', EDIT_FORM, null, setup.name, MAXIMUM_EDITION_NAME_LENGTH],
    ['name of a runner', RUNNER_FORM, runners.add, runners.name, MAXIMUM_RUNNER_NAME_LENGTH],
    [
      'Wero handle',
      SETTINGS_FORM,
      english.payment.eyebrow,
      config.wero,
      MAXIMUM_WERO_HANDLE_LENGTH,
    ],
    ['WhatsApp link', SETTINGS_FORM, english.payment.eyebrow, config.whatsapp, MAXIMUM_URL_LENGTH],
    [
      'name of a station',
      SETTINGS_FORM,
      config.stations,
      config['station-name'],
      MAXIMUM_STATION_NAME_LENGTH,
    ],
    [
      'name of an emergency contact',
      PROFILE_FORM,
      null,
      english.profile['emergency-name'],
      MAXIMUM_CONTACT_NAME_LENGTH,
    ],
    ['licence', PROFILE_FORM, null, english.profile['licence-or-pps'], MAXIMUM_LICENCE_LENGTH],
    [
      'name of a relay team',
      TEAM_CLICK_FORM,
      null,
      english.shotgun['team-name'],
      MAXIMUM_TEAM_NAME_LENGTH,
    ],
  ])('cannot be typed as the %s', async (_name, form, opening, label, bound) => {
    vi.stubGlobal('fetch', async () => Response.json({ runners: [] }));
    render(<QueryClientProvider client={new QueryClient()}>{form}</QueryClientProvider>);
    if (opening !== null) await userEvent.click(screen.getByText(opening));
    expect(screen.getByLabelText<HTMLInputElement>(label).maxLength).toBe(bound);
  });
});

describe('a list at its bound', () => {
  afterEach(() => {
    cleanup();
  });

  const stations = Array.from({ length: MAXIMUM_STATIONS }, (_, index) => ({
    id: `poste-${index}`,
    name: `Poste ${index}`,
    distanceMeters: index,
  }));
  const organiserEmails = Array.from(
    { length: MAXIMUM_ORGANISERS },
    (_, index) => `orga-${index}@example.test`,
  );

  it.each([
    {
      list: 'stations',
      locale: 'en',
      tab: 'stations',
      drafts: { 'station-name': 'Pont', 'station-kilometres': '2' },
      add: 'add-station',
      sentence: '30 stations at most. Remove one first.',
      removal: 'Remove Poste 0',
    },
    {
      list: 'stations',
      locale: 'fr',
      tab: 'stations',
      drafts: { 'station-name': 'Pont', 'station-kilometres': '2' },
      add: 'add-station',
      sentence: "30 postes au maximum. Retires-en un d'abord.",
      removal: 'Retirer Poste 0',
    },
    {
      list: 'organisers',
      locale: 'en',
      tab: 'organisers-tab',
      drafts: { 'organiser-email': 'hugo@example.test' },
      add: 'add-organiser',
      sentence: '30 organisers at most. Remove one first.',
      removal: 'Remove orga-0@example.test',
    },
    {
      list: 'organisers',
      locale: 'fr',
      tab: 'organisers-tab',
      drafts: { 'organiser-email': 'hugo@example.test' },
      add: 'add-organiser',
      sentence: "30 organisateurs au maximum. Retires-en un d'abord.",
      removal: 'Retirer orga-0@example.test',
    },
  ] as const)(
    'says in $locale why one more is refused among the $list and keeps what was typed, until one is removed',
    async ({ locale, tab, drafts, add, sentence, removal }) => {
      await i18next.changeLanguage(locale);
      render(
        <QueryClientProvider client={new QueryClient()}>
          <RegistrationSettingsForm
            settings={{ ...SETTINGS, stations, organiserEmails }}
            locale={locale}
            signedInEmail="orga@example.test"
          />
        </QueryClientProvider>,
      );
      await userEvent.click(screen.getByText(i18next.t(`admin.config.${tab}`)));
      for (const [label, typed] of Object.entries(drafts)) {
        const field = document.querySelector<HTMLInputElement>(`#${label}`);
        if (field !== null) await userEvent.type(field, typed);
      }
      await userEvent.click(screen.getByText(i18next.t(`admin.config.${add}`)));
      expect(screen.getByText(sentence)).toBeDefined();
      expect(
        Object.keys(drafts).map(
          (label) => document.querySelector<HTMLInputElement>(`#${label}`)?.value,
        ),
      ).toEqual(Object.values(drafts));
      await userEvent.click(screen.getByLabelText(removal));
      expect(screen.queryByText(sentence)).toBeNull();
    },
  );
});
