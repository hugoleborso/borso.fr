import type { Page } from 'playwright';

const LEAST_GAP = 1;
const DRAWN_OVER = [
  { over: '[data-seat-status]', under: '[data-seat-face], [data-seat-face] *' },
  { over: '[data-seat-face] *', under: '[data-seat-face] *' },
  { over: '[data-card] *', under: '[data-card] *' },
  {
    over: '[data-count-badge]',
    under:
      '[data-testid=hand] *, [data-testid=bank] *, [data-testid=trade-tray] *, [data-testid=rush-offer] *, [data-testid=progress-stack] *, [data-progress] *',
  },
];
const LEFT_OUT = '.sr-only, [data-board], [data-turn-frame], [data-sea]';

// @FollowsBlueprint test-fixtures-object-mother
export async function listContacts(page: Page): Promise<readonly string[]> {
  return await page.evaluate(
    ({ leastGap, drawnOver, leftOut }) => {
      type Box = Pick<DOMRect, 'left' | 'right' | 'top' | 'bottom'>;
      interface Part {
        readonly element: Element;
        readonly name: string;
        readonly text: Text | null;
        readonly box: Box;
      }
      const pen = document.createElement('canvas').getContext('2d');
      if (pen === null) throw new Error('no canvas');
      const root = [...document.querySelectorAll('[role=dialog]')].at(-1) ?? document.body;
      const shapeNames = 'path, circle, rect, ellipse, polygon, polyline, line, image, use';
      const share = (one: Box, other: Box): Box => ({
        left: Math.max(one.left, other.left),
        right: Math.min(one.right, other.right),
        top: Math.max(one.top, other.top),
        bottom: Math.min(one.bottom, other.bottom),
      });
      const join = (boxes: readonly Box[]): Box => ({
        left: Math.min(...boxes.map(({ left }) => left)),
        right: Math.max(...boxes.map(({ right }) => right)),
        top: Math.min(...boxes.map(({ top }) => top)),
        bottom: Math.max(...boxes.map(({ bottom }) => bottom)),
      });
      const isSeen = ({ left, right, top, bottom }: Box) =>
        right - left > 0.1 && bottom - top > 0.1;
      const isOut = (box: Box, frame: Box) =>
        box.left < frame.left - 0.5 ||
        box.right > frame.right + 0.5 ||
        box.top < frame.top - 0.5 ||
        box.bottom > frame.bottom + 0.5;
      // eslint-disable-next-line unicorn-js/consistent-function-scoping -- Playwright serialises this callback into the page, where an outer helper does not exist
      const isPainted = (element: Element) => {
        const { backgroundColor, backgroundImage, borderTopWidth } = getComputedStyle(element);
        const isClear = /^transparent$|[,/] 0\)$/.test(backgroundColor);
        return !isClear || backgroundImage !== 'none' || Number.parseFloat(borderTopWidth) > 0;
      };
      const nameOf = (element: Element): string => {
        const mark = element.getAttributeNames().find((name) => name.startsWith('data-'));
        const own = element.getAttribute('data-testid') ?? mark;
        const tag = element.tagName.toLowerCase();
        if (own !== undefined || element.parentElement === null) return own ?? tag;
        return `${nameOf(element.parentElement)} ${tag}`;
      };
      const clip = (box: Box, holder: Element | null): Box => {
        if (holder === null || holder === document.documentElement) return box;
        const isCut = getComputedStyle(holder).overflowX !== 'visible';
        return clip(isCut ? share(box, holder.getBoundingClientRect()) : box, holder.parentElement);
      };
      const drawIcon = (icon: SVGSVGElement): Part => {
        const frame = icon.getBoundingClientRect();
        const shapes = [...icon.querySelectorAll(shapeNames)]
          .filter((shape) => shape.closest('defs, mask, clipPath') === null)
          .map((shape) => share(shape.getBoundingClientRect(), frame))
          .filter(isSeen);
        return { element: icon, name: nameOf(icon), text: null, box: join(shapes) };
      };
      const drawLines = (element: Element, text: Text): Part[] => {
        const { fontWeight, fontSize, fontFamily } = getComputedStyle(element);
        const spot = document.createRange();
        const lines = new Map<number, { letters: string; box: Box }>();
        let end = 0;
        for (const letter of text.data) {
          spot.setStart(text, end);
          end += letter.length;
          spot.setEnd(text, end);
          const box = spot.getBoundingClientRect();
          const line = lines.get(Math.round(box.top));
          if (box.width > 0)
            lines.set(Math.round(box.top), {
              letters: `${line?.letters ?? ''}${letter}`,
              box: line === undefined ? box : join([line.box, box]),
            });
        }
        return [...lines.values()].map(({ letters, box }) => {
          pen.font = `${fontWeight} ${fontSize} ${fontFamily}`;
          const ink = pen.measureText(letters);
          const baseline =
            (box.top + box.bottom + ink.fontBoundingBoxAscent - ink.fontBoundingBoxDescent) / 2;
          const top = baseline - ink.actualBoundingBoxAscent;
          const bottom = baseline + ink.actualBoundingBoxDescent;
          const { left, right } = box;
          const name = `${nameOf(element)} «${letters.trim()}»`;
          return { element, name, text, box: { left, right, top, bottom } };
        });
      };
      const parts = [...root.querySelectorAll('*')]
        .filter((element) => element.closest(leftOut) === null)
        .filter((element) =>
          element.checkVisibility({ visibilityProperty: true, opacityProperty: true }),
        )
        .flatMap((element): Part[] => {
          if (element instanceof SVGSVGElement && element.ownerSVGElement === null)
            return [drawIcon(element)];
          if (element instanceof SVGElement) return [];
          const box = element.getBoundingClientRect();
          const surface = { element, name: nameOf(element), text: null, box };
          const texts = [...element.childNodes].filter((node) => node instanceof Text);
          return [
            ...(isPainted(element) || element.matches('img') ? [surface] : []),
            ...texts.flatMap((text) => drawLines(element, text)),
          ];
        })
        .map((part) => ({
          ...part,
          box: clip(part.box, part.text === null ? part.element.parentElement : part.element),
        }))
        .filter(({ box }) => isSeen(box));
      const isDrawnOver = (one: Element, other: Element) =>
        drawnOver.some(({ over, under }) => one.closest(over) !== null && other.matches(under));
      const isApart = (one: Part, other: Part) => {
        const shared = share(one.box, other.box);
        const gap = Math.max(shared.left - shared.right, shared.top - shared.bottom);
        return (
          gap >= leastGap ||
          one.element.contains(other.element) ||
          other.element.contains(one.element) ||
          isDrawnOver(one.element, other.element) ||
          isDrawnOver(other.element, one.element)
        );
      };
      const hasLeft = ({ element, text, box }: Part) => {
        let holder = text === null ? element.parentElement : element;
        while (holder !== null && holder !== document.body && !isPainted(holder))
          holder = holder.parentElement;
        if (holder === null || holder === document.body) return false;
        if (element.closest('[data-count-badge]') !== null) return false;
        const frame = holder.getBoundingClientRect();
        const rounded = Number.parseFloat(getComputedStyle(holder).borderTopLeftRadius);
        const radius = Math.min(rounded, frame.width / 2, frame.height / 2);
        const isPastCorner = [box.left, box.right].some((side) =>
          [box.top, box.bottom].some((edge) => {
            const across = Math.max(frame.left + radius - side, side - frame.right + radius, 0);
            const down = Math.max(frame.top + radius - edge, edge - frame.bottom + radius, 0);
            return Math.hypot(across, down) > radius + 0.5;
          }),
        );
        return isOut(box, frame) || (text !== null && isPastCorner);
      };
      const screen = { left: 0, top: 0, right: innerWidth, bottom: innerHeight };
      return [
        ...parts.flatMap((one, index) =>
          parts
            .slice(index + 1)
            .filter((other) => !isApart(one, other))
            .map((other) => `${one.name} touches ${other.name}`),
        ),
        ...parts
          .filter(({ box }) => isOut(box, screen))
          .map(({ name }) => `${name} leaves the window`),
        ...parts.filter(hasLeft).map(({ name }) => `${name} leaves its surface`),
      ];
    },
    { leastGap: LEAST_GAP, drawnOver: DRAWN_OVER, leftOut: LEFT_OUT },
  );
}
