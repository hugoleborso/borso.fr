import { describe, expect, it } from 'vitest';
import { describePortraitSend } from './portrait-picker.core';

const IDLE = { isPending: false, error: null };
const SENDING = { ...IDLE, isPending: true };

// @FollowsBlueprint test-pure-unit
describe('describePortraitSend', () => {
  it('waits from the upload of the photo to its place on the member', () => {
    expect(describePortraitSend(IDLE, IDLE).isPending).toBe(false);
    expect(describePortraitSend(SENDING, IDLE).isPending).toBe(true);
    expect(describePortraitSend(IDLE, SENDING).isPending).toBe(true);
  });

  it('says the failure of either step, the upload first', () => {
    expect(describePortraitSend(IDLE, IDLE).error).toBeNull();
    expect(describePortraitSend({ ...IDLE, error: 'upload' }, IDLE).error).toBe('upload');
    expect(describePortraitSend(IDLE, { ...IDLE, error: 'change' }).error).toBe('change');
    const both = [
      { ...IDLE, error: 'upload' },
      { ...IDLE, error: 'change' },
    ] as const;
    expect(describePortraitSend(...both).error).toBe('upload');
  });
});
