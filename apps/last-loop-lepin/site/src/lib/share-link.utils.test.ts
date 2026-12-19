import { describe, expect, it, vi } from 'vitest';
import { shareLink } from './share-link.utils';

const LINK = { title: 'Les Lacustres', url: 'https://example.test/e/7K2Q' };

// @FollowsBlueprint test-pure-unit
describe('shareLink', () => {
  it('opens the native share sheet with the title and the url when the device has one', async () => {
    const share = vi.fn(() => Promise.resolve());
    const writeText = vi.fn(() => Promise.resolve());
    await expect(shareLink({ share, clipboard: { writeText } }, LINK)).resolves.toBe('shared');
    expect(share).toHaveBeenCalledWith({
      title: 'Les Lacustres',
      url: 'https://example.test/e/7K2Q',
    });
    expect(writeText).not.toHaveBeenCalled();
  });

  it('reads a closed share sheet as dismissed', async () => {
    const share = vi.fn(() => Promise.reject(new Error('AbortError')));
    await expect(shareLink({ share }, LINK)).resolves.toBe('dismissed');
  });

  it('copies the url when the device has no share sheet', async () => {
    const writeText = vi.fn(() => Promise.resolve());
    await expect(shareLink({ clipboard: { writeText } }, LINK)).resolves.toBe('copied');
    expect(writeText).toHaveBeenCalledWith('https://example.test/e/7K2Q');
  });

  it('fails when the copy is refused', async () => {
    const writeText = vi.fn(() => Promise.reject(new Error('denied')));
    await expect(shareLink({ clipboard: { writeText } }, LINK)).resolves.toBe('failed');
  });

  it('fails when the device can neither share nor copy', async () => {
    await expect(shareLink({}, LINK)).resolves.toBe('failed');
  });
});
