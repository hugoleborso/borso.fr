/** @DependsOnExternal browser-web-audio */

import { loadProfile } from './device-profile.store';
import { scheduleTones, type TableSound } from './table-sound.core';

export const TONE_GAIN = 0.12;

const UNLOCK_EVENTS = ['click', 'keydown', 'touchend'] as const;

interface ToneNode {
  connect(destination: unknown): unknown;
}

interface ToneOscillator extends ToneNode {
  type: string;
  readonly frequency: { value: number };
  start: (time: number) => void;
  stop: (time: number) => void;
}

interface ToneGain extends ToneNode {
  readonly gain: {
    setValueAtTime: (value: number, time: number) => unknown;
    linearRampToValueAtTime: (value: number, time: number) => unknown;
  };
}

export interface SoundContext {
  readonly currentTime: number;
  readonly destination: unknown;
  createOscillator: () => ToneOscillator;
  createGain: () => ToneGain;
  resume: () => Promise<void>;
}

interface GestureTarget {
  addEventListener: (type: string, listener: () => void) => void;
}

const audio: { context: SoundContext | null } = { context: null };

function openBrowserContext(): SoundContext | null {
  return typeof globalThis.AudioContext === 'function' ? new AudioContext() : null;
}

// @FollowsBlueprint adapter-external-service
export function unlockTableSound(
  openContext: () => SoundContext | null = openBrowserContext,
): void {
  audio.context ??= openContext();
  void audio.context?.resume();
}

export function unlockTableSoundOnGestures(target: GestureTarget = window): void {
  for (const type of UNLOCK_EVENTS) {
    target.addEventListener(type, () => {
      unlockTableSound();
    });
  }
}

export function playTableSounds(
  sounds: readonly TableSound[],
  isSoundOn: boolean = loadProfile().isSoundOn,
): void {
  const context = audio.context;
  if (context === null || !isSoundOn) return;
  for (const tone of scheduleTones(sounds, context.currentTime)) {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = tone.wave;
    oscillator.frequency.value = tone.frequency;
    gain.gain.setValueAtTime(TONE_GAIN, tone.startsAt);
    gain.gain.linearRampToValueAtTime(0, tone.endsAt);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start(tone.startsAt);
    oscillator.stop(tone.endsAt);
  }
}
