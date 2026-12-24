import { findTitleLineIndex } from '@domain/markdown-page.core';

const LINE_BREAK = '\n';

// @FollowsBlueprint core-view-projection
export function blankTitleLine(markdown: string): string {
  const lines = markdown.split(LINE_BREAK);
  const titleIndex = findTitleLineIndex(lines);
  return lines.map((line, index) => (index === titleIndex ? '' : line)).join(LINE_BREAK);
}
