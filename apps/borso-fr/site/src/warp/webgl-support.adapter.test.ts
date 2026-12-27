// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { isWebglOffered } from './webgl-support.adapter';

// @FollowsBlueprint test-jsdom-gap-stub
describe('isWebglOffered', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('is false where the browser draws no 3D', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    expect(isWebglOffered()).toBe(false);
  });

  it('is true where the browser answers a context', () => {
    const getContext = vi
      .spyOn(HTMLCanvasElement.prototype, 'getContext')
      .mockReturnValue(Object.create(null));
    expect(isWebglOffered()).toBe(true);
    expect(getContext).toHaveBeenCalledWith('webgl');
  });
});
