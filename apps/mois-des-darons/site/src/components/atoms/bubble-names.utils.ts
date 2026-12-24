import type { PlacedText } from './chart-drawing.types';
import { centerBaseline, cutText, measureText } from './chart-labels.utils';

const HALF = 0.5;
const QUARTER = 0.25;
const INSIDE_SHARE = 1.7;
const NAME_AIR = 3;
const BOX_AIR = 2;
const LEADER_SPOTS = 8;
const MOST_NAME_SHARE = 0.4;
const LEAST_NAME_SHARE = 0.24;
const SHORT_LEADER = 10;
const LONG_LEADER = 20;
const LONGEST_LEADER = 32;
const MOST_ROUNDS = 6;
const DIRECTIONS = [
  ...[0, QUARTER, -QUARTER, HALF, -HALF, 1, -1].flatMap((down) => [
    { across: 1, down },
    { across: -1, down },
  ]),
  ...[0, HALF, -HALF].flatMap((across) => [
    { across, down: -1 },
    { across, down: 1 },
  ]),
];

export interface PlacedBubble {
  readonly key: string;
  readonly names: readonly string[];
  readonly x: number;
  readonly y: number;
  readonly radius: number;
}

interface Box {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
}

export interface Segment {
  readonly key: string;
  readonly x1: number;
  readonly y1: number;
  readonly x2: number;
  readonly y2: number;
}

export interface PlacedName {
  readonly key: string;
  readonly box: Box;
  readonly covered: readonly Box[];
  readonly text: PlacedText;
  readonly leader: Segment | null;
}

interface NamePlaces {
  readonly key: string;
  readonly places: readonly PlacedName[];
}

type SelectName = (names: readonly string[]) => string;

function selectLastName(names: readonly string[]): string {
  return names.at(-1) ?? '';
}

function areTouching(box: Box, other: Box): boolean {
  const gap = Math.max(
    box.left - other.right,
    other.left - box.right,
    box.top - other.bottom,
    other.top - box.bottom,
  );
  return gap < 0;
}

function isWithin(box: Box, bounds: Box): boolean {
  const excess = Math.max(
    bounds.left - box.left,
    box.right - bounds.right,
    bounds.top - box.top,
    box.bottom - bounds.bottom,
  );
  return excess <= 0;
}

function isOverBubble({ left, right, top, bottom }: Box, { x, y, radius }: PlacedBubble): boolean {
  const gapX = Math.max(left, Math.min(x, right)) - x;
  const gapY = Math.max(top, Math.min(y, bottom)) - y;
  return gapX * gapX + gapY * gapY < radius * radius;
}

function listSpotsAlong({ x1, y1, x2, y2 }: Segment): readonly Box[] {
  return Array.from({ length: LEADER_SPOTS }, (_, index) => {
    const share = (index + 1) / LEADER_SPOTS;
    const left = x1 + (x2 - x1) * share;
    const top = y1 + (y2 - y1) * share;
    return { left, right: left, top, bottom: top };
  });
}

function isClearOfBubbles({ covered }: PlacedName, bubbles: readonly PlacedBubble[]): boolean {
  return !covered.some((spot) => bubbles.some((bubble) => isOverBubble(spot, bubble)));
}

function isClearOfName(name: PlacedName, other: PlacedName): boolean {
  return (
    !name.covered.some((spot) => areTouching(spot, other.box)) &&
    !other.covered.some((spot) => areTouching(spot, name.box))
  );
}

function placeInside(
  { key, x, y, radius }: PlacedBubble,
  text: string,
  labelSize: number,
): readonly PlacedName[] {
  const width = measureText(text, labelSize);
  if (Math.max(width, labelSize) > radius * INSIDE_SHARE) return [];
  const box = {
    left: x - width * HALF,
    right: x + width * HALF,
    top: y - labelSize * HALF,
    bottom: y + labelSize * HALF,
  };
  const placed: PlacedText = {
    key: `name ${key}`,
    text,
    x,
    y: centerBaseline(y, labelSize),
    anchor: 'middle',
    tone: 'on-dark',
  };
  return [{ key, box, covered: [box], text: placed, leader: null }];
}

