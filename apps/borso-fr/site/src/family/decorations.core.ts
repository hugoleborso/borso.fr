export type DrawUnit = () => number;

type CustomProperties = Readonly<Record<`--${string}`, string>>;

interface TitleLetter {
  readonly character: string;
  readonly position: number;
}

export interface TitleWord {
  readonly spaceBefore: string;
  readonly letters: readonly TitleLetter[];
}

interface TapPoint {
  readonly clientX: number;
  readonly clientY: number;
}

const WORD_SEPARATOR = ' ';
const SQUISH_ANIMATION = 'image-squish';
const MINIMUM_SIZE_PX = 20;
const SIZE_SPREAD_PX = 24;
const MINIMUM_FALL_SECONDS = 4;
const FALL_SECONDS_SPREAD = 4;
const MINIMUM_SWAY_SECONDS = 1;
const SWAY_SECONDS_SPREAD = 1.5;
const MAXIMUM_SWAY_PX = 30;
const MAXIMUM_SPIN_TURNS = 2;
const FULL_WIDTH_PERCENT = 100;
const BURST_COUNT = 14;
const BURST_SIZE_PX = 36;
const MINIMUM_BURST_DISTANCE_PX = 80;
const BURST_DISTANCE_SPREAD_PX = 120;
const BURST_ANGLE_SPREAD_RADIANS = 0.4;
const FULL_TURN_RADIANS = Math.PI + Math.PI;
const EVEN_ODDS = 0.5;

function selectSign(drawUnit: DrawUnit): number {
  return drawUnit() < EVEN_ODDS ? -1 : 1;
}

// @FollowsBlueprint core-projection
export function listTitleWords(title: string): TitleWord[] {
  let position = 0;
  return title.split(WORD_SEPARATOR).map((word, index) => {
    const letters: TitleLetter[] = [];
    for (const character of word) letters.push({ character, position: position++ });
    position++;
    return { spaceBefore: index === 0 ? '' : WORD_SEPARATOR, letters };
  });
}

export function isSquishOver(endedAnimation: string): boolean {
  return endedAnimation === SQUISH_ANIMATION;
}

export function composeRainProperties(drawUnit: DrawUnit): CustomProperties {
  const fallSeconds = MINIMUM_FALL_SECONDS + drawUnit() * FALL_SECONDS_SPREAD;
  return {
    '--left': `${drawUnit() * FULL_WIDTH_PERCENT}%`,
    '--size': `${MINIMUM_SIZE_PX + drawUnit() * SIZE_SPREAD_PX}px`,
    '--fall-duration': `${fallSeconds}s`,
    '--fall-delay': `${-drawUnit() * fallSeconds}s`,
    '--spin': `${selectSign(drawUnit) * drawUnit() * MAXIMUM_SPIN_TURNS}turn`,
    '--sway-duration': `${MINIMUM_SWAY_SECONDS + drawUnit() * SWAY_SECONDS_SPREAD}s`,
    '--sway': `${drawUnit() * MAXIMUM_SWAY_PX}px`,
  };
}

export function listBurstProperties(tap: TapPoint, drawUnit: DrawUnit): CustomProperties[] {
  return Array.from({ length: BURST_COUNT }, (_, index) => {
    const angle =
      (index / BURST_COUNT) * FULL_TURN_RADIANS + drawUnit() * BURST_ANGLE_SPREAD_RADIANS;
    const distance = MINIMUM_BURST_DISTANCE_PX + drawUnit() * BURST_DISTANCE_SPREAD_PX;
    return {
      '--x': `${tap.clientX}px`,
      '--y': `${tap.clientY}px`,
      '--size': `${BURST_SIZE_PX}px`,
      '--dx': `${Math.cos(angle) * distance}px`,
      '--dy': `${Math.sin(angle) * distance}px`,
      '--spin': `${selectSign(drawUnit)}turn`,
    };
  });
}
