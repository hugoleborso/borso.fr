import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  playTableSounds,
  type SoundContext,
  TONE_GAIN,
  unlockTableSound,
  unlockTableSoundOnGestures,
} from './table-sound.adapter';
import { scheduleTones } from './table-sound.core';

interface Played {
  readonly calls: string[];
}

const played: Played = { calls: [] };

function record(call: string): void {
  played.calls.push(call);
}

async function resumeAudio(): Promise<void> {
  record('resume');
  await Promise.resolve();
}

class FakeAudioContext implements SoundContext {
  readonly currentTime = 1;
  readonly destination = 'speakers';
  readonly resume = vi.fn(resumeAudio);

  createOscillator() {
    const oscillator = {
      type: '',
      frequency: { value: 0 },
      connect: () => {
        record(`oscillator ${oscillator.type} ${String(oscillator.frequency.value)} -> gain`);
      },
      start: (time: number) => {
        record(`start ${time.toFixed(2)}`);
      },
      stop: (time: number) => {
        record(`stop ${time.toFixed(2)}`);
      },
    };
    return oscillator;
  }

  createGain() {
    return {
      gain: {
        setValueAtTime: (value: number, time: number) => {
          record(`gain ${String(value)} at ${time.toFixed(2)}`);
        },
        linearRampToValueAtTime: (value: number, time: number) => {
          record(`ramp ${String(value)} at ${time.toFixed(2)}`);
        },
      },
      connect: (destination: unknown) => {
        record(`gain -> ${String(destination)}`);
      },
    };
  }
}

afterEach(() => {
  played.calls.length = 0;
  vi.unstubAllGlobals();
});

// @FollowsBlueprint test-node-adapter
describe('table sounds, in order, because a page opens one audio context', () => {
  it('plays nothing before a gesture has unlocked audio', () => {
    expect(() => {
      playTableSounds(['turn']);
    }).not.toThrow();
    expect(played.calls).toStrictEqual([]);
  });

  it('opens no audio on a browser without Web Audio', () => {
    expect(() => {
      unlockTableSound();
      playTableSounds(['turn']);
    }).not.toThrow();
    expect(played.calls).toStrictEqual([]);
  });

  it('unlocks audio on the first click, key or touch, then plays each tone once', () => {
    vi.stubGlobal('AudioContext', FakeAudioContext);
    const listeners = new Map<string, () => void>();
    unlockTableSoundOnGestures({
      addEventListener: (type, listener) => {
        listeners.set(type, listener);
      },
    });
    expect([...listeners.keys()]).toStrictEqual(['click', 'keydown', 'touchend']);
    listeners.get('touchend')?.();
    expect(played.calls).toStrictEqual(['resume']);
    played.calls.length = 0;
    playTableSounds(['dice']);
    const [first, second] = scheduleTones(['dice'], 1);
    expect(played.calls).toStrictEqual([
      `gain ${String(TONE_GAIN)} at 1.00`,
      `ramp 0 at ${first?.endsAt.toFixed(2) ?? ''}`,
      'oscillator triangle 196 -> gain',
      'gain -> speakers',
      'start 1.00',
      `stop ${first?.endsAt.toFixed(2) ?? ''}`,
      `gain ${String(TONE_GAIN)} at ${second?.startsAt.toFixed(2) ?? ''}`,
      `ramp 0 at ${second?.endsAt.toFixed(2) ?? ''}`,
      'oscillator triangle 247 -> gain',
      'gain -> speakers',
      `start ${second?.startsAt.toFixed(2) ?? ''}`,
      `stop ${second?.endsAt.toFixed(2) ?? ''}`,
    ]);
  });

  it('keeps the one audio context it opened and resumes it on the next gesture', () => {
    const open = vi.fn(() => new FakeAudioContext());
    unlockTableSound(open);
    expect(open).not.toHaveBeenCalled();
    expect(played.calls).toStrictEqual(['resume']);
  });

  it('stays silent when the player turned the sound off', () => {
    playTableSounds(['win'], false);
    expect(played.calls).toStrictEqual([]);
  });
});
