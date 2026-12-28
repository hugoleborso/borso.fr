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
  '.sr-only,svg,script,style,noscript,select,textarea,[contenteditable=true],[data-scrolls-sideways] *';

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

function readHolder(box: Element): Holder & { readonly isCutWithDots: boolean } {
  const { left, right } = box.getBoundingClientRect();
  const style = getComputedStyle(box);
  return {
    left: left + Number.parseFloat(style.borderLeftWidth),
    right: right - Number.parseFloat(style.borderRightWidth),
    margins: [style.marginLeft, style.marginRight],
    isCutWithDots: style.textOverflow === 'ellipsis',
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

// @FollowsBlueprint browser-edge-module
export function keepLargeTextInItsBox(): void {
  const boxesOf = new Map<HTMLElement, readonly Element[]>();
  const written = new Map<Element, FittedSize>();
  const isSizedByThePage = (element: Element): boolean =>
    listHolders(element)
      .filter((holder) => holder instanceof HTMLElement)
      .some((holder) => !['', written.get(holder)?.fontSize].includes(holder.style.fontSize));
  const frame = { id: 0 };

  function shrinkOnce(elements: readonly HTMLElement[]): readonly HTMLElement[] {
    const boxes = new Set(elements.flatMap((element) => boxesOf.get(element) ?? []));
    const holderOf = new Map([...boxes].map((box) => [box, readHolder(box)]));
    const tight = elements
      .map((element) => {
        const holders = (boxesOf.get(element) ?? []).flatMap((box) => holderOf.get(box) ?? []);
        const share = computeShare(readInk(element), layRooms(holders));
        const isCut = holders.some(({ isCutWithDots }) => isCutWithDots);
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

  function giveBack(elements: readonly HTMLElement[]): void {
    for (const element of elements.filter((text) => written.delete(text)))
      element.style.fontSize = '';
  }

  function fit(): void {
    const gone = [...boxesOf.keys()].filter((element) => !element.isConnected);
    for (const element of gone) boxesOf.delete(element);
    const own = [...boxesOf.keys()].filter((element) => !isSizedByThePage(element));
    giveBack([...gone, ...own]);
    Array.from({ length: PASSES }).reduce<readonly HTMLElement[]>(shrinkOnce, own);
  }

  function fitSoon(): void {
    cancelAnimationFrame(frame.id);
    frame.id = requestAnimationFrame(fit);
  }

  const resized = new ResizeObserver(fitSoon);

  function watch(root: Element): void {
    const known = [...boxesOf.keys()].filter((text) => root.contains(text));
    const large = listLargeTexts(root).filter((text) => !isSizedByThePage(text));
    for (const text of new Set([...known, ...large])) {
      const boxes = listBoxes(text);
      boxesOf.set(text, boxes);
      for (const box of boxes) resized.observe(box);
    }
  }

  new MutationObserver((changes) => {
    const added = changes.flatMap(({ addedNodes }) => [...addedNodes]);
    const changed = changes.filter(({ type }) => type !== 'childList').map(({ target }) => target);
    const roots = [...changed, ...added].map((node) =>
      node instanceof Element ? node : node.parentElement,
    );
    for (const root of new Set(roots)) if (root?.isConnected) watch(root);
    fit();
  }).observe(document.documentElement, {
    childList: true,
    characterData: true,
    subtree: true,
    attributeFilter: ['class'],
  });
  const fitPage = (): void => {
    watch(document.documentElement);
    fit();
  };
  new MutationObserver(fitPage).observe(document.documentElement, { attributes: true });
  addEventListener('resize', fitPage);
  document.fonts.addEventListener('loadingdone', fitSoon);
  for (const end of ['animationend', 'transitionend']) document.addEventListener(end, fitSoon);
  fitPage();
}
