import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { LABOURS } from './labours';
import type { Month } from './labours.types';

const MEDIA_ADDRESS_PREFIX = '/media/12-travaux/';
const PUBLIC_FOLDER = resolve(dirname(fileURLToPath(import.meta.url)), '../../public');

function listMonthMediaAddresses(month: Month): string[] {
  const proofAddresses = month.challenges.flatMap((challenge) =>
    (challenge.proofs ?? [])
      .filter((proof) => proof.type === 'photo' || proof.type === 'video')
      .map((proof) => proof.value),
  );
  return month.coverImage === undefined ? proofAddresses : [month.coverImage, ...proofAddresses];
}

const MEDIA_ADDRESSES = Object.values(LABOURS.editions).flatMap((edition) =>
  edition.months.flatMap(listMonthMediaAddresses),
);

// @FollowsBlueprint test-artifact-audit
describe('the media of the twelve labours', () => {
  it('points every photo and video at a file under the media folder, by an absolute address clear of the page route', () => {
    expect(MEDIA_ADDRESSES.length).toBeGreaterThan(0);
    expect(MEDIA_ADDRESSES.filter((address) => !address.startsWith(MEDIA_ADDRESS_PREFIX))).toEqual(
      [],
    );
    expect(MEDIA_ADDRESSES.filter((address) => !existsSync(`${PUBLIC_FOLDER}${address}`))).toEqual(
      [],
    );
  });
});
