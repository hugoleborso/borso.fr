import type { PlayerColour } from '@domain/game-settings.types';
import { type GainedCard, listShownCards, type LogPart } from './log-entries.core';
import { estimateTextEms } from './text-room.utils';

export interface LogSeat {
  readonly name: string;
  readonly colour: PlayerColour;
  readonly isBot: boolean;
}

export interface LineFit {
  readonly parts: readonly LogPart[];
  readonly isOverfull: boolean;
  readonly card: string;
  readonly room: string;
}

interface CardScale {
  readonly size: number;
  readonly copyGap: number;
  readonly partGap: number;
}

const MOST_DRAWN_COPIES = 2;
const MOST_CARDS_IN_ONE_LINE = 3;

const LARGE_CARDS: CardScale = { size: 26, copyGap: 0.23, partGap: 0.3 };
const SMALL_CARDS: CardScale = { size: 20, copyGap: 0.1, partGap: 0.3 };
const CARD_SIZE_IN_THREE_ROWS = 12;
const MOST_ROWS = 3;
const MOST_CARDS_IN_A_ROW_OF_WHOLE_GAINS = 13;
const OVERFULL_PART_GAP = 0.15;
const PART_GAP_PIXELS = 6;
const KIND_GAP = 0.2;
const KIND_GAP_PIXELS = 4;
const FACE_PIXELS = 20;
const DICE_PIXELS = 19;
const COUNT_PIXELS = 14;
const ROUNDING_PIXELS = 1;
const MOST_MARKS_IN_AN_OFFER = 6;
const FULL_SIZE_ONCE_IT_FITS = 1000;

export function countDrawnCopies(count: number): number {
  return count > MOST_DRAWN_COPIES ? 1 : count;
}

function measurePart(part: LogPart): number {
  if (part.kind !== 'cards' && part.kind !== 'gain') return 0;
  const cards = part.kind === 'cards' ? listShownCards(part.cards) : part.cards;
  const drawn = cards.reduce((total, { count }) => total + countDrawnCopies(count), 0);
  return part.kind === 'gain' && part.seat !== null ? drawn + 1 : drawn;
}

// @FollowsBlueprint core-decision
export function isLineCrowded(parts: readonly LogPart[]): boolean {
  return parts.reduce((total, part) => total + measurePart(part), 0) > MOST_CARDS_IN_ONE_LINE;
}

function sum(widths: readonly number[]): number {
  return widths.reduce((total, width) => total + width, 0);
}

export function isOfferCrowded(kinds: readonly GainedCard[]): boolean {
  return sum(kinds.map(({ count }) => Math.min(count, MOST_DRAWN_COPIES))) > MOST_MARKS_IN_AN_OFFER;
}

function measureKind({ count }: GainedCard, size: number, copyGap: number): number {
  const copies = countDrawnCopies(count);
  const drawn = copies * size + (copies - 1) * copyGap * size;
  if (copies === count) return drawn;
  return drawn + copyGap * size + estimateTextEms(String(count)) * Math.min(size, COUNT_PIXELS);
}

function measureBlocks(part: LogPart, size: number, copyGap: number): number[] {
  const face = Math.min(size, FACE_PIXELS);
  const kindGap = Math.min(KIND_GAP * size, KIND_GAP_PIXELS);
  if (part.kind === 'dice') {
    return [estimateTextEms(part.dice.join(' + ')) * Math.min(size, DICE_PIXELS)];
  }
  if (part.kind === 'cards') {
    return listShownCards(part.cards).map((kind) => measureKind(kind, size, copyGap));
  }
  if (part.kind !== 'gain') return [face];
  const kinds = part.cards.map((kind) => measureKind(kind, size, copyGap));
  const blocks = part.seat === null ? kinds : [face, ...kinds];
  return [sum(blocks) + (blocks.length - 1) * kindGap];
}

function measureLongestRow(blocks: readonly number[], gap: number, rows: number): number {
  const whole = sum(blocks) + Math.max(0, blocks.length - 1) * gap;
  if (rows === 1) return whole;
  const splits = blocks.map((_block, index) =>
    Math.max(
      measureLongestRow(blocks.slice(0, index), gap, 1),
      measureLongestRow(blocks.slice(index), gap, rows - 1),
    ),
  );
  return Math.min(whole, ...splits);
}

function measureRowOf(
  parts: readonly LogPart[],
  { size, copyGap, partGap }: CardScale,
  rows: number,
): number {
  const blocks = parts.flatMap((part) => measureBlocks(part, size, copyGap));
  return measureLongestRow(blocks, Math.min(partGap * size, PART_GAP_PIXELS), rows);
}

function splitGain(part: LogPart): readonly LogPart[] {
  if (part.kind !== 'gain') return [part];
  return part.cards.map((kind, index) => ({
    kind: 'gain',
    seat: index === 0 ? part.seat : null,
    cards: [kind],
  }));
}

export function fitLine(whole: readonly LogPart[]): LineFit {
  const scale = isLineCrowded(whole) ? SMALL_CARDS : LARGE_CARDS;
  const isOverfull =
    measureRowOf(whole, { ...scale, size: 1 }, MOST_ROWS) > MOST_CARDS_IN_A_ROW_OF_WHOLE_GAINS;
  const parts = isOverfull ? whole.flatMap(splitGain) : whole;
  const partGap = isOverfull ? OVERFULL_PART_GAP : scale.partGap;
  const measureRow = (size: number, rows: number) =>
    measureRowOf(parts, { ...scale, size, partGap }, rows);
  const sizes = [scale.size, SMALL_CARDS.size, CARD_SIZE_IN_THREE_ROWS].map((size, index) => {
    const shrunk = `100cqw / ${measureRow(1, index + 1)}`;
    const full = `(100cqw - ${measureRow(size, index + 1)}px) * ${FULL_SIZE_ONCE_IT_FITS}`;
    return `min(${size}px, max(${shrunk}, ${full}))`;
  });
  return {
    parts,
    isOverfull,
    card: `max(${sizes.join(', ')})`,
    room: `${measureRow(scale.size, 1) + ROUNDING_PIXELS}px`,
  };
}

export interface LogLineFacts {
  readonly actor: LogSeat | null;
  readonly parts: readonly LogPart[];
  readonly isRefusal: boolean;
  readonly isCompact: boolean;
}

export interface LogLineView {
  readonly namedActor: LogSeat | null;
  readonly isSmall: boolean;
  readonly isBetweenSeats: boolean;
  readonly fit: LineFit | null;
}

// @FollowsBlueprint core-view-projection
export function describeLogLine(facts: LogLineFacts): LogLineView {
  const { actor, parts, isRefusal, isCompact } = facts;
  const isBetweenSeats = isCompact && parts.some((part) => part.kind === 'seat');
  return {
    namedActor: isRefusal && isCompact ? null : actor,
    isSmall: isLineCrowded(parts),
    isBetweenSeats,
    fit: isCompact && !isRefusal && !isBetweenSeats ? fitLine(parts) : null,
  };
}
