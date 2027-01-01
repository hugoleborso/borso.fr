import { readSecureParameter } from '@borso/shared/secrets/parameter-store';
import { type CachedSecret, selectFreshSecret } from './secret-cache.core';

export type SecretName =
  | 'vapid-public'
  | 'vapid-private'
  | 'bootstrap-code'
  | 'notify-secret'
  | 'fire-url'
  | 'fire-token'
  | 'secret-phrase'
  | 'claude-environment-talos'
  | 'claude-environment-build'
  | 'agent-token-lecture'
  | 'agent-token-build'
  | 'agent-token-mac';

export type SecretReader = (name: SecretName) => Promise<string | undefined>;

const PREFIX_VARIABLE = 'TALOS_SSM_PREFIX';
const DEFAULT_PREFIX = '/talos/';

interface SecretHolder {
  chosen: SecretReader | null;
  readonly cache: Map<SecretName, CachedSecret>;
}

const holder: SecretHolder = { chosen: null, cache: new Map() };

export function useSecretReader(reader: SecretReader): void {
  holder.chosen = reader;
}

async function readFromParameterStore(name: SecretName): Promise<string | undefined> {
  const now = Date.now();
  const freshValue = selectFreshSecret(holder.cache.get(name), now);
  if (freshValue !== undefined) return freshValue;
  const prefix = process.env[PREFIX_VARIABLE] ?? DEFAULT_PREFIX;
  const value = await readSecureParameter(`${prefix}${name}`);
  if (value !== undefined) holder.cache.set(name, { value, readAt: now });
  return value;
}

// @FollowsBlueprint adapter-chosen-by-the-composition-root
export async function readTalosSecret(name: SecretName): Promise<string | undefined> {
  if (holder.chosen !== null) return await holder.chosen(name);
  return await readFromParameterStore(name);
}
