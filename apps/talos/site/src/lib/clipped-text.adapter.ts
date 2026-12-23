import { selectWholeLinesHeight, type TextLine } from './whole-lines.core';

export const CLIPPED_ATTRIBUTE = 'data-clipped';

const ROUNDING_TOLERANCE_PX = 1;

function* readTextLines(element: HTMLElement): Generator<TextLine> {
  const { top } = element.getBoundingClientRect();
  const texts = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  while (texts.nextNode() !== null) {
    range.selectNodeContents(texts.currentNode);
    for (const line of range.getClientRects()) {
      yield { top: line.top - top, bottom: line.bottom - top };
    }
  }
}

function clipAtWholeLines(element: HTMLElement): void {
  const hint = element.closest('[data-long-text]')?.querySelector<HTMLElement>('[data-read-all]');
  const roomWithoutHint = element.clientHeight + (hint?.offsetHeight ?? 0);
  const isClipped = element.scrollHeight > roomWithoutHint + ROUNDING_TOLERANCE_PX;
  element.toggleAttribute(CLIPPED_ATTRIBUTE, isClipped);
  if (!isClipped) {
    element.style.removeProperty('clip-path');
    return;
  }
  const height = selectWholeLinesHeight([...readTextLines(element)], element.clientHeight);
  element.style.setProperty(
    'clip-path',
    `inset(0px 0px ${String(element.clientHeight - height)}px)`,
  );
}

// @FollowsBlueprint ref-callback-browser-api
export function trackClippedText(element: HTMLElement | null): (() => void) | undefined {
  if (element === null) return undefined;
  clipAtWholeLines(element);
  const observer = new ResizeObserver(() => clipAtWholeLines(element));
  observer.observe(element);
  for (const child of element.children) observer.observe(child);
  return () => observer.disconnect();
}
