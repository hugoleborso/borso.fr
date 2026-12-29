import { copyDatabasePerWorker } from '@borso/shared/persistence/database/local-schema';
import type { TestProject } from 'vitest/node';
import { setup as applyMigrations } from './setup-postgres';

export async function setup({ config }: TestProject): Promise<void> {
  await applyMigrations();
  await copyDatabasePerWorker('archipel', config);
}
