import type { Page } from 'playwright';

const LEAST_GAP = 1;
const WIDTH_OF_A_LABEL_FOR_SCREEN_READERS = 1;
const LEAST_FIT = { width: 375, height: 540 };
const ONE_DRAWING = ['[data-card]', '[data-seat-face]'];
const BADGE = '[data-count-badge]';
const UNDER_A_BADGE =
  '[data-testid=hand] *, [data-testid=bank] *, [data-testid=trade-tray] *, [data-testid=rush-offer] *, [data-testid=progress-stack] *, [data-progress] *';
const LEFT_OUT = '[data-board], [data-turn-frame], [data-sea]';

export async function listContacts(page: Page): Promise<readonly string[]> {
  return await page.evaluate(
    ({ leastGap, labelWidth, leastFit, oneDrawing, badge, underBadge, leftOut }) => {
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
      const listHolders = (holder: Element | null): Element[] =>
        holder === null || holder === document.documentElement
          ? []
          : [holder, ...listHolders(holder.parentElement)];
      // eslint-disable-next-line unicorn-js/consistent-function-scoping -- Playwright serialises this callback into the page, where an outer helper does not exist
      const isScrolled = (holder: Element) =>
        /auto|scroll/.test(getComputedStyle(holder).overflowY) &&
        holder.scrollHeight > holder.clientHeight + 1;
      const page = document.querySelector('main');
      const areaOf = (holder: Element): Box => {
        const { left, right, top, bottom } = holder.getBoundingClientRect();
        if (holder !== page) return { left, right, top, bottom };
        const start = top - holder.scrollTop;
        return { left, right, top: start, bottom: start + holder.scrollHeight };
      };
      const cutToSeen = (box: Box, holder: Element): Box =>
        getComputedStyle(holder).overflowX === 'visible' ? box : share(box, areaOf(holder));
      const cutToReach = (box: Box, holder: Element): Box => {
        const area = areaOf(holder);
        if (getComputedStyle(holder).textOverflow === 'ellipsis')
          return share(box, { ...area, top: -Infinity, bottom: Infinity });
        return holder !== page && isScrolled(holder)
          ? share(box, { ...area, left: -Infinity, right: Infinity })
          : box;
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
          const name = `${nameOf(element)} «${letters.trim()}»`;
          return { element, name, text, box: { left: box.left, right: box.right, top, bottom } };
        });
      };
      const parts = [...root.querySelectorAll('*')]
        .filter((element) => element.closest(leftOut) === null)
        .filter((element) =>
          listHolders(element).every(({ clientWidth }) => clientWidth !== labelWidth),
        )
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
        .map((part) => {
          const holders = listHolders(
            part.text === null ? part.element.parentElement : part.element,
          );
          return {
            ...part,
            box: holders.reduce(cutToSeen, part.box),
            whole: holders.reduce(cutToReach, part.box),
          };
        })
        .filter(({ whole }) => isSeen(whole));
      const seen = parts.filter(({ box }) => isSeen(box));
      const isDrawnOver = (one: Element, other: Element) =>
        (one.closest(badge) !== null && other.matches(underBadge)) ||
        oneDrawing.some((drawing) => {
          const holder = one.closest(drawing);
          return holder !== null && holder === other.closest(drawing);
        });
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
      const hasLeft = ({ element, text, whole: box }: (typeof parts)[number]) => {
        let holder = text === null ? element.parentElement : element;
        while (holder !== null && holder !== document.body && !isPainted(holder))
          holder = holder.parentElement;
        if (holder === null || holder === document.body || element.closest(badge) !== null)
          return false;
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
      const screen =
        page !== null && root === document.body
          ? areaOf(page)
          : { left: 0, top: 0, right: innerWidth, bottom: innerHeight };
      const shouldFit = innerWidth >= leastFit.width && innerHeight >= leastFit.height;
      return [
        ...(shouldFit && page !== null && isScrolled(page) ? ['the table scrolls'] : []),
        ...seen.flatMap((one, index) =>
          seen
            .slice(index + 1)
            .filter((other) => !isApart(one, other))
            .map((other) => `${one.name} touches ${other.name}`),
        ),
        ...parts
          .filter(({ whole }) => isOut(whole, screen))
          .map(({ name }) => `${name} leaves the window`),
        ...parts.filter(hasLeft).map(({ name }) => `${name} leaves its surface`),
      ];
    },
    {
      leastGap: LEAST_GAP,
      labelWidth: WIDTH_OF_A_LABEL_FOR_SCREEN_READERS,
      leastFit: LEAST_FIT,
      oneDrawing: ONE_DRAWING,
      badge: BADGE,
      underBadge: UNDER_A_BADGE,
      leftOut: LEFT_OUT,
    },
  );
}
