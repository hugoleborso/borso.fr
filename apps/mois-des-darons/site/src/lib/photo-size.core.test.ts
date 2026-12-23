import { describe, expect, it } from 'vitest';
import { selectPhotoSize, UnreadablePhotoError } from './photo-size.core';

// @FollowsBlueprint test-pure-unit
describe('selectPhotoSize', () => {
  it('brings the long side of a phone photo to 1,600 pixels, upright or lying', () => {
    expect(selectPhotoSize({ width: 4_032, height: 3_024 })).toEqual({
      width: 1_600,
      height: 1_200,
    });
    expect(selectPhotoSize({ width: 3_024, height: 4_032 })).toEqual({
      width: 1_200,
      height: 1_600,
    });
  });

  it('never enlarges a small photo', () => {
    expect(selectPhotoSize({ width: 400, height: 300 })).toEqual({ width: 400, height: 300 });
    expect(selectPhotoSize({ width: 1_600, height: 900 })).toEqual({ width: 1_600, height: 900 });
  });

  it('keeps one pixel on the short side of an extreme panorama', () => {
    expect(selectPhotoSize({ width: 16_000, height: 1 })).toEqual({ width: 1_600, height: 1 });
    expect(selectPhotoSize({ width: 1, height: 16_000 })).toEqual({ width: 1, height: 1_600 });
  });
});

describe('UnreadablePhotoError', () => {
  it('carries its own name, so a report tells it apart', () => {
    expect(new UnreadablePhotoError('x').name).toBe('UnreadablePhotoError');
  });
});
