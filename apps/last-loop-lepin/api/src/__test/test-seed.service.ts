import { randomUUID } from 'node:crypto';
import { removeSetupEdition } from '../edition/edition-removal.service';
import { buildDefaultEditionSettings } from '../edition/edition-settings.core';
import { seedEditionSettings } from '../edition/edition-settings.service';
import {
  computeSunriseSunset,
  getAllEditions,
  getEditionOrNull,
  seedEdition,
} from '../edition/edition.service';
import type { RaceEdition } from '../edition/edition.types';
import { seedManualDidNotFinish, seedPunch } from '../punch/punch.service';
import { clearEditionRegistrations } from '../registration/admin-registration.service';
import { listRunners, seedRunner } from '../runner/runner.service';
import {
  planRegistrationFixture,
  planSeedFixture,
  type RaceFixtureName,
  type SeedEditionWindow,
  type SeedFixtureName,
} from './test-seed.core';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';

export { answerInvalidInput } from '../helpers/validation/invalid-input.middleware';
export { signInWithoutGoogle } from '../auth/auth.service';

const EDITION_SLUG = 'lepin-2026';
const EDITION_NAME = 'Last Loop Lépin 2026';
const REGISTRATION_EDITION_SLUG = 'lepin-2027';
const REGISTRATION_EDITION_NAME = 'Last Loop Lépin 2027';
const REGISTRATION_SOLO_SEATS = 3;
const REGISTRATION_RELAY_SEATS = 1;
const REGISTRATION_RELAY_TEAM_SIZE = 4;
const REGISTRATION_PRICE_CENTS = 4_000;
const REGISTRATION_RELAY_PRICE_CENTS = 10_000;
const REGISTRATION_PAYEE_IBAN = 'FR76 3000 6000 0112 3456 7890 189';
const REGISTRATION_GROUP_URL = 'https://chat.whatsapp.com/last-loop-lepin-preview';
const REGISTRATION_STATIONS = [
  { id: 'col', name: 'Col du Banchet', distanceMeters: 2_100 },
  { id: 'lac', name: 'Bord du lac', distanceMeters: 4_300 },
];
const LOOP_INTERVAL_MINUTES = 60;

const SAMPLE_RUNNERS: readonly { slug: string; displayName: string; bib: number }[] = [
  { slug: 'alice', displayName: 'Alice', bib: 1 },
  { slug: 'bob', displayName: 'Bob', bib: 2 },
  { slug: 'carla', displayName: 'Carla', bib: 3 },
  { slug: 'dan', displayName: 'Dan', bib: 4 },
];

const SAMPLE_START_LATLNG = { lat: 45.55, lng: 5.78 };
const SAMPLE_GPX = {
  distanceMeters: 5_800,
  elevationGainMeters: 250,
  trackJson: {
    points: [
      { lat: 45.55, lng: 5.78 },
      { lat: 45.555, lng: 5.785 },
      { lat: 45.56, lng: 5.79 },
      { lat: 45.555, lng: 5.795 },
      { lat: 45.55, lng: 5.78 },
    ],
    // eslint-disable-next-line no-magic-numbers -- seed data: one altitude in metres per point above, rising 250 m as elevationGainMeters says
    pointElevations: [450, 530, 700, 610, 450],
  },
  startLatLng: SAMPLE_START_LATLNG,
};

function buildFixtureEdition(
  raceWindow: SeedEditionWindow,
  slug = EDITION_SLUG,
  displayName = EDITION_NAME,
): RaceEdition {
  const { sunriseAt, sunsetAt } = computeSunriseSunset(SAMPLE_START_LATLNG, raceWindow.startsAt);
  return {
    slug,
    displayName,
    startsAt: raceWindow.startsAt,
    endsAt: raceWindow.endsAt,
    sunriseAt,
    sunsetAt,
    intervalMinutes: LOOP_INTERVAL_MINUTES,
    gpx: SAMPLE_GPX,
    status: raceWindow.status,
  };
}

export interface SeedResult {
  readonly fixture: SeedFixtureName;
  readonly editionSlug: string;
  readonly runnerCount: number;
}

