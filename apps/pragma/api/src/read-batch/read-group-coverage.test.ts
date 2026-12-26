import { BAND_COLLECTION_NAMES, READ_GROUPS } from '@domain/read-group.core';
import { isReadMethod } from '@domain/stale-scope.core';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp } from '../app';

const TEST_SEED_FLAG = 'ALLOW_TEST_SEED';
const TEST_SEED_FLAG_ON = '1';
const PATH_PARAMETER = '/:';

const REGISTRATIONS_ARE_READ_FOR_ONE_CONCERT = 'registrations';

function listMountedReads(): readonly string[] {
  return createApp()
    .routes.filter((route) => isReadMethod(route.method))
    .map((route) => route.path);
}

function listCollectionsReadAt(paths: readonly string[]): readonly string[] {
  return paths.flatMap((path) => {
    const group = READ_GROUPS[path];
    return group?.kind === 'on-the-phone' ? [group.collection] : [];
  });
}

// @FollowsBlueprint test-back-e2e
describe('the reads the phone keeps for when there is no network', () => {
  beforeAll(() => {
    vi.stubEnv(TEST_SEED_FLAG, TEST_SEED_FLAG_ON);
  });

  afterAll(() => {
    vi.unstubAllEnvs();
  });

  it('puts every read route in one group, so a new slice cannot ship without choosing', () => {
    expect(listMountedReads().filter((path) => READ_GROUPS[path] === undefined)).toStrictEqual([]);
  });

  it('names no route that is not mounted', () => {
    const mounted = new Set(listMountedReads());
    expect(Object.keys(READ_GROUPS).filter((path) => !mounted.has(path))).toStrictEqual([]);
  });

  it('reads every collection whole in one request, except the registrations of one concert', () => {
    const wholeReads = listMountedReads().filter((path) => !path.includes(PATH_PARAMETER));
    const readWhole = listCollectionsReadAt(wholeReads);
    expect(BAND_COLLECTION_NAMES.filter((name) => !readWhole.includes(name))).toStrictEqual([
      REGISTRATIONS_ARE_READ_FOR_ONE_CONCERT,
    ]);
  });
});
