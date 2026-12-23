const TITLE_PREFIX = '# ';
const CODE_FENCE = '```';
const LINE_BREAK = '\n';

function isInsideCodeBlock(linesAbove: readonly string[]): boolean {
  return linesAbove.reduce(
    (isInside, line) => (line.startsWith(CODE_FENCE) ? !isInside : isInside),
    false,
  );
}

// @FollowsBlueprint core-view-projection
export function blankTitleLine(markdown: string): string {
  const lines = markdown.split(LINE_BREAK);
  const titleIndex = lines.findIndex((line) => line.startsWith(TITLE_PREFIX));
  if (isInsideCodeBlock(lines.slice(0, titleIndex))) return markdown;
  return lines.map((line, index) => (index === titleIndex ? '' : line)).join(LINE_BREAK);
}
