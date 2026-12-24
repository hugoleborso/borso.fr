/** @DependsOnExternal browser-web-audio */

import { mulberry32 } from '@borso/shared/random/seeded-generator';
import { loadProfile } from './device-profile.store';
import { type ScheduledStrike, scheduleStrikes, type TableSound } from './table-sound.core';

const UNLOCK_EVENTS = ['click', 'keydown', 'touchend'] as const;
const NOISE_SECONDS = 1;
const NOISE_SEED = 7;
const NOISE_SPREAD = 2;
const NOISE_SHARPNESS = 1.1;
const SILENCE = 0.0001;

interface GestureTarget {
  addEventListener: (type: string, listener: () => void) => void;
}

interface TableSpeaker {
  readonly context: AudioContext;
  readonly noise: AudioBuffer;
}

const audio: { speaker: TableSpeaker | null } = { speaker: null };

function buildNoise(context: AudioContext): AudioBuffer {
  const noise = context.createBuffer(1, context.sampleRate * NOISE_SECONDS, context.sampleRate);
  const random = mulberry32(NOISE_SEED);
  noise
    .getChannelData(0)
    .set(Float32Array.from({ length: noise.length }, () => random() * NOISE_SPREAD - 1));
  return noise;
}

function openSpeaker(): TableSpeaker | null {
  if (typeof globalThis.AudioContext !== 'function') return null;
  const context = new AudioContext();
  return { context, noise: buildNoise(context) };
}

// @FollowsBlueprint adapter-external-service
export function unlockTableSound(): void {
  audio.speaker ??= openSpeaker();
  void audio.speaker?.context.resume();
}

export function unlockTableSoundOnGestures(target: GestureTarget = window): void {
  for (const type of UNLOCK_EVENTS) {
    target.addEventListener(type, unlockTableSound);
  }
}

function glide(parameter: AudioParam, strike: ScheduledStrike, endsAt: number): void {
  parameter.setValueAtTime(strike.frequency, strike.startsAt);
  parameter.exponentialRampToValueAtTime(strike.endFrequency, endsAt);
}

function startTone({ context }: TableSpeaker, strike: ScheduledStrike, endsAt: number): AudioNode {
  const oscillator = context.createOscillator();
  glide(oscillator.frequency, strike, endsAt);
  oscillator.start(strike.startsAt);
  oscillator.stop(endsAt);
  return oscillator;
}

function startNoise(speaker: TableSpeaker, strike: ScheduledStrike, endsAt: number): AudioNode {
  const source = speaker.context.createBufferSource();
  source.buffer = speaker.noise;
  const band = speaker.context.createBiquadFilter();
  band.type = 'bandpass';
  band.Q.setValueAtTime(NOISE_SHARPNESS, strike.startsAt);
  glide(band.frequency, strike, endsAt);
  source.connect(band);
  source.start(strike.startsAt);
  source.stop(endsAt);
  return band;
}

function playStrike(speaker: TableSpeaker, strike: ScheduledStrike): void {
  const { context } = speaker;
  const { startsAt, attack, decay, level } = strike;
  const endsAt = startsAt + attack + decay;
  const start = strike.source === 'noise' ? startNoise : startTone;
  const envelope = context.createGain();
  envelope.gain.setValueAtTime(0, startsAt);
  envelope.gain.linearRampToValueAtTime(level, startsAt + attack);
  envelope.gain.exponentialRampToValueAtTime(SILENCE, endsAt);
  start(speaker, strike, endsAt).connect(envelope);
  envelope.connect(context.destination);
}

export function playTableSounds(
  sounds: readonly TableSound[],
  isSoundOn: boolean = loadProfile().isSoundOn,
): void {
  const { speaker } = audio;
  if (speaker === null || !isSoundOn) return;
  for (const strike of scheduleStrikes(sounds, speaker.context.currentTime)) {
    playStrike(speaker, strike);
  }
}
