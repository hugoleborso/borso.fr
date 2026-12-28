import {
  computeShare,
  isHidden,
  isInlineDisplay,
  isLargeText,
  isMoved,
  isOverflowMeant,
  isRowDisplay,
  joinSpans,
  shrink,
  type Span,
} from './fitted-text.core';

const PASSES = 3;
const ROW_AFTER_BLOCK = 2;
const NEVER_FITTED =
  '.sr-only,svg,script,style,noscript,select,textarea,[contenteditable=true],[style*=font-size]';

function listHolders(element: Element): readonly Element[] {
  const parent = element.parentElement;
  return parent === null ? [element] : [element, ...listHolders(parent)];
}

function listBoxes(element: Element): readonly Element[] {
  const holders = listHolders(element);
  const block = holders.findIndex((holder) => !isInlineDisplay(getComputedStyle(holder).display));
  const row = holders
    .slice(block + 1, block + ROW_AFTER_BLOCK)
    .filter((holder) => isRowDisplay(getComputedStyle(holder).display));
  return [...holders.slice(block, block + 1), ...row];
}

function listStillBoxes([block, ...rows]: readonly Element[]): readonly Element[] {
  const blocks = [block].filter((box) => box !== undefined);
  const isStill = blocks
    .map((box) => getComputedStyle(box))
    .every(({ transform, translate, scale }) => !isMoved([transform, translate, scale]));
  return [...blocks, ...rows.filter(() => isStill)];
}

function readRoom(box: Element): Span {
  const { left, right } = box.getBoundingClientRect();
  const { borderLeftWidth, borderRightWidth } = getComputedStyle(box);
  return {
    left: left + Number.parseFloat(borderLeftWidth),
    right: right - Number.parseFloat(borderRightWidth),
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

function canShrink(element: Element): boolean {
  return listHolders(element)
    .map((holder) => getComputedStyle(holder))
    .every(({ overflowX, textOverflow }) => !isOverflowMeant(overflowX, textOverflow));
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

// @FollowsBlueprint helper-module
export function keepLargeTextInItsBox(): void {
  const boxesOf = new Map<HTMLElement, readonly Element[]>();
  const shareOf = new Map<HTMLElement, number>();
  const frame = { id: 0 };

  function shrinkOnce(elements: readonly HTMLElement[]): readonly HTMLElement[] {
    const tight = elements
      .map((element) => {
        const share = computeShare(
          readInk(element),
          listStillBoxes(boxesOf.get(element) ?? []).map(readRoom),
        );
        return { element, share, fontSize: getComputedStyle(element).fontSize };
      })
      .filter(({ element, share }) => share < 1 && canShrink(element));
    for (const { element, share, fontSize } of tight) {
      const fitted = shrink(fontSize, shareOf.get(element) ?? 1, share);
      shareOf.set(element, fitted.share);
      element.style.fontSize = fitted.fontSize;
    }
    return tight.map(({ element }) => element);
  }

  function fit(elements: readonly HTMLElement[]): void {
    const grown = elements.filter((element) => shareOf.delete(element));
    for (const element of grown) element.style.fontSize = '';
    Array.from({ length: PASSES }).reduce<readonly HTMLElement[]>(shrinkOnce, elements);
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
    const written = changes.map(({ target }) => target).filter((node) => node instanceof Text);
    const added = changes.flatMap(({ addedNodes }) => [...addedNodes]);
    const roots = [...written, ...added].map((node) =>
      node instanceof Element ? node : node.parentElement,
    );
    for (const root of new Set(roots)) if (root?.isConnected) fitIn(root);
  }).observe(document.documentElement, { childList: true, characterData: true, subtree: true });
  new MutationObserver(fitAllSoon).observe(document.documentElement, { attributes: true });
  document.fonts.addEventListener('loadingdone', fitAllSoon);
  for (const end of ['animationend', 'transitionend']) document.addEventListener(end, fitAllSoon);
  fitIn(document.body);
}