async function removeEditions(editions: readonly RaceEdition[]): Promise<void> {
  for (const edition of editions) {
    await seedEdition({ ...edition, status: 'setup' });
    await clearEditionRegistrations(edition.slug);
    await removeSetupEdition(edition.slug);
  }
}

// @FollowsBlueprint service-orchestration
async function applyRaceFixture(fixture: RaceFixtureName, now: Date): Promise<SeedResult> {
  const plan = planSeedFixture(fixture, now);

  await removeEditions(await getAllEditions());
  await seedEdition(buildFixtureEdition(plan.raceWindow));

  for (const sample of SAMPLE_RUNNERS) {
    await seedRunner({
      editionSlug: EDITION_SLUG,
      slug: sample.slug,
      displayName: sample.displayName,
      photoKey: null,
      bib: sample.bib,
    });
  }

  for (const punch of plan.punches) {
    await seedPunch({
      id: randomUUID(),
      editionSlug: EDITION_SLUG,
      runnerSlug: punch.runnerSlug,
      loopIndex: punch.loopIndex,
      finishedAt: punch.finishedAt,
      correctedAt: null,
      voidedAt: null,
      source: 'admin',
      clientLat: null,
      clientLng: null,
      clientAccuracyM: null,
      distanceFromCenterM: null,
      userAgent: null,
      ranByAccountId: null,
    });
  }

  for (const didNotFinish of plan.didNotFinishes) {
    await seedManualDidNotFinish({
      editionSlug: EDITION_SLUG,
      runnerSlug: didNotFinish.runnerSlug,
      outAtLoop: didNotFinish.outAtLoop,
      reason: didNotFinish.reason,
      decidedAt: didNotFinish.decidedAt,
    });
  }

  const runners = await listRunners(EDITION_SLUG);
  return { fixture, editionSlug: EDITION_SLUG, runnerCount: runners.length };
}

async function retireRaceEdition(): Promise<void> {
  const edition = await getEditionOrNull(EDITION_SLUG);
  if (edition !== null) await seedEdition({ ...edition, status: 'finished' });
}

async function applyRegistrationFixture(now: Date): Promise<SeedResult> {
  const plan = planRegistrationFixture(now);
  await retireRaceEdition();
  const editions = await getAllEditions();
  await removeEditions(editions.filter(({ slug }) => slug === REGISTRATION_EDITION_SLUG));
  await seedEdition(
    buildFixtureEdition(plan.raceWindow, REGISTRATION_EDITION_SLUG, REGISTRATION_EDITION_NAME),
  );
  await seedEditionSettings(
    {
      ...buildDefaultEditionSettings(REGISTRATION_EDITION_SLUG),
      shotgunOpensAt: plan.shotgunOpensAt,
      soloSeats: REGISTRATION_SOLO_SEATS,
      relaySeats: REGISTRATION_RELAY_SEATS,
      relayTeamSize: REGISTRATION_RELAY_TEAM_SIZE,
      priceCents: REGISTRATION_PRICE_CENTS,
      relayPriceCents: REGISTRATION_RELAY_PRICE_CENTS,
      payeeIban: REGISTRATION_PAYEE_IBAN,
      whatsappUrl: REGISTRATION_GROUP_URL,
      requiresLicenceOrPps: false,
      stations: REGISTRATION_STATIONS,
    },
    now,
  );
  return { fixture: 'registration-open', editionSlug: REGISTRATION_EDITION_SLUG, runnerCount: 0 };
}

const SEEDER_BY_FIXTURE: Readonly<Record<SeedFixtureName, (now: Date) => Promise<SeedResult>>> = {
  'race-down-to-one-survivor': async (now) => applyRaceFixture('race-down-to-one-survivor', now),
  'race-finished': async (now) => applyRaceFixture('race-finished', now),
  'top-with-dnf-candidates': async (now) => applyRaceFixture('top-with-dnf-candidates', now),
  'registration-open': applyRegistrationFixture,
};

// @FollowsBlueprint core-lookup-table
export async function applySeedFixture(fixture: SeedFixtureName, now: Date): Promise<SeedResult> {
  const seeded = await SEEDER_BY_FIXTURE[fixture](now);
  addWideEventFields({ 'test_seed.fixture': fixture, 'test_seed.runners': seeded.runnerCount });
  return seeded;
}
