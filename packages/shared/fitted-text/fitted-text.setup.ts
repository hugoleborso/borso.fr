import {
  computeShare,
  countHolders,
  type FittedSize,
  type Holder,
  isHidden,
  isInlineDisplay,
  isLargeText,
  isMoved,
  isTilted,
  joinSpans,
  layRooms,
  shrink,
  type Span,
} from './fitted-text.core';

const PASSES = 3;
const NEVER_FITTED =
  '.sr-only,svg,script,style,noscript,select,textarea,[contenteditable=true],[style*=font-size],[data-scrolls-sideways] *';

function listHolders(element: Element): readonly Element[] {
  const parent = element.parentElement;
  return parent === null ? [element] : [element, ...listHolders(parent)];
}

function listBoxes(element: Element): readonly Element[] {
  const holders = listHolders(element);
  const styles = holders.map((holder) => getComputedStyle(holder));
  const isStraight = !styles.some(({ transform, rotate }) => isTilted(transform, rotate));
  return holders.slice(0, countHolders(styles)).filter(() => isStraight);
}

function readHolder(box: Element): Holder {
  const { left, right } = box.getBoundingClientRect();
  const style = getComputedStyle(box);
  return {
    left: left + Number.parseFloat(style.borderLeftWidth),
    right: right - Number.parseFloat(style.borderRightWidth),
    margins: [style.marginLeft, style.marginRight],
    isInline: isInlineDisplay(style.display),
    isMoved: isMoved([style.transform, style.translate, style.scale]),
  };
}

function readInk(element: Element): Span {
  const texts = [element, ...element.querySelectorAll('*')]
    .filter((holder) => !isHidden(holder.getBoundingClientRect()))
    .flatMap((holder) => [...holder.childNodes])
    .filter((node) => node instanceof Text);
  return joinSpans(
    texts.map((text) => {
      const range = document.createRange();
      range.selectNodeContents(text);
      return range.getBoundingClientRect();
    }),
  );
}

const isCutWithDots = (element: Element): boolean =>
  getComputedStyle(element).textOverflow === 'ellipsis';

function listLargeTexts(root: Element): readonly HTMLElement[] {
  return [root, ...root.querySelectorAll('*')]
    .filter((element) => element instanceof HTMLElement)
    .filter((element) => {
      const texts = [...element.childNodes].filter((node) => node instanceof Text);
      return isLargeText(
        texts.map(({ data }) => data),
        getComputedStyle(element).fontSize,
      );
    })
    .filter((element) => element.closest(NEVER_FITTED) === null);
}

// @FollowsBlueprint helper-module
export function keepLargeTextInItsBox(): void {
  const boxesOf = new Map<HTMLElement, readonly Element[]>();
  const written = new Map<HTMLElement, FittedSize>();
  const frame = { id: 0 };

  function shrinkOnce(elements: readonly HTMLElement[]): readonly HTMLElement[] {
    const tight = elements
      .map((element) => {
        const boxes = boxesOf.get(element) ?? [];
        const share = computeShare(readInk(element), layRooms(boxes.map(readHolder)));
        const isCut = [element, ...boxes].some(isCutWithDots);
        return { element, share, isCut, fontSize: getComputedStyle(element).fontSize };
      })
      .filter(({ share, isCut }) => share < 1 && !isCut);
    for (const { element, share, fontSize } of tight) {
      const fitted = shrink(fontSize, written.get(element)?.share ?? 1, share);
      written.set(element, fitted);
      element.style.fontSize = fitted.fontSize;
    }
    return tight.map(({ element }) => element);
  }

  function fit(elements: readonly HTMLElement[]): void {
    const own = elements.filter((element) =>
      ['', written.get(element)?.fontSize].includes(element.style.fontSize),
    );
    for (const element of elements) written.delete(element);
    for (const { style } of own) style.fontSize = '';
    Array.from({ length: PASSES }).reduce<readonly HTMLElement[]>(shrinkOnce, own);
  }

  function fitAllSoon(): void {
    cancelAnimationFrame(frame.id);
    frame.id = requestAnimationFrame(() => {
      const gone = [...boxesOf.keys()].filter((element) => !element.isConnected);
      for (const element of gone) boxesOf.delete(element);
      fit([...boxesOf.keys()]);
    });
  }

  const resized = new ResizeObserver(fitAllSoon);

  function fitIn(root: Element): void {
    const known = [...boxesOf.keys()].filter((text) => root.contains(text));
    const fresh = listLargeTexts(root).filter((text) => !boxesOf.has(text));
    for (const text of fresh) {
      const boxes = listBoxes(text);
      boxesOf.set(text, boxes);
      for (const box of boxes) resized.observe(box);
    }
    fit([...known, ...fresh]);
  }

  new MutationObserver((changes) => {
    const added = changes.flatMap(({ addedNodes }) => [...addedNodes]);
    const written = changes.filter(({ type }) => type !== 'childList').map(({ target }) => target);
    const roots = [...written, ...added].map((node) =>
      node instanceof Element ? node : node.parentElement,
    );
    for (const root of new Set(roots)) if (root?.isConnected) fitIn(root);
  }).observe(document.documentElement, {
    childList: true,
    characterData: true,
    subtree: true,
    attributeFilter: ['class'],
  });
  const fitPage = (): void => {
    fitIn(document.documentElement);
  };
  new MutationObserver(fitPage).observe(document.documentElement, { attributes: true });
  addEventListener('resize', fitPage);
  document.fonts.addEventListener('loadingdone', fitAllSoon);
  for (const end of ['animationend', 'transitionend']) document.addEventListener(end, fitAllSoon);
  fitPage();
}
