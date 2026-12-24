import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  playTableSounds,
  unlockTableSound,
  unlockTableSoundOnGestures,
} from './table-sound.adapter';

interface Played {
  readonly calls: string[];
  readonly noise: Float32Array;
}

const SAMPLE_RATE = 100;
const played: Played = { calls: [], noise: new Float32Array(SAMPLE_RATE) };

function record(call: string): void {
  played.calls.push(call);
}

async function resumeAudio(): Promise<void> {
  record('resume');
  await Promise.resolve();
}

function fakeParameter(name: string) {
  return {
    setValueAtTime: (value: number, time: number) => {
      record(`${name} ${value.toFixed(0)} at ${time.toFixed(2)}`);
    },
    linearRampToValueAtTime: (value: number, time: number) => {
      record(`${name} up to ${value.toFixed(2)} at ${time.toFixed(3)}`);
    },
    exponentialRampToValueAtTime: (value: number, time: number) => {
      record(`${name} down to ${value.toFixed(0)} at ${time.toFixed(2)}`);
    },
  };
}

function fakeNode(name: string) {
  return {
    name,
    connect: (target: { readonly name: string }) => {
      record(`${name} -> ${target.name}`);
    },
    start: (time: number) => {
      record(`${name} starts ${time.toFixed(2)}`);
    },
    stop: (time: number) => {
      record(`${name} stops ${time.toFixed(2)}`);
    },
  };
}

class FakeAudioContext {
  static opened = 0;
  readonly currentTime = 1;
  readonly sampleRate = SAMPLE_RATE;
  readonly destination = { name: 'speakers' };
  readonly resume = resumeAudio;

  constructor() {
    FakeAudioContext.opened += 1;
  }

  createBuffer() {
    return { length: SAMPLE_RATE, getChannelData: () => played.noise };
  }

  createOscillator() {
    return { ...fakeNode('tone'), frequency: fakeParameter('pitch') };
  }

  createBufferSource() {
    return { ...fakeNode('noise'), buffer: null };
  }

  createBiquadFilter() {
    return {
      ...fakeNode('band'),
      type: '',
      frequency: fakeParameter('band'),
      Q: fakeParameter('sharpness'),
    };
  }

  createGain() {
    return { ...fakeNode('envelope'), gain: fakeParameter('level') };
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

  it('unlocks audio on the first click, key or touch, then plays a tone and a band of noise', () => {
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
    playTableSounds(['road']);
    expect(played.calls).toStrictEqual([
      'level 0 at 1.00',
      'level up to 0.20 at 1.003',
      'level down to 0 at 1.09',
      'pitch 430 at 1.00',
      'pitch down to 301 at 1.09',
      'tone starts 1.00',
      'tone stops 1.09',
      'tone -> envelope',
      'envelope -> speakers',
      'level 0 at 1.00',
      'level up to 0.16 at 1.002',
      'level down to 0 at 1.03',
      'sharpness 1 at 1.00',
      'band 2150 at 1.00',
      'band down to 1290 at 1.03',
      'noise -> band',
      'noise starts 1.00',
      'noise stops 1.03',
      'band -> envelope',
      'envelope -> speakers',
    ]);
  });

  it('fills its noise with samples that never clip', () => {
    expect(new Set(played.noise).size).toBeGreaterThan(SAMPLE_RATE / 2);
    expect(played.noise.every((sample) => Math.abs(sample) <= 1)).toBe(true);
  });

  it('keeps the one audio context it opened and resumes it on the next gesture', () => {
    vi.stubGlobal('AudioContext', FakeAudioContext);
    unlockTableSound();
    expect(FakeAudioContext.opened).toBe(1);
    expect(played.calls).toStrictEqual(['resume']);
  });

  it('stays silent when the player turned the sound off', () => {
    playTableSounds(['win'], false);
    expect(played.calls).toStrictEqual([]);
  });
});
