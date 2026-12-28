const LEAST_LARGE_PX = 17;
const LEAST_SHARE = 0.5;
const ROUNDING_PX = 1;
const HUNDREDTHS = 100;
const HIDDEN_PX = 1;

export interface Span {
  readonly left: number;
  readonly right: number;
}

export interface FittedSize {
  readonly share: number;
  readonly fontSize: string;
}

export const isInlineDisplay = (display: string): boolean =>
  ['inline', 'contents'].includes(display);

export function isPushing(
  { display, flexDirection }: { readonly display: string; readonly flexDirection: string },
  innerDisplay = 'inline',
): boolean {
  const isRow = display.endsWith('flex') && !flexDirection.startsWith('column');
  return isRow || display.endsWith('grid') || innerDisplay.startsWith('inline');
}

export function isTilted(transform: string, rotate: string): boolean {
  const [, sideways = '0'] = transform.split(',');
  return rotate !== 'none' || Number.parseFloat(sideways) !== 0;
}

export const isMoved = (moves: readonly string[]): boolean => moves.some((move) => move !== 'none');

const countUntil = (index: number, all: number): number => (index === -1 ? all : index);

export function countHolders(
  holders: readonly { readonly overflowX: string; readonly position: string }[],
): number {
  const scroller = holders.findIndex(({ overflowX }) => ['auto', 'scroll'].includes(overflowX));
  const last = holders.findIndex(
    ({ overflowX, position }) =>
      ['hidden', 'clip'].includes(overflowX) || ['absolute', 'fixed'].includes(position),
  );
  return Math.min(countUntil(scroller, holders.length), countUntil(last, holders.length) + 1);
}

export function isLargeText(texts: readonly string[], fontSize: string): boolean {
  return Number.parseFloat(fontSize) >= LEAST_LARGE_PX && texts.some((text) => text.trim() !== '');
}

export const isHidden = ({ left, right }: Span): boolean => right - left <= HIDDEN_PX;

export function joinSpans(spans: readonly Span[]): Span {
  const seen = spans.filter(({ left, right }) => right > left);
  return {
    left: Math.min(...seen.map(({ left }) => left)),
    right: Math.max(...seen.map(({ right }) => right)),
  };
}

export interface Holder extends Span {
  readonly margins: readonly [left: string, right: string];
  readonly isInline: boolean;
  readonly isMoved: boolean;
}

const readPull = (margin: string): number => Math.max(0, -Number.parseFloat(margin));

export function layRooms(holders: readonly Holder[]): readonly Span[] {
  const moved = holders.findIndex((holder) => holder.isMoved);
  const still = holders.slice(0, countUntil(moved, holders.length) + 1);
  const laid = still.map(({ left, right, isInline }, index) => {
    const inside = still.slice(0, index).map(({ margins }) => margins.map(readPull));
    return {
      left: inside.reduce((edge, [pull = 0]) => edge - pull, left),
      right: inside.reduce((edge, [, pull = 0]) => edge + pull, right),
      isInline,
    };
  });
  return laid.filter(({ isInline }) => !isInline);
}

// @FollowsBlueprint core-decision
export function computeShare(ink: Span, boxes: readonly Span[]): number {
  const outside = boxes.map(
    ({ left, right }) => Math.max(0, left - ink.left) + Math.max(0, ink.right - right),
  );
  const widest = Math.max(0, ...outside);
  const width = ink.right - ink.left;
  return widest <= ROUNDING_PX || boxes.some(isHidden) ? 1 : (width - widest) / width;
}

export function shrink(fontSize: string, already: number, share: number): FittedSize {
  const next = Math.max(LEAST_SHARE, already * share);
  const pixels = (Number.parseFloat(fontSize) / already) * next;
  return { share: next, fontSize: `${String(Math.floor(pixels * HUNDREDTHS) / HUNDREDTHS)}px` };
}
