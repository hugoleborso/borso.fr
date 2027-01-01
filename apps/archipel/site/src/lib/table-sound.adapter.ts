/** @DependsOnExternal browser-web-audio */

import blockerUrl from '@site/assets/sounds/blocker.mp3?no-inline';
import cardUrl from '@site/assets/sounds/card.mp3?no-inline';
import cardsUrl from '@site/assets/sounds/cards.mp3?no-inline';
import cityUrl from '@site/assets/sounds/city.mp3?no-inline';
import diceUrl from '@site/assets/sounds/dice.mp3?no-inline';
import offerUrl from '@site/assets/sounds/offer.mp3?no-inline';
import refusedUrl from '@site/assets/sounds/refused.mp3?no-inline';
import roadUrl from '@site/assets/sounds/road.mp3?no-inline';
import settlementUrl from '@site/assets/sounds/settlement.mp3?no-inline';
import shipUrl from '@site/assets/sounds/ship.mp3?no-inline';
import tradeUrl from '@site/assets/sounds/trade.mp3?no-inline';
import turnUrl from '@site/assets/sounds/turn.mp3?no-inline';
import winUrl from '@site/assets/sounds/win.mp3?no-inline';
import { loadProfile } from './device-profile.store';
import { scheduleSounds, type TableSound } from './table-sound.core';

const UNLOCK_EVENTS = ['click', 'keydown', 'touchend'] as const;
const DECODING_SAMPLE_RATE = 44_100;
const RUNNING_STATE = 'running';

const SOUND_URLS: Readonly<Record<TableSound, string>> = {
  blocker: blockerUrl,
  card: cardUrl,
  cards: cardsUrl,
  city: cityUrl,
  dice: diceUrl,
  offer: offerUrl,
  refused: refusedUrl,
  road: roadUrl,
  settlement: settlementUrl,
  ship: shipUrl,
  trade: tradeUrl,
  turn: turnUrl,
  win: winUrl,
};

interface GestureTarget {
  addEventListener: (type: string, listener: () => void) => void;
}

interface TableAudio {
  context: AudioContext | null;
  readonly requested: Set<string>;
  readonly recordings: Map<string, AudioBuffer>;
}

const audio: TableAudio = { context: null, requested: new Set(), recordings: new Map() };

async function loadRecording(decoder: BaseAudioContext, sound: string, url: string): Promise<void> {
  try {
    const response = await fetch(url, { priority: 'low' });
    if (!response.ok) throw new Error(`the sound answered ${response.status}`);
    audio.recordings.set(sound, await decoder.decodeAudioData(await response.arrayBuffer()));
  } catch (error) {
    audio.requested.delete(sound);
    console.warn('table sound not loaded', sound, error);
  }
}

// @FollowsBlueprint adapter-external-service
export function loadTableSounds(isSoundOn: boolean = loadProfile().isSoundOn): void {
  if (!isSoundOn || typeof globalThis.OfflineAudioContext !== 'function') return;
  const missing = Object.entries(SOUND_URLS).filter(([sound]) => !audio.requested.has(sound));
  if (missing.length === 0) return;
  const decoder = new OfflineAudioContext(1, 1, DECODING_SAMPLE_RATE);
  for (const [sound, url] of missing) {
    audio.requested.add(sound);
    // eslint-disable-next-line borso/no-request-fan-out-in-site -- the items are the fixed files of SOUND_URLS, served by the CDN and cached for good, and no request reaches the API
    void loadRecording(decoder, sound, url);
  }
}

// @FollowsBlueprint adapter-external-service
export function unlockTableSound(): void {
  if (typeof globalThis.AudioContext !== 'function') return;
  audio.context ??= new AudioContext();
  void audio.context.resume();
}

export function unlockTableSoundOnGestures(target: GestureTarget = window): void {
  for (const type of UNLOCK_EVENTS) {
    target.addEventListener(type, unlockTableSound);
  }
}

export function playTableSounds(
  sounds: readonly TableSound[],
  isSoundOn: boolean = loadProfile().isSoundOn,
): void {
  const { context } = audio;
  if (!isSoundOn) return;
  if (context?.state !== RUNNING_STATE) return;
  for (const { sound, startsAt } of scheduleSounds(sounds, context.currentTime)) {
    const recording = audio.recordings.get(sound);
    if (recording === undefined) continue;
    const source = context.createBufferSource();
    source.buffer = recording;
    source.connect(context.destination);
    source.start(startsAt);
  }
}
