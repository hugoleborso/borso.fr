import type { Page } from 'playwright';

export interface BoxChange {
  readonly part: string;
  readonly from: readonly number[];
  readonly to: readonly number[];
  readonly excuse: string | null;
}

export interface Excuse {
  readonly selector: string;
  readonly upTo: number;
  readonly reason: string;
}

async function finishAnimations(page: Page): Promise<void> {
  await page.evaluate(async () => {
    // eslint-disable-next-line unicorn-js/consistent-function-scoping -- Playwright serialises this callback into the page, where an outer helper does not exist
    const finishRunning = () => {
      const running = document
        .getAnimations()
        .filter((animation) => animation.playState !== 'finished');
      for (const animation of running) {
        if (animation.effect?.getComputedTiming().endTime === Infinity) animation.cancel();
        else animation.finish();
      }
      return running.length;
    };
    for (let stillFrames = 0; stillFrames < 2; stillFrames += 1) {
      await new Promise(requestAnimationFrame);
      if (finishRunning() > 0) stillFrames = -1;
    }
  });
}

export async function photographPage(page: Page) {
  await finishAnimations(page);
  return await page.evaluateHandle(() => {
    interface SeenElement {
      readonly x: number;
      readonly y: number;
      readonly width: number;
      readonly height: number;
      readonly shown: string;
      readonly flow: Element | null;
    }
    const seen = new Map<Element, SeenElement>();
    // eslint-disable-next-line unicorn-js/consistent-function-scoping -- Playwright serialises this callback into the page, where an outer helper does not exist
    const readShape = (shape: Element) =>
      [...shape.attributes]
        .filter(({ name }) => !/^(?:class|style|role|tabindex|aria-|data-)/.test(name))
        .map(({ value }) => value)
        .join();
    const visit = (
      element: Element,
      around: { readonly lifts: string; readonly drawing: string; readonly flow: Element | null },
    ): { readonly count: number; readonly outlines: string; readonly shapes: string } => {
      const { translate, flexWrap } = getComputedStyle(element);
      const isDrawn = element.parentElement instanceof SVGElement;
      const lifts = `${around.lifts} ${translate}`;
      const shape = isDrawn ? readShape(element) : '';
      const drawing = `${around.drawing} ${shape}`;
      const children = [...element.children].map((child) => {
        const flow = flexWrap === 'wrap' || child.matches('li') ? element : null;
        return visit(child, { lifts, drawing, flow });
      });
      const count = children.reduce((sum, child) => sum + child.count, children.length);
      const outline = element.getAttribute('d') ?? element.getAttribute('href') ?? '';
      const outlines = [outline, ...children.map((child) => child.outlines)].join('');
      const shapes = [shape, ...children.map((child) => child.shapes)].join('');
      const drawn = isDrawn ? `${around.drawing} ${shapes}` : outlines;
      const { x, y, width, height } = element.getBoundingClientRect();
      const shown = [count, element.textContent, lifts, drawn].join('|');
      seen.set(element, { x, y, width, height, shown, flow: around.flow });
      return { count, outlines, shapes };
    };
    visit(document.body, { lifts: '', drawing: '', flow: null });
    return seen;
  });
}

export type PagePhotograph = Awaited<ReturnType<typeof photographPage>>;

/**
 * @Blueprint test-still-page
 * @BlueprintName Nothing on a page moves because something else appeared
 * @BlueprintUsage Use in a browser test, around each moment of a walk through a page. It needs no list of the parts to watch.
 * @BlueprintDescription One rule. An element that shows the same thing before and after keeps its place and its size. What it shows is its words, its drawing and how many elements it holds. In a list or a line that wraps, whose items changed, each item keeps its size alone. The outermost element that broke the rule is named, once, and the drawings come last.
 */
export async function listBoxChanges(
  before: PagePhotograph,
  after: PagePhotograph,
  excuses: readonly Excuse[] = [],
): Promise<BoxChange[]> {
  return await before.evaluate(
    (old, { now, allowed }) => {
      const SMALLEST_SEEN = 0.1;
      const isSame = (element: Element) => old.get(element)?.shown === now.get(element)?.shown;
      const listAround = (element: Element | null): Element[] =>
        element === null ? [] : [element, ...listAround(element.parentElement)];
      const findChangedItem = (element: Element) =>
        listAround(element).find((ancestor) => {
          const flow = old.get(ancestor)?.flow ?? null;
          return flow !== null && !isSame(flow);
        });
      const readBox = (photograph: typeof old, element: Element, listItem: Element | undefined) => {
        const box = photograph.get(element) ?? { x: 0, y: 0, width: 0, height: 0 };
        const origin = listItem === undefined ? { x: 0, y: 0 } : (photograph.get(listItem) ?? box);
        return [box.x - origin.x, box.y - origin.y, box.width, box.height];
      };
      // eslint-disable-next-line unicorn-js/consistent-function-scoping -- Playwright serialises this callback into the page, where an outer helper does not exist
      const readName = (element: Element) =>
        element.getAttribute('data-testid') ??
        element.getAttribute('aria-label') ??
        [...element.attributes].find(({ name }) => name.startsWith('data-'))?.name;
      const describe = (element: Element): string => {
        const tag = element.tagName.toLowerCase();
        const name = readName(element);
        if (name !== undefined) return `${tag} "${name}"`;
        const held = [...element.querySelectorAll('[data-testid], [aria-label]')].map(readName)[0];
        if (element instanceof HTMLElement && held !== undefined) return `${tag} around "${held}"`;
        const { parentElement } = element;
        return parentElement === null ? tag : `${describe(parentElement)} > ${tag}`;
      };
      // eslint-disable-next-line unicorn-js/consistent-function-scoping -- Playwright serialises this callback into the page, where an outer helper does not exist
      const rankDrawingLast = (element: Element) => Number(element instanceof SVGElement);
      const moved = new Map(
        [...old.keys()]
          .filter((element) => now.has(element) && isSame(element))
          .map((element) => {
            const listItem = findChangedItem(element);
            const oldBox = readBox(old, element, listItem);
            const newBox = readBox(now, element, listItem);
            const distance = Math.max(
              ...oldBox.map((side, index) => Math.abs(side - (newBox[index] ?? 0))),
            );
            return [element, { oldBox, newBox, distance }] as const;
          })
          .filter(([element, { distance }]) => {
            const isVisible = [old, now].some((photograph) => {
              const box = photograph.get(element);
              return box !== undefined && box.width * box.height > 1;
            });
            return isVisible && distance > SMALLEST_SEEN;
          }),
      );
      return [...moved]
        .filter(([{ parentElement }]) => parentElement === null || !moved.has(parentElement))
        .toSorted(([one], [other]) => rankDrawingLast(one) - rankDrawingLast(other))
        .map(([element, { oldBox, newBox, distance }]) => ({
          part: describe(element),
          from: oldBox,
          to: newBox,
          excuse:
            allowed.find(({ selector, upTo }) => distance <= upTo && element.matches(selector))
              ?.reason ?? null,
        }));
    },
    { now: after, allowed: excuses },
  );
}
