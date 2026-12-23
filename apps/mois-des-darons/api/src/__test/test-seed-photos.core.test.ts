import { describe, expect, it } from 'vitest';
import { INPUT_BOUNDS } from '@domain/input-bounds.core';
import { SEED_PHOTO_BASE64 } from './test-seed-photos.core';

const JPEG_START = [0xff, 0xd8, 0xff];
const JPEG_END = [0xff, 0xd9];

// @FollowsBlueprint test-pure-unit
describe('the photos of the seeded month', () => {
  it('are whole JPEGs a member could have uploaded', () => {
    for (const encoded of Object.values(SEED_PHOTO_BASE64)) {
      const bytes = Buffer.from(encoded, 'base64');
      expect([...bytes.subarray(0, JPEG_START.length)]).toEqual(JPEG_START);
      expect([...bytes.subarray(-JPEG_END.length)]).toEqual(JPEG_END);
      expect(bytes.byteLength).toBeLessThanOrEqual(INPUT_BOUNDS.photoBytes.maximum);
    }
  });
});
