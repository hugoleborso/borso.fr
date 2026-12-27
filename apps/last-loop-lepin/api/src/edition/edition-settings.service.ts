import { normaliseEmail } from '../auth/auth.core';
import { handOverSeatsWithoutFailing, settleSeats } from '../registration/seat-handover.service';
import {
  buildDefaultEditionSettings,
  type ChangedPart,
  type EditionSettings,
  type EditionSettingsParts,
  mergeEditionSettings,
} from './edition-settings.core';
import {
  findEditionSettings,
  findEditionSettingsWithin,
  listEditionSlugsWithOpenedShotgun,
  listEveryOrganiserEmail,
  upsertEditionSettings,
  upsertEditionSettingsWithin,
} from './edition-settings.repository';
import type { EditionSettingsInput, UpdateEditionSettingsInput } from './edition-settings.schema';
import { runInOneTransaction } from './edition.repository';
import { EditionNotFoundError, getEdition, lockEdition } from './edition.service';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';

export { EDITION_PART_CHANGED_ERROR } from '@domain/edition-merge.core';
export { answerInvalidInput } from '../helpers/validation/invalid-input.middleware';
export { EditionNotFoundError };
export type { EditionSettings } from './edition-settings.core';
export { isShotgunOpen, selectSeatCounts, selectSeatsToGive } from './edition-settings.core';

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

// @FollowsBlueprint named-domain-error
export class SettingsPartChangedError extends Error {
  override readonly name = 'SettingsPartChangedError';
  constructor(
    readonly changed: readonly ChangedPart[],
    readonly current: EditionSettings,
  ) {
    super(`${changed.map(({ part }) => part).join(', ')} changed meanwhile`);
  }
}

function readSettingsParts({
  organiserEmails,
  stations,
  shotgunOpensAt,
  ...fields
}: EditionSettingsInput): EditionSettingsParts {
  return {
    fields: {
      ...fields,
      shotgunOpensAt: shotgunOpensAt === null ? null : new Date(shotgunOpensAt),
    },
    stations,
    organiserEmails: [...new Set(organiserEmails.map(normaliseEmail))],
  };
}

// @FollowsBlueprint service-orchestration
export async function replaceEditionSettings(
  editionSlug: string,
  { seen, ...wanted }: UpdateEditionSettingsInput,
  updatedByAccountId: string | null,
  now: Date,
): Promise<EditionSettings> {
  const settings = await runInOneTransaction(async (executor) => {
    await lockEdition(executor, editionSlug);
    const saved =
      (await findEditionSettingsWithin(executor, editionSlug)) ??
      buildDefaultEditionSettings(editionSlug);
    const { merged, conflicts } = mergeEditionSettings(
      readSettingsParts(seen),
      readSettingsParts(wanted),
      saved,
    );
    if (conflicts.length > 0) {
      addWideEventFields({
        'edition.conflicting_parts': conflicts
          .map(({ part, stationName }) => stationName ?? part)
          .join(', '),
      });
      throw new SettingsPartChangedError(conflicts, saved);
    }
    const written = { ...merged, updatedAt: now, updatedByAccountId };
    await upsertEditionSettingsWithin(executor, written);
    return written;
  });
  addWideEventFields({
    'settings.solo_seats': settings.soloSeats,
    'settings.relay_seats': settings.relaySeats,
    'settings.stations': settings.stations.length,
    'settings.organisers': settings.organiserEmails.length,
    'settings.shotgun_opens_at': settings.shotgunOpensAt?.toISOString(),
  });
  await handOverSeatsWithoutFailing(async () =>
    settleSeats(async () => getEditionSettings(editionSlug), now),
  );
  return settings;
}

export async function listRegisteringEditionSlugs(now: Date): Promise<readonly string[]> {
  return listEditionSlugsWithOpenedShotgun(now);
}

export async function seedEditionSettings(settings: EditionSettings, now: Date): Promise<void> {
  await upsertEditionSettings({ ...settings, updatedAt: now });
}
