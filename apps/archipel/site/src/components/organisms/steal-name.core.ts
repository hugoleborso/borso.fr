import { estimateLongestPartEms } from '@site/lib/text-room.utils';

export type StealNameSize = 'usual' | 'small' | 'smallest';

interface NameStep {
  readonly size: StealNameSize;
  readonly letterPixels: number;
}

const SHEET_ROOM_AT_375_PIXELS = 351;
const GAP_PIXELS = 8;
const CARD_PADDING_PIXELS = 8;
const NAME_STEPS: readonly NameStep[] = [
  { size: 'usual', letterPixels: 14 },
  { size: 'small', letterPixels: 13 },
  { size: 'smallest', letterPixels: 12 },
];

// @FollowsBlueprint core-decision
export function deriveStealNameRoom(cardsPerRow: number): number {
  const gaps = GAP_PIXELS * (cardsPerRow - 1);
  return (SHEET_ROOM_AT_375_PIXELS - gaps) / cardsPerRow - CARD_PADDING_PIXELS;
}

export function selectStealNameSize(name: string, roomPixels: number): StealNameSize {
  const ems = estimateLongestPartEms(name, 'figtree');
  return (
    NAME_STEPS.find(({ letterPixels }) => ems * letterPixels <= roomPixels)?.size ?? 'smallest'
  );
}
