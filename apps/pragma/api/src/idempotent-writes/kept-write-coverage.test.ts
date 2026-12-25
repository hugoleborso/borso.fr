import { findUnkeptWrite, isKeptWrite, UNKEPT_WRITES } from '@domain/kept-write.core';
import { isReadMethod } from '@domain/stale-scope.core';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp } from '../app';

const TEST_SEED_FLAG = 'ALLOW_TEST_SEED';
const TEST_SEED_FLAG_ON = '1';
const MIDDLEWARE_METHOD = 'ALL';

function listMountedWrites(): readonly { readonly method: string; readonly path: string }[] {
  return createApp()
    .routes.filter((route) => route.method !== MIDDLEWARE_METHOD)
    .filter((route) => !isReadMethod(route.method));
}

// @FollowsBlueprint test-back-e2e
describe('the writes the site keeps until they are sent', () => {
  beforeAll(() => {
    vi.stubEnv(TEST_SEED_FLAG, TEST_SEED_FLAG_ON);
  });

  afterAll(() => {
    vi.unstubAllEnvs();
  });

  it('puts every write route in one group, so a new slice cannot ship without choosing', () => {
    const undecided = listMountedWrites()
      .filter((route) => !isKeptWrite(route.method, route.path))
      .filter((route) => findUnkeptWrite(route.method, route.path) === null)
      .map((route) => `${route.method} ${route.path}`);
    expect(undecided).toStrictEqual([]);
  });

  it('names no exception that matches no mounted route', () => {
    const matched = new Set(
      listMountedWrites().map((route) => findUnkeptWrite(route.method, route.path)),
    );
    expect(UNKEPT_WRITES.filter((unkept) => !matched.has(unkept))).toStrictEqual([]);
  });
});
