import type { ActionRecord } from '@domain/action.types';
import { countOwnCards, selectOwnSeat } from './game-screen.core';
import type { GameCache } from './game-cache.core';
import { isTurnHandedToViewer } from './turn-pulse.core';

type MoveSound =
  | 'dice'
  | 'road'
  | 'ship'
  | 'settlement'
  | 'city'
  | 'card'
  | 'trade'
  | 'blocker'
  | 'refused';

type NoticeSound = 'cards' | 'offer' | 'turn' | 'win';

export type TableSound = MoveSound | NoticeSound;

export interface ScheduledSound {
  readonly sound: TableSound;
  readonly startsAt: number;
}

const DICE_LEAD_SECONDS = 1;
const MOVE_LEAD_SECONDS = 0.35;

const SOUND_OF_ENTRY: Readonly<Partial<Record<ActionRecord['action']['type'], MoveSound>>> = {
  roll: 'dice',
  'rush-rolled': 'dice',
  'place-road': 'road',
  'place-ship': 'ship',
  'move-ship': 'ship',
  'place-settlement': 'settlement',
  'place-city': 'city',
  'buy-development-card': 'card',
  'play-development-card': 'card',
  'play-progress-card': 'card',
  'confirm-trade': 'trade',
  'trade-with-bank': 'trade',
  'move-blocker': 'blocker',
  'chase-blocker': 'blocker',
};

function selectMoveSound(before: GameCache, after: GameCache): MoveSound | null {
  const heardThrough = before.log.at(-1)?.revision ?? before.view.revision;
  return after.log
    .filter((record) => record.revision > heardThrough)
    .reduce<MoveSound | null>((sound, record) => SOUND_OF_ENTRY[record.action.type] ?? sound, null);
}

function hasNewOfferFor(before: GameCache, after: GameCache): boolean {
  const own = selectOwnSeat(after.view);
  return after.view.trades.some(
    (offer) =>
      offer.recipients.some((seat) => seat === own) &&
      !before.view.trades.some((known) => known.id === offer.id),
  );
}

function isWonByViewer(before: GameCache, after: GameCache): boolean {
  const own = selectOwnSeat(after.view);
  return own !== null && after.view.winner === own && before.view.winner === null;
}

function selectNotice(
  before: GameCache,
  after: GameCache,
  move: MoveSound | null,
): NoticeSound | null {
  if (isWonByViewer(before, after)) return 'win';
  if (isTurnHandedToViewer(before.view, after.view)) return 'turn';
  if (hasNewOfferFor(before, after)) return 'offer';
  const isReceiving = countOwnCards(after.view) > countOwnCards(before.view);
  return isReceiving && move !== 'trade' ? 'cards' : null;
}

// @FollowsBlueprint core-view-projection
export function listTableSounds(
  before: GameCache | undefined,
  after: GameCache | undefined,
): TableSound[] {
  if (before === undefined || after === undefined) return [];
  const move = selectMoveSound(before, after);
  const notice = selectNotice(before, after, move);
  return [move, notice].filter((sound) => sound !== null);
}

export function scheduleSounds(sounds: readonly TableSound[], startsAt: number): ScheduledSound[] {
  const lead = sounds[0] === 'dice' ? DICE_LEAD_SECONDS : MOVE_LEAD_SECONDS;
  return sounds.map((sound, index) => ({ sound, startsAt: startsAt + index * lead }));
}
