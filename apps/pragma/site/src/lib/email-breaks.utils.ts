export interface EmailSegment {
  readonly start: number;
  readonly text: string;
}

const ZERO_WIDTH_SPACE = '\u200B';
const SEGMENT_PATTERN = /@?[^@._-]*[._-]*/g;

// @FollowsBlueprint utils-pure-module
export function splitEmailAtBreaks(address: string): readonly EmailSegment[] {
  return [...address.matchAll(SEGMENT_PATTERN)]
    .map((match) => ({ start: match.index, text: match[0] }))
    .filter((segment) => segment.text.length > 0);
}

export function allowEmailBreaks(address: string): string {
  return splitEmailAtBreaks(address)
    .map((segment) => segment.text)
    .join(ZERO_WIDTH_SPACE);
}
