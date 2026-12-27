import {
  pointAtDatabaseOfWorker,
  requireDatabaseUrl,
} from '@borso/shared/persistence/database/local-schema';

const WORKER_DATABASE = /_worker_\d+$/u;
const databaseUrl = requireDatabaseUrl('archipel');
const worker = process.env.VITEST_POOL_ID;
if (worker === undefined) throw new Error('VITEST_POOL_ID is not set: run through vitest');

if (!WORKER_DATABASE.test(new URL(databaseUrl).pathname)) {
  process.env.DATABASE_URL = pointAtDatabaseOfWorker(databaseUrl, worker);
}
