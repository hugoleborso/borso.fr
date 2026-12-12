import { makeEdition } from './fixtures';
import { sessionCookieFor, type TestAccount } from './database-utils';
import { didInsertEdition } from '../api/src/edition/edition.repository';
import {
  buildDefaultEditionSettings,
  type EditionSettings,
} from '../api/src/edition/edition-settings.core';
import { seedEditionSettings } from '../api/src/edition/edition-settings.service';
import type { createApp } from '../api/src/app';

export const REGISTRATION_EDITION = 'lepin-2027';
export const SHOTGUN_OPENS_AT = new Date('2027-01-17T11:00:00Z');
export const COMPLETE_PROFILE = {
  birthDate: '1990-04-12',
  emergencyContactName: 'Dominique Roux',
  emergencyContactPhone: '+33 6 12 34 56 78',
  phone: null,
  licenceOrPpsNumber: null,
};

type App = ReturnType<typeof createApp>;

export interface RegistrationEditionOptions {
  readonly soloSeats?: number;
  readonly relaySeats?: number;
  readonly relayTeamSize?: number;
  readonly requiresLicenceOrPps?: boolean;
  readonly shotgunOpensAt?: Date | null;
  readonly stations?: EditionSettings['stations'];
}

// @FollowsBlueprint test-fixtures-object-mother
export async function seedRegistrationEdition(
  options: RegistrationEditionOptions = {},
): Promise<void> {
  await didInsertEdition(
    makeEdition({
      slug: REGISTRATION_EDITION,
      status: 'setup',
      startsAt: new Date('2027-05-01T06:00:00Z'),
      endsAt: new Date('2027-05-01T22:00:00Z'),
    }),
  );
  await seedEditionSettings(
    {
      ...buildDefaultEditionSettings(REGISTRATION_EDITION),
      stations: options.stations ?? [],
      shotgunOpensAt:
        options.shotgunOpensAt === undefined ? SHOTGUN_OPENS_AT : options.shotgunOpensAt,
      soloSeats: options.soloSeats ?? 2,
      relaySeats: options.relaySeats ?? 1,
      relayTeamSize: options.relayTeamSize ?? 4,
      requiresLicenceOrPps: options.requiresLicenceOrPps ?? false,
      priceCents: 4_000,
      relayPriceCents: 10_000,
      payeeIban: 'FR76 3000 6000 0112 3456 7890 189',
      whatsappUrl: 'https://chat.whatsapp.com/lepin',
    },
    SHOTGUN_OPENS_AT,
  );
}

export function testAccount(name: string): TestAccount {
  return { id: `google-sub-${name}`, email: `${name}@example.fr`, displayName: name };
}

// @FollowsBlueprint test-fixtures-object-mother
export async function signInRunner(
  app: App,
  name: string,
  profile: Record<string, unknown> = COMPLETE_PROFILE,
): Promise<string> {
  const cookie = await sessionCookieFor(testAccount(name));
  const answer = await app.request('/api/me/profile', {
    method: 'PUT',
    headers: { 'content-type': 'application/json', cookie },
    body: JSON.stringify(profile),
  });
  if (answer.status !== 200) throw new Error(`profile refused for ${name}: ${answer.status}`);
  return cookie;
}

export async function postJson(app: App, path: string, cookie: string, body: unknown = {}) {
  return app.request(path, {
    method: 'POST',
    headers: { 'content-type': 'application/json', cookie },
    body: JSON.stringify(body),
  });
}
