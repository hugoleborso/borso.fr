const LEAST_LARGE_PX = 17;
const LEAST_SHARE = 0.5;
const ROUNDING_PX = 0.5;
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

export const isInlineDisplay = (display: string): boolean => /^(?:inline|contents)$/u.test(display);

export const isRowDisplay = (display: string): boolean => /flex|grid/u.test(display);

export const isMoved = (moves: readonly string[]): boolean => moves.some((move) => move !== 'none');

export function isOverflowMeant(overflowX: string, textOverflow: string): boolean {
  return ['auto', 'scroll'].includes(overflowX) || textOverflow === 'ellipsis';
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
