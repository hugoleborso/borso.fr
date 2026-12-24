import { describe, expect, it } from 'vitest';
import { buildPhotoKey, isPhotoKey, isPhotoKeyOf, selectPhotoVersion } from './photo-key.core';

const RANDOM_ID = '0b9a3c52-6f0e-4d3e-9a57-0c1d2e3f4a5b';
const PROOF_KEY = `proofs/member-1/${RANDOM_ID}.jpg`;
const PORTRAIT_KEY = `portraits/member-1/${RANDOM_ID}.jpg`;

// @FollowsBlueprint test-pure-unit
describe('buildPhotoKey', () => {
  it('files a photo under its purpose and its owner', () => {
    expect(buildPhotoKey({ purpose: 'proof', memberId: 'member-1' }, RANDOM_ID)).toBe(PROOF_KEY);
    expect(buildPhotoKey({ purpose: 'portrait', memberId: 'member-1' }, RANDOM_ID)).toBe(
      PORTRAIT_KEY,
    );
  });
});

describe('isPhotoKeyOf', () => {
  it('knows the photo its owner uploaded for that purpose', () => {
    expect(isPhotoKeyOf(PROOF_KEY, { purpose: 'proof', memberId: 'member-1' })).toBe(true);
    expect(isPhotoKeyOf(PORTRAIT_KEY, { purpose: 'portrait', memberId: 'member-1' })).toBe(true);
  });

  it('refuses the photo of another member, even one whose id starts the same', () => {
    expect(isPhotoKeyOf(PROOF_KEY, { purpose: 'proof', memberId: 'member-2' })).toBe(false);
    expect(isPhotoKeyOf(PROOF_KEY, { purpose: 'proof', memberId: 'member' })).toBe(false);
  });

  it('refuses a path under the folder of the owner that is no photo key', () => {
    const ownership = { purpose: 'proof', memberId: 'member-1' } as const;
    expect(isPhotoKeyOf('proofs/member-1/../member-2/photo.jpg', ownership)).toBe(false);
  });

  it('refuses a proof used as a portrait', () => {
    expect(isPhotoKeyOf(PROOF_KEY, { purpose: 'portrait', memberId: 'member-1' })).toBe(false);
  });
});

describe('isPhotoKey', () => {
  it.each([PROOF_KEY, PORTRAIT_KEY])('takes %s', (objectKey) => {
    expect(isPhotoKey(objectKey)).toBe(true);
  });

  it.each([
    '',
    `other/member-1/${RANDOM_ID}.jpg`,
    `proofs//${RANDOM_ID}.jpg`,
    `proofs/../${RANDOM_ID}.jpg`,
    `proofs/member-1/../member-2/${RANDOM_ID}.jpg`,
    `/proofs/member-1/${RANDOM_ID}.jpg`,
    `${PROOF_KEY}/more`,
    `proofs/member-1/${RANDOM_ID}.png`,
    `proofs/member-1/${RANDOM_ID}xjpg`,
    'proofs/member-1/photo.jpg',
  ])('refuses "%s"', (objectKey) => {
    expect(isPhotoKey(objectKey)).toBe(false);
  });
});

describe('selectPhotoVersion', () => {
  it('names the version without the place, and none for a member with no photo', () => {
    expect(selectPhotoVersion(PORTRAIT_KEY)).toBe(RANDOM_ID);
    expect(selectPhotoVersion(null)).toBeNull();
  });
});
