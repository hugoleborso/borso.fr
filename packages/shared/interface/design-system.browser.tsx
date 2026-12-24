import type { ComponentType, ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import '@app-translations';
import '@app/styles/tokens.css';
import './marked-scrolling.css';
import { designSystem } from '@app/components/design-system.setup';
import type { SheetProps, TextViewerProps } from './design-system.types';
import { PHONE_SIZE, SCREEN_SIZES, type ScreenSize } from './screen-sizes.core';
import { measureScrolling } from './scroll-measure.core';
import { listScrollFaults } from './scroll-verdict.core';

const TITLE = 'Seven Nation Army';
const LAST = 'last-element';
const SHORT_COUNT = 2;
const LONG_COUNT = 80;
const SHORT_PHONE_SIZE = { ...PHONE_SIZE, height: 600 };
const { ScrollList, TextViewer, Sheet } = designSystem;

const drawnRoots: Root[] = [];

function listKeys(count: number): readonly string[] {
  return Array.from({ length: count }, (_, index) => `row-${String(index)}`);
}

function drawRows(count: number): ReactNode {
  return listKeys(count).map((key, index) => (
    <li key={key} data-testid={index === count - 1 ? LAST : undefined}>
      {key}
    </li>
  ));
}

function drawParagraphs(count: number): ReactNode {
  return listKeys(count).map((key, index) => (
    <p key={key} data-testid={index === count - 1 ? LAST : undefined}>
      {key}
    </p>
  ));
}

function findMarked(mark: string): HTMLElement {
  const marked = document.querySelector<HTMLElement>(`[data-scrolls="${mark}"]`);
  if (marked === null) throw new Error(`nothing carries data-scrolls="${mark}"`);
  return marked;
}

function findLast(): Element {
  const last = document.querySelector(`[data-testid="${LAST}"]`);
  if (last === null) throw new Error('the last element is not drawn');
  return last;
}

function isInView(element: Element): boolean {
  const box = element.getBoundingClientRect();
  return box.height > 0 && box.top >= -1 && box.bottom <= window.innerHeight + 1;
}

function isReachedIn(scroller: HTMLElement): boolean {
  scroller.scrollTo({ top: scroller.scrollHeight, behavior: 'instant' });
  const { bottom } = scroller.getBoundingClientRect();
  return isInView(findLast()) && findLast().getBoundingClientRect().bottom <= bottom + 1;
}

function listFaults(): readonly string[] {
  return listScrollFaults(measureScrolling(window), true);
}

function listUnmarkedScrollers(): readonly string[] {
  return measureScrolling(window)
    .filter(({ isPage, isScrollable, mark, contentPx, viewPx }) =>
      isPage ? contentPx > viewPx + 1 : isScrollable && mark === null,
    )
    .map(({ element }) => element);
}

function draw(piece: ReactNode): void {
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  drawnRoots.push(root);
  flushSync(() => {
    root.render(piece);
  });
}

function waitForFrame(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => {
      resolve();
    });
  });
}

async function resizeScreen({ width, height }: ScreenSize): Promise<void> {
  await page.viewport(width, height);
  await waitForFrame();
  await waitForFrame();
}

function closeNothing(): void {
  return undefined;
}

afterEach(() => {
  for (const root of drawnRoots.splice(0)) root.unmount();
  document.body.replaceChildren();
});

function drawList(count: number): void {
  draw(
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh' }}>
      <h1 style={{ flexShrink: 0 }}>{TITLE}</h1>
      <ScrollList label={TITLE}>{drawRows(count)}</ScrollList>
    </div>,
  );
}

function drawViewer(Viewer: ComponentType<TextViewerProps>, count: number): void {
  draw(
    <Viewer title={TITLE} onClose={closeNothing}>
      {drawParagraphs(count)}
    </Viewer>,
  );
}

function drawSheet(Panel: ComponentType<SheetProps>, content: ReactNode): void {
  draw(
    <Panel title={TITLE} onClose={closeNothing}>
      {content}
    </Panel>,
  );
}

function drawAction(): ReactNode {
  return (
    <button type="button" data-testid="action" style={{ flexShrink: 0 }}>
      {TITLE}
    </button>
  );
}

describe.each(SCREEN_SIZES)('the design system at $width x $height', (size) => {
  beforeEach(async () => {
    await resizeScreen(size);
  });

  it('keeps a short list still', () => {
    drawList(SHORT_COUNT);
    const list = findMarked('list');
    expect(list.scrollHeight).toBeLessThanOrEqual(list.clientHeight + 1);
    expect(isInView(findLast())).toBe(true);
    expect(listFaults()).toEqual([]);
  });

  it('scrolls a long list to its last element, and nothing around it', () => {
    drawList(LONG_COUNT);
    expect(isInView(findLast())).toBe(false);
    expect(isReachedIn(findMarked('list'))).toBe(true);
    expect(listUnmarkedScrollers()).toEqual([]);
    expect(listFaults()).toEqual([]);
  });

  it('takes the scroll from the mark alone', () => {
    drawList(LONG_COUNT);
    const list = findMarked('list');
    delete list.dataset.scrolls;
    expect(isReachedIn(list)).toBe(false);
  });

  if (!('absentBecause' in TextViewer))
    describe('the text viewer', () => {
      it('keeps a short text still', () => {
        drawViewer(TextViewer, SHORT_COUNT);
        const text = findMarked('text');
        expect(text.scrollHeight).toBeLessThanOrEqual(text.clientHeight + 1);
        expect(listFaults()).toEqual([]);
      });

      it('scrolls a long text to its last line, and nothing around it', () => {
        drawViewer(TextViewer, LONG_COUNT);
        expect(isReachedIn(findMarked('text'))).toBe(true);
        expect(listUnmarkedScrollers()).toEqual([]);
        expect(listFaults()).toEqual([]);
      });
    });

  if (!('absentBecause' in Sheet))
    describe('the sheet', () => {
      it('holds a short content whole', () => {
        drawSheet(Sheet, drawParagraphs(SHORT_COUNT));
        expect(isInView(findLast())).toBe(true);
        expect(listFaults()).toEqual([]);
      });

      it('scrolls its one list and keeps its buttons in view', () => {
        drawSheet(
          Sheet,
          <>
            <ScrollList label={TITLE}>{drawRows(LONG_COUNT)}</ScrollList>
            {drawAction()}
          </>,
        );
        expect(isReachedIn(findMarked('list'))).toBe(true);
        const buttons = [...document.querySelectorAll('[role=dialog] button, dialog button')];
        const drawn = buttons.filter((button) => button.getBoundingClientRect().height > 0);
        expect(drawn.length).toBeGreaterThan(0);
        expect(drawn.filter((button) => !isInView(button))).toEqual([]);
        expect(listFaults()).toEqual([]);
      });

      it('does not scroll a content that is too long, and says that it does not fit', () => {
        drawSheet(Sheet, drawParagraphs(LONG_COUNT));
        expect(isReachedIn(findMarked('short-phone'))).toBe(false);
        expect(listUnmarkedScrollers()).toEqual([]);
        expect(listFaults().join('\n')).toContain('does not fit');
      });
    });
});

if (!('absentBecause' in Sheet))
  describe('the sheet on a phone under 667 px high', () => {
    beforeEach(async () => {
      await resizeScreen(SHORT_PHONE_SIZE);
    });

    it('scrolls to its last element', () => {
      drawSheet(Sheet, drawParagraphs(LONG_COUNT));
      expect(isReachedIn(findMarked('short-phone'))).toBe(true);
      expect(listFaults()).toEqual([]);
    });
  });
