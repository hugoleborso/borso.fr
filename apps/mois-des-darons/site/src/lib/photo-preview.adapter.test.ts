import { expect, describe, it, vi } from 'vitest';
import { previewPhoto } from './photo-preview.adapter';

const PHOTO = new File(['bytes'], 'photo.jpg', { type: 'image/jpeg' });

// @FollowsBlueprint test-jsdom-gap-stub
describe('previewPhoto', () => {
  it('shows the picked file, and frees its address when the image leaves the page', () => {
    const create = vi.fn(() => 'blob:preview');
    const revoke = vi.fn();
    Object.assign(URL, { createObjectURL: create, revokeObjectURL: revoke });
    const image = document.createElement('img');

    const free = previewPhoto(PHOTO)(image);
    expect(create).toHaveBeenCalledWith(PHOTO);
    expect(image.src).toBe('blob:preview');
    expect(revoke).not.toHaveBeenCalled();

    free?.();
    expect(revoke).toHaveBeenCalledWith('blob:preview');
  });

  it('opens nothing without an image', () => {
    const create = vi.fn();
    Object.assign(URL, { createObjectURL: create });
    expect(previewPhoto(PHOTO)(null)).toBeUndefined();
    expect(create).not.toHaveBeenCalled();
  });
});
