import { refuseUnseenChange } from '@borso/shared/persistence/database/seen-change';
import { handOverSeatsWithoutFailing, settleSeats } from '../registration/seat-handover.service';
import {
  applySettingsChange,
  buildDefaultEditionSettings,
  type EditionSettings,
  selectRelayPriceCents,
} from './edition-settings.core';
import {
  findEditionSettings,
  findEditionSettingsWithin,
  listEditionSlugsWithOpenedShotgun,
  listEveryOrganiserEmail,
  upsertEditionSettings,
  upsertEditionSettingsWithin,
} from './edition-settings.repository';
import type { EditionSettingsInput } from './edition-settings.schema';
import { runInOneTransaction } from './edition.repository';
import { EditionNotFoundError, getEdition, requireEditionWithin } from './edition.service';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';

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

// @FollowsBlueprint service-orchestration
export async function replaceEditionSettings(
  editionSlug: string,
  { seen, ...change }: EditionSettingsInput,
  updatedByAccountId: string | null,
  now: Date,
): Promise<EditionSettings> {
  await getEdition(editionSlug);
  const settings = await runInOneTransaction(async (executor) => {
    await requireEditionWithin(executor, editionSlug);
    const existing =
      (await findEditionSettingsWithin(executor, editionSlug)) ??
      buildDefaultEditionSettings(editionSlug);
    const changed = {
      ...applySettingsChange(existing, change),
      updatedAt: now,
      updatedByAccountId,
    };
    refuseUnseenChange(seen, changed, {
      ...existing,
      relayPriceCents: selectRelayPriceCents(existing),
    });
    await upsertEditionSettingsWithin(executor, changed);
    return changed;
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
