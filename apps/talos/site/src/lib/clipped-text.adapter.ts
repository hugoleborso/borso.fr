import { selectWholeLinesHeight, type TextLine } from './whole-lines.core';

export const CLIPPED_ATTRIBUTE = 'data-clipped';
export const TOO_WIDE_ATTRIBUTE = 'data-too-wide';

const ROUNDING_TOLERANCE_PX = 1;
const BOX_SELECTOR = 'blockquote, pre';
const WRITTEN_LINE = /\S.*/g;

function* readTextLines(element: HTMLElement): Generator<TextLine> {
  const { top } = element.getBoundingClientRect();
  const texts = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  while (texts.nextNode() !== null) {
    range.selectNodeContents(texts.currentNode);
    for (const written of range.toString().matchAll(WRITTEN_LINE)) {
      range.setStart(texts.currentNode, written.index);
      range.setEnd(texts.currentNode, written.index + written[0].length);
      for (const line of range.getClientRects()) {
        yield { top: line.top - top, bottom: line.bottom - top };
      }
    }
  }
}

function readBoxBottoms(element: HTMLElement): number[] {
  const { top } = element.getBoundingClientRect();
  return Array.from(
    element.querySelectorAll(BOX_SELECTOR),
    (box) => box.getBoundingClientRect().bottom - top,
  );
}

function markTooWideTables(element: HTMLElement): void {
  for (const table of element.querySelectorAll('table')) {
    table.removeAttribute(TOO_WIDE_ATTRIBUTE);
    table.toggleAttribute(TOO_WIDE_ATTRIBUTE, table.scrollWidth > table.clientWidth);
  }
}

function skipHiddenLinks(element: HTMLElement, shownHeight: number): void {
  const { top } = element.getBoundingClientRect();
  for (const link of element.querySelectorAll('a')) {
    const firstLine = link.getClientRects()[0];
    const isHidden = firstLine !== undefined && firstLine.bottom - top > shownHeight;
    link.toggleAttribute('inert', isHidden);
  }
}

function clipAtWholeLines(element: HTMLElement): void {
  markTooWideTables(element);
  const hint = element.closest('[data-long-text]')?.querySelector<HTMLElement>('[data-read-all]');
  const roomWithoutHint = element.clientHeight + (hint?.offsetHeight ?? 0);
  const isClipped = element.scrollHeight > roomWithoutHint + ROUNDING_TOLERANCE_PX;
  element.toggleAttribute(CLIPPED_ATTRIBUTE, isClipped);
  if (!isClipped) {
    element.style.removeProperty('clip-path');
    skipHiddenLinks(element, Infinity);
    return;
  }
  const height = selectWholeLinesHeight(
    [...readTextLines(element)],
    readBoxBottoms(element),
    element.clientHeight,
  );
  element.style.setProperty(
    'clip-path',
    `inset(0px 0px ${String(element.clientHeight - height)}px)`,
  );
  skipHiddenLinks(element, height);
}

// @FollowsBlueprint ref-callback-browser-api
export function watchLayout(elements: Iterable<Element>, onChange: () => void): () => void {
  const observer = new ResizeObserver(onChange);
  for (const element of elements) observer.observe(element);
  document.fonts.addEventListener('loadingdone', onChange);
  return () => {
    observer.disconnect();
    document.fonts.removeEventListener('loadingdone', onChange);
  };
}

// @FollowsBlueprint ref-callback-browser-api
export function trackClippedText(element: HTMLElement | null): (() => void) | undefined {
  if (element === null) return undefined;
  clipAtWholeLines(element);
  return watchLayout([element, ...element.children], () => clipAtWholeLines(element));
}
