import { randomUUID } from 'node:crypto';
import { signUp } from '../accounts/accounts.service';
import { resolvePhotoStore } from '../photos/photo-store.setup';
import { SEED_MEMBERS, SEED_PASSWORD, type SeedMember } from './test-seed-fixture.core';
import { SEED_PHOTO_BASE64 } from './test-seed-photos.core';
import { planSeedMonth, type SeedProofPhoto } from './test-seed.core';
import { deleteAllDomainRows, insertSeedMonth, saveSeedMember } from './test-seed.repository';

export { readRequestNow } from '../helpers/clock/request-clock.environment';
export { refuseInvalidInput } from '../helpers/errors/invalid-input.setup';

export interface SeedSummary {
  readonly now: string;
  readonly password: string;
  readonly pseudos: readonly string[];
  readonly tasks: number;
  readonly successes: number;
}

async function seedMember(member: SeedMember): Promise<readonly [pseudo: string, id: string]> {
  const signedUp = await signUp({ pseudo: member.pseudo, password: SEED_PASSWORD }, new Headers());
  await saveSeedMember(signedUp.member.id, member);
  return [member.pseudo, signedUp.member.id];
}

async function savePhoto({ objectKey, photo }: SeedProofPhoto): Promise<void> {
  await resolvePhotoStore().save(objectKey, Buffer.from(SEED_PHOTO_BASE64[photo], 'base64'));
}

// @FollowsBlueprint service-orchestration
export async function seedMonth(now: Date): Promise<SeedSummary> {
  await deleteAllDomainRows();
  const memberIdByPseudo = new Map<string, string>();
  for (const member of SEED_MEMBERS) memberIdByPseudo.set(...(await seedMember(member)));
  const month = planSeedMonth({ now, memberIdByPseudo, drawId: randomUUID });
  await Promise.all([insertSeedMonth(month), ...month.photos.map(savePhoto)]);
  return {
    now: now.toISOString(),
    password: SEED_PASSWORD,
    pseudos: SEED_MEMBERS.map((member) => member.pseudo),
    tasks: month.tasks.length,
    successes: month.successes.length,
  };
}
