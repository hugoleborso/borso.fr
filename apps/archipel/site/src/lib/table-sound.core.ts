import type { SeatView } from '@domain/views/seat-view.types';
import { selectOwnSeat } from './game-screen.core';
import { isTurnHandedToViewer } from './turn-pulse.core';

export type TableSound = 'dice' | 'offer' | 'turn' | 'win';

export type ToneWave = 'sine' | 'triangle';

interface Note {
  readonly frequency: number;
  readonly seconds: number;
  readonly wave: ToneWave;
}

export interface ScheduledTone {
  readonly frequency: number;
  readonly wave: ToneWave;
  readonly startsAt: number;
  readonly endsAt: number;
}

const NOTES: Readonly<Record<TableSound, readonly Note[]>> = {
  dice: [
    { frequency: 196, seconds: 0.06, wave: 'triangle' },
    { frequency: 247, seconds: 0.06, wave: 'triangle' },
  ],
  offer: [
    { frequency: 784, seconds: 0.1, wave: 'sine' },
    { frequency: 659, seconds: 0.14, wave: 'sine' },
  ],
  turn: [
    { frequency: 660, seconds: 0.12, wave: 'sine' },
    { frequency: 880, seconds: 0.18, wave: 'sine' },
  ],
  win: [
    { frequency: 523, seconds: 0.14, wave: 'sine' },
    { frequency: 659, seconds: 0.14, wave: 'sine' },
    { frequency: 784, seconds: 0.14, wave: 'sine' },
    { frequency: 1047, seconds: 0.3, wave: 'sine' },
  ],
};

function hasNewOfferFor(before: SeatView, after: SeatView): boolean {
  const own = selectOwnSeat(after);
  return after.trades.some(
    (offer) =>
      offer.recipients.some((seat) => seat === own) &&
      !before.trades.some((known) => known.id === offer.id),
  );
}

function isWonByViewer(before: SeatView, after: SeatView): boolean {
  const own = selectOwnSeat(after);
  return own !== null && after.winner === own && before.winner === null;
}

// @FollowsBlueprint core-view-projection
export function listTableSounds(
  before: SeatView | undefined,
  after: SeatView | undefined,
): TableSound[] {
  if (before === undefined || after === undefined) return [];
  const heard: [TableSound, boolean][] = [
    ['dice', after.diceHistory.length > before.diceHistory.length],
    ['offer', hasNewOfferFor(before, after)],
    ['turn', isTurnHandedToViewer(before, after)],
    ['win', isWonByViewer(before, after)],
  ];
  return heard.filter(([, isHeard]) => isHeard).map(([sound]) => sound);
}

export function scheduleTones(sounds: readonly TableSound[], startsAt: number): ScheduledTone[] {
  const tones: ScheduledTone[] = [];
  let cursor = startsAt;
  for (const note of sounds.flatMap((sound) => NOTES[sound])) {
    const endsAt = cursor + note.seconds;
    tones.push({ frequency: note.frequency, wave: note.wave, startsAt: cursor, endsAt });
    cursor = endsAt;
  }
  return tones;
}
