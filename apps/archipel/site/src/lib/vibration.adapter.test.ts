import { afterEach, describe, expect, it, vi } from 'vitest';
import { saveProfile } from './device-profile.store';
import { pulseForTurn, TURN_PULSE_MILLISECONDS } from './vibration.adapter';

afterEach(() => {
  localStorage.clear();
});

// @FollowsBlueprint test-node-adapter
describe('pulseForTurn', () => {
  it('pulses the phone once when vibrations are on', () => {
    const vibrate = vi.fn(() => true);
    pulseForTurn({ vibrate });
    expect(vibrate).toHaveBeenCalledWith(TURN_PULSE_MILLISECONDS);
  });

  it('stays still when the player turned vibrations off', () => {
    saveProfile({ isVibrating: false });
    const vibrate = vi.fn(() => true);
    pulseForTurn({ vibrate });
    expect(vibrate).not.toHaveBeenCalled();
  });

  it('does nothing on a browser without a vibration motor', () => {
    expect(() => {
      pulseForTurn({});
    }).not.toThrow();
    expect(() => {
      pulseForTurn();
    }).not.toThrow();
  });
});