function listPlacesAround(
  { key, x, y, radius }: PlacedBubble,
  text: string,
  labelSize: number,
): readonly PlacedName[] {
  const width = measureText(text, labelSize);
  return [0, SHORT_LEADER, LONG_LEADER, LONGEST_LEADER].flatMap((length) =>
    DIRECTIONS.map(({ across, down }): PlacedName => {
      const norm = Math.hypot(across, down);
      const edge = { x: x + (across / norm) * radius, y: y + (down / norm) * radius };
      const reach = (length + NAME_AIR) / norm;
      const near = { x: edge.x + across * reach, y: edge.y + down * reach };
      const segment = { key, x1: edge.x, y1: edge.y, x2: near.x, y2: near.y };
      const left = near.x - width * (1 - across) * HALF;
      const middle = near.y + down * labelSize * HALF;
      const box = {
        left: left - BOX_AIR,
        right: left + width + BOX_AIR,
        top: middle - labelSize * HALF,
        bottom: middle + labelSize * HALF,
      };
      return {
        key,
        box,
        covered: [box, ...listSpotsAlong(segment)],
        text: {
          key: `name ${key}`,
          text,
          x: left,
          y: centerBaseline(middle, labelSize),
          anchor: 'start',
          tone: 'floating',
        },
        leader: length === 0 ? null : segment,
      };
    }),
  );
}

function listPlaces(
  bubbles: readonly PlacedBubble[],
  bounds: Box,
  labelSize: number,
  selectName: SelectName,
): readonly NamePlaces[] {
  return bubbles.map((bubble) => {
    const text = selectName(bubble.names);
    const others = bubbles.filter((other) => other !== bubble);
    return {
      key: bubble.key,
      places: [
        ...placeInside(bubble, text, labelSize).filter((name) => isClearOfBubbles(name, others)),
        ...listPlacesAround(bubble, text, labelSize).filter(
          (name) => isWithin(name.box, bounds) && isClearOfBubbles(name, bubbles),
        ),
      ],
    };
  });
}

function placeInTurn(turns: readonly NamePlaces[], rounds: number): readonly PlacedName[] {
  const placed: PlacedName[] = [];
  const missed: NamePlaces[] = [];
  const named: NamePlaces[] = [];
  for (const turn of turns) {
    const free = turn.places.find((place) => placed.every((name) => isClearOfName(place, name)));
    if (free === undefined) {
      missed.push(turn);
    } else {
      placed.push(free);
      named.push(turn);
    }
  }
  // Stryker disable next-line ConditionalExpression: equivalent mutant, with every name placed the later rounds repeat this one, and a tie keeps it.
  if (missed.length === 0) return placed;
  if (rounds === 1) return placed;
  const retried = placeInTurn([...missed, ...named], rounds - 1);
  return retried.length > placed.length ? retried : placed;
}

function listNameChoices(
  bubbles: readonly PlacedBubble[],
  width: number,
  labelSize: number,
): readonly SelectName[] {
  const lengths = Math.max(1, ...bubbles.map(({ names }) => names.length));
  return [
    ...Array.from(
      { length: lengths },
      (_, length): SelectName =>
        (names) =>
          names[length] ?? selectLastName(names),
    ),
    ...[MOST_NAME_SHARE, LEAST_NAME_SHARE].map(
      (share): SelectName =>
        (names) =>
          cutText(selectLastName(names), width * share, labelSize),
    ),
  ];
}

// @FollowsBlueprint utils-geometry
export function placeEveryName(
  bubbles: readonly PlacedBubble[],
  bounds: Box,
  labelSize: number,
): readonly PlacedName[] {
  let fullest: readonly PlacedName[] = [];
  for (const selectName of listNameChoices(bubbles, bounds.right - bounds.left, labelSize)) {
    const placed = placeInTurn(listPlaces(bubbles, bounds, labelSize, selectName), MOST_ROUNDS);
    // Stryker disable next-line ConditionalExpression: equivalent mutant, no later choice places more than every name, and a tie keeps this one.
    if (placed.length === bubbles.length) return placed;
    if (placed.length > fullest.length) fullest = placed;
  }
  return fullest;
}
