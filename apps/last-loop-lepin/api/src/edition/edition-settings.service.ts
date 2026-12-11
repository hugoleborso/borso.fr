import { normaliseEmail } from '../auth/auth.core';
import {
  buildDefaultEditionSettings,
  type EditionSettings,
  projectPublicRegistrationSettings,
  type PublicRegistrationSettings,
} from './edition-settings.core';
import {
  findEditionSettings,
  listEditionSlugsWithOpenedShotgun,
  listEveryOrganiserEmail,
  upsertEditionSettings,
} from './edition-settings.repository';
import type { EditionSettingsInput } from './edition-settings.schema';
import { EditionNotFoundError, getEdition } from './edition.service';

export { answerInvalidInput } from '../helpers/validation/invalid-input.middleware';
export { EditionNotFoundError };
export type { EditionSettings } from './edition-settings.core';
export { isShotgunOpen, selectSeatCounts } from './edition-settings.core';

// @FollowsBlueprint service-read-model
export async function listOrganiserEmails(): Promise<readonly string[]> {
  return listEveryOrganiserEmail();
}

// @FollowsBlueprint service-read-model
export async function getEditionSettings(editionSlug: string): Promise<EditionSettings> {
  return (await findEditionSettings(editionSlug)) ?? buildDefaultEditionSettings(editionSlug);
}

export async function getEditionSettingsOfExistingEdition(
  editionSlug: string,
): Promise<EditionSettings> {
  await getEdition(editionSlug);
  return getEditionSettings(editionSlug);
}

export async function getPublicRegistrationSettings(
  editionSlug: string,
): Promise<PublicRegistrationSettings> {
  return projectPublicRegistrationSettings(await getEditionSettingsOfExistingEdition(editionSlug));
}

// @FollowsBlueprint service-orchestration
export async function replaceEditionSettings(
  editionSlug: string,
  input: EditionSettingsInput,
  updatedByAccountId: string | null,
  now: Date,
): Promise<EditionSettings> {
  await getEdition(editionSlug);
  const settings: EditionSettings = {
    ...input,
    editionSlug,
    organiserEmails: [...new Set(input.organiserEmails.map(normaliseEmail))],
    shotgunOpensAt: input.shotgunOpensAt === null ? null : new Date(input.shotgunOpensAt),
    updatedAt: now,
    updatedByAccountId,
  };
  await upsertEditionSettings({ ...settings, updatedAt: now });
  return settings;
}

export async function listRegisteringEditionSlugs(now: Date): Promise<readonly string[]> {
  return listEditionSlugsWithOpenedShotgun(now);
}

export async function seedEditionSettings(settings: EditionSettings, now: Date): Promise<void> {
  await upsertEditionSettings({ ...settings, updatedAt: now });
}
