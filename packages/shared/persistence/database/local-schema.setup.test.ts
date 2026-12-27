import { afterEach, describe, expect, it, vi } from 'vitest';
import { pointAtDatabaseOfWorker, requireDatabaseUrl } from './local-schema.setup';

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

describe('requireDatabaseUrl', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('gives the address of the database', () => {
    vi.stubEnv('DATABASE_URL', 'postgres://localhost/app');
    expect(requireDatabaseUrl('pragma')).toBe('postgres://localhost/app');
  });

  it('says which command to run when there is none', () => {
    vi.stubEnv('DATABASE_URL', '');
    expect(() => requireDatabaseUrl('pragma')).toThrow('--filter @borso-app/pragma run test:e2e');
  });
});
