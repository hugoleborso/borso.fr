import { describe, expect, it, vi } from 'vitest';
import { copyToClipboard, shareLink } from './share.adapter';

const TARGET = { title: 'Archipel', url: 'https://archipel.borso.fr/KX7PQ' };

function rejectWith(): Promise<void> {
  return Promise.reject(new Error('dismissed'));
}

// @FollowsBlueprint test-pure-unit
describe('shareLink', () => {
  it('opens the share sheet when the device has one', async () => {
    const share = vi.fn(() => Promise.resolve());
    expect(await shareLink(TARGET, { share })).toBe('shared');
    expect(share).toHaveBeenCalledWith(TARGET);
  });

  it('copies the link when the share sheet is dismissed', async () => {
    const writeText = vi.fn(() => Promise.resolve());
    expect(await shareLink(TARGET, { share: rejectWith, clipboard: { writeText } })).toBe('copied');
    expect(writeText).toHaveBeenCalledWith(TARGET.url);
  });

  it('copies the link on a device without a share sheet', async () => {
    expect(await shareLink(TARGET, { clipboard: { writeText: () => Promise.resolve() } })).toBe(
      'copied',
    );
  });

  it('fails without a share sheet or a clipboard', async () => {
    expect(await shareLink(TARGET, {})).toBe('failed');
  });
});

describe('copyToClipboard', () => {
  it('copies the text', async () => {
    expect(
      await copyToClipboard('KX7PQ', { clipboard: { writeText: () => Promise.resolve() } }),
    ).toBe('copied');
  });

  it('fails when the clipboard refuses', async () => {
    expect(await copyToClipboard('KX7PQ', { clipboard: { writeText: rejectWith } })).toBe('failed');
  });
});
