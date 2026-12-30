import { addWideEventFields } from '@borso/shared/observability/wide-event';
import { buildPseudoKey } from '@domain/pseudo.core';
import { readSecureParameter } from '@borso/shared/secrets/parameter-store';
import { readFirstAdminSetting } from './first-admin.environment';

const CACHE_MILLISECONDS = 60_000;

interface CachedPseudo {
  readonly pseudo: string;
  readonly expiresAt: number;
}

const cachedPseudos = new Map<string, CachedPseudo>();

async function findPseudoInParameter(parameterName: string): Promise<string | null> {
  const readAt = Date.now();
  const cached = cachedPseudos.get(parameterName);
  if (cached !== undefined && readAt < cached.expiresAt) return cached.pseudo;
  const pseudo = await readSecureParameter(parameterName);
  if (pseudo === undefined) return null;
  cachedPseudos.set(parameterName, { pseudo, expiresAt: readAt + CACHE_MILLISECONDS });
  return pseudo;
}

async function findFirstAdminPseudo(): Promise<string | null> {
  const setting = readFirstAdminSetting();
  addWideEventFields({ 'first_admin.setting': setting.kind });
  if (setting.kind === 'none') return null;
  if (setting.kind === 'pseudo') return setting.pseudo;
  return await findPseudoInParameter(setting.parameterName);
}

// @FollowsBlueprint service-read-model
export async function findFirstAdminKey(): Promise<string | null> {
  const pseudo = await findFirstAdminPseudo();
  return pseudo === null ? null : buildPseudoKey(pseudo);
}
