import {
  computeShare,
  countHolders,
  type FittedSize,
  type Holder,
  isHidden,
  isInlineDisplay,
  isLargeText,
  isLeftToShrink,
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

function readSpot(element: Element): string {
  const contents = document.createRange();
  contents.selectNodeContents(element);
  const { left, right } = contents.getBoundingClientRect();
  return `${String(left)} ${String(right)}`;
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

function onceAFrame(task: () => void): () => void {
  const asked = { isPending: false };
  return () => {
    if (asked.isPending) return;
    asked.isPending = true;
    requestAnimationFrame(() => {
      asked.isPending = false;
      task();
    });
  };
}

interface WrittenSize extends FittedSize {
  readonly lineHeight: string;
  readonly lineBefore: string;
}

// @FollowsBlueprint browser-edge-module
export function keepLargeTextInItsBox(): void {
  const boxesOf = new Map<HTMLElement, readonly Element[]>();
  const spotOf = new WeakMap<HTMLElement, string>();
  const written = new Map<Element, WrittenSize>();
  const heldTransitions = new Map<HTMLElement, string>();
  const isOwnSize = (element: Element): boolean =>
    element instanceof HTMLElement &&
    ['', written.get(element)?.fontSize].includes(element.style.fontSize);
  const isSizedByThePage = (element: Element): boolean => {
    if (element.closest('[style*=font]') === null) return false;
    const styled = listHolders(element).filter((holder) => holder.matches('[style*=font]'));
    return styled.some((holder) => !isOwnSize(holder));
  };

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

  const restyled = new MutationObserver(
    onceAFrame(() => {
      fit(listMoved());
    }),
  );

  function shrinkOnce(elements: readonly HTMLElement[]): readonly HTMLElement[] {
    const boxes = new Set(elements.flatMap((element) => boxesOf.get(element) ?? []));
    const holderOf = new Map([...boxes].map((box) => [box, readHolder(box)]));
    const tight = elements
      .map((element) => {
        const holders = (boxesOf.get(element) ?? []).flatMap((box) => holderOf.get(box) ?? []);
        const share = computeShare(readInk(element), layRooms(holders));
        const isCut = holders.some(({ isCutWithDots }) => isCutWithDots);
        const { fontSize, lineHeight } = getComputedStyle(element);
        return { element, share, isCut, fontSize, lineHeight };
      })
      .filter(isLeftToShrink);
    for (const { element, share, fontSize, lineHeight } of tight) {
      const fitted = shrink(fontSize, written.get(element)?.share ?? 1, share);
      const lineBefore = written.get(element)?.lineBefore ?? element.style.lineHeight;
      const line = element.childElementCount === 0 ? lineHeight : lineBefore;
      written.set(element, { ...fitted, lineBefore, lineHeight: line });
      writeSize(element, fitted.fontSize, line);
    }
    return tight.map(({ element }) => element);
  }

  function giveBack(element: HTMLElement): void {
    const size = written.get(element);
    if (size === undefined) return;
    const { fontSize, lineHeight } = element.style;
    writeSize(
      element,
      fontSize === size.fontSize ? '' : fontSize,
      lineHeight === size.lineHeight ? size.lineBefore : lineHeight,
    );
    written.delete(element);
  }

  function fit(texts: readonly HTMLElement[]): void {
    const gone = [...boxesOf.keys()].filter((element) => !element.isConnected);
    const kept = texts.filter((element) => boxesOf.has(element));
    const own = kept.filter((element) => !isSizedByThePage(element));
    for (const element of [...gone, ...texts]) giveBack(element);
    for (const element of gone) boxesOf.delete(element);
    Array.from({ length: PASSES }).reduce<readonly HTMLElement[]>(shrinkOnce, own);
    releaseTransitions();
    restyled.takeRecords();
    for (const element of texts) spotOf.set(element, readSpot(element));
  }

  const listMoved = (): readonly HTMLElement[] =>
    [...boxesOf.keys()].filter((element) => spotOf.get(element) !== readSpot(element));

  const fitSoon = onceAFrame(() => {
    fit([...boxesOf.keys()]);
  });

  const resized = new ResizeObserver(fitSoon);

  function watch(root: Element): readonly HTMLElement[] {
    const known = [...boxesOf.keys()].filter((text) => root.contains(text));
    const large = listLargeTexts(root).filter((text) => !isSizedByThePage(text));
    const texts = [...new Set([...known, ...large])];
    for (const text of texts) {
      const boxes = listBoxes(text);
      boxesOf.set(text, boxes);
      for (const box of boxes) resized.observe(box);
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
    fit([...new Set([...inside, ...listMoved()])]);
  }).observe(document.documentElement, {
    childList: true,
    characterData: true,
    subtree: true,
    attributeFilter: ['class'],
  });
  restyled.observe(document.documentElement, { subtree: true, attributeFilter: ['style'] });
  const fitPage = (): void => {
    fit(watch(document.documentElement));
  };
  new MutationObserver(fitPage).observe(document.documentElement, { attributes: true });
  addEventListener('resize', fitPage);
  document.fonts.addEventListener('loadingdone', fitSoon);
  for (const end of ['animationend', 'transitionend']) document.addEventListener(end, fitSoon);
  fitPage();
}
