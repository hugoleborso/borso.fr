import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  loadTableSounds,
  playTableSounds,
  unlockTableSound,
  unlockTableSoundOnGestures,
} from './table-sound.adapter';

const EVERY_SOUND_COUNT = 13;
const calls: string[] = [];
const speaker = { state: 'suspended', opened: 0 };
const decoders = { opened: 0 };

async function resumeAudio(): Promise<void> {
  speaker.state = 'running';
  await Promise.resolve();
}

class FakeAudioContext {
  readonly currentTime = 1;
  readonly destination = 'speakers';
  readonly resume = resumeAudio;

  constructor() {
    speaker.opened += 1;
  }

  get state() {
    return speaker.state;
  }

  createBufferSource() {
    const source = {
      buffer: null,
      connect: (target: string) => calls.push(`${String(source.buffer)} -> ${target}`),
      start: (time: number) => calls.push(`${String(source.buffer)} at ${time.toFixed(2)}`),
    };
    return source;
  }
}

class FakeOfflineAudioContext {
  constructor() {
    decoders.opened += 1;
  }

  readonly decodeAudioData = async (encoded: ArrayBuffer) =>
    await Promise.resolve(new TextDecoder().decode(encoded));
}

function readSoundName(url: string): string {
  return /(\w+)\.mp3/.exec(url)?.[1] ?? url;
}

function answerWithName(url: string): Response {
  return new Response(readSoundName(url));
}

function stubFetch(answer: (url: string) => Response) {
  const fetchStub = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(
    async (url) => await Promise.resolve(answer(url)),
  );
  vi.stubGlobal('fetch', fetchStub);
  return fetchStub;
}

async function settle(): Promise<void> {
  await new Promise((resolve) => {
    setTimeout(resolve, 20);
  });
}

afterEach(() => {
  calls.length = 0;
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

// @FollowsBlueprint test-node-adapter
describe('table sounds, in order, because a page opens one audio context', () => {
  it('asks for no file on a browser without Web Audio, nor with the sound off', () => {
    const fetchStub = stubFetch(answerWithName);
    loadTableSounds(true);
    vi.stubGlobal('OfflineAudioContext', FakeOfflineAudioContext);
    loadTableSounds(false);
    expect(fetchStub).not.toHaveBeenCalled();
  });

  it('plays nothing before a gesture has unlocked audio, nor without Web Audio', () => {
    unlockTableSound();
    playTableSounds(['turn'], true);
    expect(calls).toStrictEqual([]);
  });

  it('unlocks one audio context on the first click, key or touch, and stays silent rather than late', () => {
    vi.stubGlobal('AudioContext', FakeAudioContext);
    const listeners = new Map<string, () => void>();
    unlockTableSoundOnGestures({
      addEventListener: (type, listener) => {
        listeners.set(type, listener);
      },
    });
    expect([...listeners.keys()]).toStrictEqual(['click', 'keydown', 'touchend']);
    listeners.get('touchend')?.();
    listeners.get('click')?.();
    expect(speaker).toStrictEqual({ state: 'running', opened: 1 });
    playTableSounds(['dice', 'cards'], true);
    expect(calls).toStrictEqual([]);
  });

  it('downloads each recording once, and asks again only for one that failed', async () => {
    vi.stubGlobal('OfflineAudioContext', FakeOfflineAudioContext);
    const warn = vi.spyOn(console, 'warn').mockReturnValue();
    const failing = stubFetch((url) =>
      readSoundName(url) === 'win' ? new Response(null, { status: 503 }) : answerWithName(url),
    );
    loadTableSounds(true);
    loadTableSounds(true);
    await settle();
    expect(failing).toHaveBeenCalledTimes(EVERY_SOUND_COUNT);
    expect(new Set(failing.mock.calls.map(([url]) => url)).size).toBe(EVERY_SOUND_COUNT);
    expect(decoders.opened).toBe(1);
    expect(failing.mock.calls.every(([, init]) => init?.priority === 'low')).toBe(true);
    expect(warn.mock.calls).toStrictEqual([
      ['table sound not loaded', 'win', new Error('the sound answered 503')],
    ]);
    playTableSounds(['win'], true);
    expect(calls).toStrictEqual([]);
    const retried = stubFetch(answerWithName);
    loadTableSounds(true);
    await settle();
    expect(retried.mock.calls.map(([url]) => readSoundName(url))).toStrictEqual(['win']);
  });

  it('plays the recording of each sound, the second after the first', () => {
    playTableSounds(['dice', 'win'], true);
    expect(calls).toStrictEqual([
      'dice -> speakers',
      'dice at 1.00',
      'win -> speakers',
      'win at 2.00',
    ]);
  });

  it('stays silent while the phone suspends its audio, or once the player turned the sound off', () => {
    playTableSounds(['win'], false);
    speaker.state = 'suspended';
    playTableSounds(['win'], true);
    expect(calls).toStrictEqual([]);
  });
});
