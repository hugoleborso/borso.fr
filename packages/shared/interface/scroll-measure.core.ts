/// <reference lib="dom" />

export type ScrollAxis = 'down' | 'sideways';

export interface ScrollMeasure {
  readonly element: string;
  readonly isPage: boolean;
  readonly mark: string | null;
  readonly isMovedByPage: boolean;
  readonly isTextField: boolean;
  readonly isTextViewer: boolean;
  readonly isScrollable: boolean;
  readonly axis: ScrollAxis;
  readonly contentPx: number;
  readonly viewPx: number;
  readonly listCount: number;
  readonly strangerCount: number;
  readonly listedPx: number;
  readonly markedPx: number;
  readonly screenHeightPx: number;
}

// @FollowsBlueprint utils-pure-module
export function measureScrolling(view: Window & typeof globalThis): readonly ScrollMeasure[] {
  const LISTS =
    'ul,ol,table,tbody,[role=list],[role=listbox],[role=feed],[role=grid],[role=table],[role=tablist]';
  const LONGEST_DESCRIPTION = 40;
  const FEWEST_ROWS = 2;
  const { document } = view;
  const { body } = document;
  const page = document.scrollingElement ?? document.documentElement;
  const AXES = [
    {
      name: 'down',
      overflow: 'overflowY',
      content: 'scrollHeight',
      view: 'clientHeight',
      start: 'top',
      end: 'bottom',
      length: 'height',
    },
    {
      name: 'sideways',
      overflow: 'overflowX',
      content: 'scrollWidth',
      view: 'clientWidth',
      start: 'left',
      end: 'right',
      length: 'width',
    },
  ] as const;
  type Axis = (typeof AXES)[number];

  const canScroll = (element: Element, axis: Axis): boolean =>
    /auto|scroll/u.test(view.getComputedStyle(element)[axis.overflow]);
  const isScroller = (element: Element): boolean => AXES.some((axis) => canScroll(element, axis));
  const isPageLocked = (axis: Axis): boolean =>
    [page, body].some((element) =>
      /hidden|clip/u.test(view.getComputedStyle(element)[axis.overflow]),
    );
  const isDrawn = (element: Element): boolean => {
    const box = element.getBoundingClientRect();
    return AXES.every((axis) => box[axis.length] > 0);
  };
  const readAncestors = (element: Element): Element[] =>
    element.parentElement === null
      ? []
      : [element.parentElement, ...readAncestors(element.parentElement)];
  const readScroller = (element: Element): Element =>
    readAncestors(element).find((ancestor) => ancestor !== body && isScroller(ancestor)) ?? page;
  const isPinned = (element: Element, scroller: Element): boolean =>
    [element, ...readAncestors(element)].some(
      (ancestor) =>
        scroller.contains(ancestor) && view.getComputedStyle(ancestor).position === 'sticky',
    );
  const measureRows = (list: Element, axis: Axis): number => {
    const rows = [...list.children];
    if (rows.some((row) => Number(row.getAttribute('aria-setsize')) > rows.length))
      return list.getBoundingClientRect()[axis.length];
    const boxes = rows.filter(isDrawn).map((row) => row.getBoundingClientRect());
    if (boxes.length < FEWEST_ROWS) return 0;
    return (
      Math.max(...boxes.map((box) => box[axis.end])) -
      Math.min(...boxes.map((box) => box[axis.start]))
    );
  };
  const measureLongest = (lists: readonly Element[], axis: Axis): number =>
    Math.max(0, ...lists.map((list) => measureRows(list, axis)));
  const describe = (element: Element): string => {
    if (element === page) return 'the page';
    const words = (element.getAttribute('aria-label') ?? element.textContent).trim();
    return `${element.tagName.toLowerCase()} "${words.slice(0, LONGEST_DESCRIPTION)}"`;
  };
  const measure = (element: Element): ScrollMeasure[] => {
    const isPage = element === page;
    const isMovedByPage = element.matches('[data-scrolls-with-page]');
    const inside = [...element.querySelectorAll(LISTS)].filter(
      (list) => isMovedByPage || readScroller(list) === element,
    );
    const lists = element.matches(LISTS) ? [element] : inside;
    const outermost = lists.filter(
      (list) => !lists.some((other) => other !== list && other.contains(list)),
    );
    const strangers = isPage
      ? []
      : [...element.querySelectorAll('*')].filter(
          (inner) =>
            !lists.some((list) => list.contains(inner) || inner.contains(list)) &&
            isDrawn(inner) &&
            !isPinned(inner, element),
        );
    const marked = [
      ...document.querySelectorAll('[data-scrolls=list][data-scrolls-with-page]'),
    ].flatMap((mark) => (mark.matches(LISTS) ? [mark] : [...mark.querySelectorAll(LISTS)]));
    return AXES.map((axis) => ({
      element: describe(element),
      isPage,
      mark: isPage ? null : element.getAttribute('data-scrolls'),
      isMovedByPage,
      isTextField: element.matches('textarea'),
      isTextViewer: element.matches('[data-text-viewer]'),
      isScrollable: isPage ? !isPageLocked(axis) : canScroll(element, axis),
      axis: axis.name,
      contentPx: element[axis.content],
      viewPx: element[axis.view],
      listCount: outermost.length,
      strangerCount: strangers.length,
      listedPx:
        isPage && axis.name === 'sideways' ? 0 : measureLongest([...lists, ...inside], axis),
      markedPx: isPage && axis.name === 'down' ? measureLongest(marked, axis) : 0,
      screenHeightPx: view.innerHeight,
    }));
  };

  const watched = [...body.querySelectorAll('*')].filter(
    (element) =>
      element !== page &&
      !element.matches('select') &&
      isDrawn(element) &&
      (element.matches('[data-scrolls]') || isScroller(element)),
  );
  return [page, ...watched].flatMap(measure);
}
