import { copyDatabasePerWorker } from '@borso/shared/persistence/database/local-schema';
import type { TestProject } from 'vitest/node';
import { setup as applyMigrations } from './setup-postgres';

const FIRST_GROUP = 0;

export async function setup({ config }: TestProject): Promise<void> {
  if (config.sequence.groupOrder !== FIRST_GROUP)
    throw new Error(
      `${config.name} must run in group ${FIRST_GROUP}: vitest frees the last worker number of a group once the next group has started, so two workers would share one database`,
    );
  await applyMigrations();
  await copyDatabasePerWorker('archipel', config.maxWorkers);
}
