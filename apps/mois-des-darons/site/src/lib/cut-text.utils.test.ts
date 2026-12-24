import { describe, expect, it } from 'vitest';
import { isTextTallerThanBox } from './cut-text.utils';

// @FollowsBlueprint test-pure-unit
describe('isTextTallerThanBox', () => {
  it('reads a text as whole up to one pixel of rounding', () => {
    expect(isTextTallerThanBox({ clientHeight: 72, scrollHeight: 72 })).toBe(false);
    expect(isTextTallerThanBox({ clientHeight: 72, scrollHeight: 73 })).toBe(false);
  });

  it('reads a text as cut past that pixel', () => {
    expect(isTextTallerThanBox({ clientHeight: 72, scrollHeight: 74 })).toBe(true);
  });
});
