import {
  computeShare,
  countHolders,
  type FittedSize,
  type Holder,
  isHidden,
  isInlineDisplay,
  isLargeText,
  isMoved,
  isPushing,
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

interface Watched {
  readonly boxes: readonly Element[];
  readonly rows: readonly Element[];
}

function readWatched(element: Element): Watched {
  const holders = listHolders(element);
  const styles = holders.map((holder) => getComputedStyle(holder));
  const isStraight = !styles.some(({ transform, rotate }) => isTilted(transform, rotate));
  const boxes = holders.slice(0, countHolders(styles)).filter(() => isStraight);
  const pushing = styles.map((style, index) => isPushing(style, styles[index - 1]?.display));
  return { boxes, rows: boxes.filter((_box, index) => pushing[index]) };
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
  const boxesOf = new Map<HTMLElement, Watched>();
  const written = new Map<Element, FittedSize & { readonly lineBefore: string }>();
  const heldTransitions = new Map<HTMLElement, string>();
  const isOwnSize = (element: Element): boolean =>
    element instanceof HTMLElement &&
    ['', written.get(element)?.fontSize].includes(element.style.fontSize);
  const isSizedByThePage = (element: Element): boolean =>
    element.closest('[style*=font]') !== null &&
    listHolders(element).some((holder) => holder.matches('[style*=font]') && !isOwnSize(holder));

  function writeSize(element: HTMLElement, fontSize: string, lineHeight: string): void {
    const { style } = element;
    heldTransitions.set(element, heldTransitions.get(element) ?? style.transition);
    style.transition = 'none';
    style.fontSize = fontSize;
    style.lineHeight = lineHeight;
  }

  function releaseTransitions(): void {
    for (const [element, transition] of heldTransitions) {
      element.getBoundingClientRect();
      element.style.transition = transition;
    }
    heldTransitions.clear();
  }
  const frame = { id: 0 };

  function shrinkOnce(elements: readonly HTMLElement[]): readonly HTMLElement[] {
    const boxes = new Set(elements.flatMap((element) => boxesOf.get(element)?.boxes ?? []));
    const holderOf = new Map([...boxes].map((box) => [box, readHolder(box)]));
    const tight = elements
      .map((element) => {
        const holders = (boxesOf.get(element)?.boxes ?? []).flatMap(
          (box) => holderOf.get(box) ?? [],
        );
        const share = computeShare(readInk(element), layRooms(holders));
        const isCut = holders.some(({ isCutWithDots }) => isCutWithDots);
        const { fontSize, lineHeight } = getComputedStyle(element);
        return { element, share, isCut, fontSize, lineHeight };
      })
      .filter(({ share, isCut }) => share < 1 && !isCut);
    for (const { element, share, fontSize, lineHeight } of tight) {
      const fitted = shrink(fontSize, written.get(element)?.share ?? 1, share);
      const lineBefore = written.get(element)?.lineBefore ?? element.style.lineHeight;
      written.set(element, { ...fitted, lineBefore });
      writeSize(element, fitted.fontSize, lineHeight);
    }
    return tight.map(({ element }) => element);
  }

  function giveBack(elements: readonly HTMLElement[]): void {
    const shrunk = elements.filter((text) => written.has(text) && isOwnSize(text));
    for (const element of shrunk) writeSize(element, '', written.get(element)?.lineBefore ?? '');
    for (const element of elements) written.delete(element);
  }

  function fit(texts: readonly HTMLElement[]): void {
    const gone = [...boxesOf.keys()].filter((element) => !element.isConnected);
    for (const element of gone) boxesOf.delete(element);
    const own = texts.filter((element) => boxesOf.has(element) && !isSizedByThePage(element));
    giveBack([...gone, ...own]);
    Array.from({ length: PASSES }).reduce<readonly HTMLElement[]>(shrinkOnce, own);
    releaseTransitions();
  }

  function fitSoon(): void {
    cancelAnimationFrame(frame.id);
    frame.id = requestAnimationFrame(() => fit([...boxesOf.keys()]));
  }

  const resized = new ResizeObserver(fitSoon);

  function watch(root: Element): readonly HTMLElement[] {
    const known = [...boxesOf.keys()].filter((text) => root.contains(text));
    const large = listLargeTexts(root).filter((text) => !isSizedByThePage(text));
    const texts = [...new Set([...known, ...large])];
    for (const text of texts) {
      const watched = readWatched(text);
      boxesOf.set(text, watched);
      for (const box of watched.boxes) resized.observe(box);
    }
    return texts;
  }

  new MutationObserver((changes) => {
    const added = changes.flatMap(({ addedNodes }) => [...addedNodes]);
    const changed = changes.filter(({ type }) => type !== 'childList').map(({ target }) => target);
    const roots = [...changed, ...added].map((node) =>
      node instanceof Element ? node : node.parentElement,
    );
    const inside = [...new Set(roots)].flatMap((root) => (root?.isConnected ? watch(root) : []));
    const places = [...new Set(changes.map(({ target }) => target))];
    const pushed = [...boxesOf]
      .filter(([, { rows }]) => rows.some((row) => places.some((place) => row.contains(place))))
      .map(([text]) => text);
    fit([...new Set([...inside, ...pushed])]);
  }).observe(document.documentElement, {
    childList: true,
    characterData: true,
    subtree: true,
    attributeFilter: ['class'],
  });
  const fitPage = (): void => {
    fit(watch(document.documentElement));
  };
  new MutationObserver(fitPage).observe(document.documentElement, { attributes: true });
  addEventListener('resize', fitPage);
  document.fonts.addEventListener('loadingdone', fitSoon);
  for (const end of ['animationend', 'transitionend']) document.addEventListener(end, fitSoon);
  fitPage();
}
