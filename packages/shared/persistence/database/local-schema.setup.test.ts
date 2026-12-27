import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  copyDatabasePerWorker,
  pointAtDatabaseOfWorker,
  pointWorkerAtItsDatabase,
  requireDatabaseUrl,
} from './local-schema.setup';

// @FollowsBlueprint test-pure-unit
describe('pointAtDatabaseOfWorker', () => {
  it.each([
    ['postgres://app:secret@127.0.0.1:5432/app', 2, '/app_worker_2'],
    ['postgres://app@localhost/pragma?sslmode=disable', '1', '/pragma_worker_1'],
  ])('names the database of one worker of %s', (databaseUrl, worker, path) => {
    const before = new URL(databaseUrl);
    const after = new URL(pointAtDatabaseOfWorker(databaseUrl, worker));
    expect(after.pathname).toBe(path);
    before.pathname = path;
    expect(after.href).toBe(before.href);
  });
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('pointWorkerAtItsDatabase', () => {
  it('moves a worker to its own database once, however many files it runs', () => {
    vi.stubEnv('DATABASE_URL', 'postgres://localhost/app');
    vi.stubEnv('VITEST_POOL_ID', '3');
    pointWorkerAtItsDatabase('pragma');
    pointWorkerAtItsDatabase('pragma');
    expect(process.env.DATABASE_URL).toBe('postgres://localhost/app_worker_3');
  });

  it('refuses to run outside Vitest', () => {
    vi.stubEnv('DATABASE_URL', 'postgres://localhost/app');
    vi.stubEnv('VITEST_POOL_ID', undefined);
    expect(() => pointWorkerAtItsDatabase('pragma')).toThrow('VITEST_POOL_ID is not set');
  });
});

describe('copyDatabasePerWorker', () => {
  it('refuses a suite of a later group, where two workers would share a database', async () => {
    const suite = { name: 'back-e2e', maxWorkers: 4, sequence: { groupOrder: 1 } };
    await expect(copyDatabasePerWorker('pragma', suite)).rejects.toThrow(
      'back-e2e must run in group 0',
    );
  });
});

describe('requireDatabaseUrl', () => {
  it('gives the address of the database', () => {
    vi.stubEnv('DATABASE_URL', 'postgres://localhost/app');
    expect(requireDatabaseUrl('pragma')).toBe('postgres://localhost/app');
  });

  it('says which command to run when there is none', () => {
    vi.stubEnv('DATABASE_URL', '');
    expect(() => requireDatabaseUrl('pragma')).toThrow('--filter @borso-app/pragma run test:e2e');
  });
});
