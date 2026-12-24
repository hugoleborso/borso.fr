import { afterEach, describe, expect, it, vi } from 'vitest';
import { didCopyTextToClipboard } from './clipboard.adapter';

afterEach(() => {
  vi.unstubAllGlobals();
});

// @FollowsBlueprint test-node-adapter
describe('didCopyTextToClipboard', () => {
  it('writes the text and says so', async () => {
    const writeText = vi.fn(() => Promise.resolve());
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    expect(await didCopyTextToClipboard('sésame')).toBe(true);
    expect(writeText).toHaveBeenCalledWith('sésame');
  });

  it('says the copy failed when the browser refuses it or has no clipboard', async () => {
    vi.stubGlobal('navigator', {
      clipboard: { writeText: () => Promise.reject(new Error('refused')) },
    });
    expect(await didCopyTextToClipboard('sésame')).toBe(false);
    vi.stubGlobal('navigator', {});
    expect(await didCopyTextToClipboard('sésame')).toBe(false);
  });
});
