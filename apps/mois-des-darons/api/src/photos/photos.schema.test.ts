import { describe, expect, it } from 'vitest';
import { photoKeySchema, photoUploadSchema } from './photos.schema';

const LARGEST_PHOTO_BYTES = 5_242_880;

function isAccepted(purpose: string, contentLength: number): boolean {
  return photoUploadSchema.safeParse({ purpose, contentLength }).success;
}

// @FollowsBlueprint test-pure-unit
describe('photoUploadSchema', () => {
  it('takes a proof or a portrait from 1 byte to 5 MiB', () => {
    expect(isAccepted('proof', 1)).toBe(true);
    expect(isAccepted('portrait', LARGEST_PHOTO_BYTES)).toBe(true);
  });

  it('refuses an empty photo, one byte too many, half a byte and another purpose', () => {
    expect(isAccepted('proof', 0)).toBe(false);
    expect(isAccepted('proof', LARGEST_PHOTO_BYTES + 1)).toBe(false);
    expect(isAccepted('proof', 1.5)).toBe(false);
    expect(isAccepted('banner', 1)).toBe(false);
  });

  it('lets nobody choose the key', () => {
    const input = { purpose: 'proof', contentLength: 1, objectKey: 'proofs/other/a.jpg' };
    expect(photoUploadSchema.safeParse(input).success).toBe(false);
  });
});

describe('photoKeySchema', () => {
  it('takes a key of 1 to 256 characters', () => {
    expect(photoKeySchema.safeParse('').success).toBe(false);
    expect(photoKeySchema.safeParse('a'.repeat(256)).success).toBe(true);
    expect(photoKeySchema.safeParse('a'.repeat(257)).success).toBe(false);
  });
});
