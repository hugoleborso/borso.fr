/// <reference lib="dom" />
/// <reference lib="dom.iterable" />

export type LayoutDefectKind =
  | 'cut'
  | 'covered'
  | 'no whole row'
  | 'squeezed field'
  | 'off the side'
  | 'wider than its box';

export interface LayoutDefect {
  readonly kind: LayoutDefectKind;
  readonly element: string;
  readonly measure: string;
  readonly by?: string;
}

export async function scanLayout(shouldFit: boolean): Promise<readonly LayoutDefect[]> {
  const ROUNDING_PX = 1.5;
  const INK_ROUNDING_PX = 0.5;
  const DRAWN_PX = 2;
  const EDGE_PX = 3;
  const LEAST_CONTROL_SEEN = 0.75;
  const LEAST_FIELD_EMS = 4;
  const TALL_LIST = 0.45;
  const OPAQUE = 0.5;
  const LONGEST_NAME = 40;
  const PLACES_TO_READ = ['center', 'end', 'start'] as const;
  const LISTS =
    'ul,ol,tbody,[role=list],[role=listbox],[role=feed],[role=grid],[role=table],[role=rowgroup]';
  const CONTROLS =
    'button,a[href],input:not([type=hidden]),select,textarea,summary,[role=button],[role=tab],[role=link],[role=checkbox],[role=radio],[role=switch],[role=slider],[role=menuitem]';
  const SELECT_ARROW_PX = 20;
  const SEARCH_CROSS = { px: 3.25, perFontPx: 0.75 };
  const MODALS = '[role=dialog],[role=alertdialog],dialog[open]';
  const POPOVERS =
    '[role=menu],[role=listbox],[role=tooltip],[role=dialog],[popover],[data-trigger],[data-floats-over]';
  const PLAIN_FIELDS = /^(?:checkbox|radio|range|color|file|image|button|submit|reset)$/u;
  const root = document.scrollingElement ?? document.documentElement;
  const canvas = document.createElement('canvas').getContext('2d');

  interface Box {
    readonly left: number;
    readonly top: number;
    readonly right: number;
    readonly bottom: number;
  }
  interface Target {
    readonly element: Element;
    readonly name: string;
    readonly isText: boolean;
    readonly readBox: () => Box;
  }

  const styles = new Map<Element, CSSStyleDeclaration>();
  const styleOf = (element: Element): CSSStyleDeclaration => {
    const known = styles.get(element);
    if (known !== undefined) return known;
    const style = getComputedStyle(element);
    styles.set(element, style);
    return style;
  };
  const widthOf = (box: Box): number => Math.max(0, box.right - box.left);
  const heightOf = (box: Box): number => Math.max(0, box.bottom - box.top);
  // eslint-disable-next-line unicorn-js/consistent-function-scoping -- the page runs this function's own text and nothing around it
  const px = (value: number): string => String(Math.round(value));
  const intersect = (one: Box, other: Box): Box => ({
    left: Math.max(one.left, other.left),
    top: Math.max(one.top, other.top),
    right: Math.min(one.right, other.right),
    bottom: Math.min(one.bottom, other.bottom),
  });
  const viewport = (): Box => ({ left: 0, top: 0, right: innerWidth, bottom: innerHeight });
  const nameOf = (element: Element): string => {
    const words =
      element.getAttribute('aria-label') ??
      (element.textContent.trim() ||
        element.getAttribute('placeholder') ||
        element.getAttribute('name') ||
        element.getAttribute('data-testid') ||
        element.id ||
        element.className.toString().split(' ').slice(0, 3).join(' '));
    return `${element.tagName.toLowerCase()} "${words.replaceAll(/\s+/gu, ' ').trim().slice(0, LONGEST_NAME)}"`;
  };
  const drawn = new Map<Element | null, boolean>([[null, true]]);
  const isDrawn = (element: Element | null): boolean => {
    const known = drawn.get(element);
    if (known !== undefined || element === null) return known ?? true;
    const { clipPath, clip, overflow } = styleOf(element);
    const isHidden =
      element.matches('[aria-hidden=true],[inert]') ||
      /inset\((?:50|100)%/u.test(clipPath) ||
      /^rect\(0px, 0px, 0px, 0px\)$/u.test(clip);
    const box = overflow === 'visible' ? null : element.getBoundingClientRect();
    const isFlat = box !== null && (box.width < DRAWN_PX || box.height < DRAWN_PX);
    const isDrawnHere = !isHidden && !isFlat && isDrawn(element.parentElement);
    drawn.set(element, isDrawnHere);
    return isDrawnHere;
  };
  const isSeen = (element: Element): boolean =>
    isDrawn(element) &&
    element.checkVisibility({ opacityProperty: true, visibilityProperty: true });

  const opened = [...document.querySelectorAll(MODALS)].filter(
    (modal) => isSeen(modal) && modal.getBoundingClientRect().height > DRAWN_PX,
  );
  const scope = opened.at(-1) ?? document.body;

  const isScrollable = (element: Element, axis: 'X' | 'Y'): boolean =>
    /auto|scroll/u.test(styleOf(element)[`overflow${axis}`]);
  const isClipping = (element: Element, axis: 'X' | 'Y'): boolean =>
    /hidden|clip/u.test(styleOf(element)[`overflow${axis}`]);
  const isPageLocked = [root, document.body].some((element) => isClipping(element, 'Y'));
  const isContainer = (element: Element): boolean => {
    const { position, transform, filter, contain } = styleOf(element);
    return (
      position !== 'static' ||
      transform !== 'none' ||
      filter !== 'none' ||
      /paint|layout|strict|content/u.test(contain)
    );
  };

  const framesOf = new Map<Element, { frames: Element[]; isFixed: boolean }>();
  const readFrames = (element: Element): { frames: Element[]; isFixed: boolean } => {
    const known = framesOf.get(element);
    if (known !== undefined) return known;
    const frames: Element[] = [];
    let { position } = styleOf(element);
    for (let at = element.parentElement; at !== null && at !== root; at = at.parentElement) {
      if (at === document.body) break;
      if (position === 'fixed' && styleOf(at).transform === 'none') continue;
      if (position === 'absolute' && !isContainer(at)) continue;
      frames.push(at);
      ({ position } = styleOf(at));
    }
    const listed = { frames, isFixed: position === 'fixed' };
    framesOf.set(element, listed);
    return listed;
  };

  const readInk = (text: string, element: Element, pseudo: string | null = null) => {
    const { fontStyle, fontWeight, fontSize, fontFamily, letterSpacing, textTransform } =
      getComputedStyle(element, pseudo);
    if (canvas === null) return null;
    canvas.font = `${fontStyle} ${fontWeight} ${fontSize} ${fontFamily}`;
    canvas.letterSpacing = letterSpacing === 'normal' ? '0px' : letterSpacing;
    return canvas.measureText(textTransform === 'uppercase' ? text.toUpperCase() : text);
  };

  const readLines = (node: Text): { text: string; box: Box }[] => {
    const range = document.createRange();
    range.selectNodeContents(node);
    const rects = [...range.getClientRects()].filter((rect) => rect.width > 0 && rect.height > 0);
    const [first] = rects;
    if (first === undefined) return [];
    if (rects.every((rect) => Math.abs(rect.top - first.top) < 1))
      return [
        {
          text: node.data.trim(),
          box: {
            left: first.left,
            top: first.top,
            right: rects.at(-1)?.right ?? 0,
            bottom: first.bottom,
          },
        },
      ];
    const lines: { text: string; box: Box }[] = [];
    const words = [...node.data.matchAll(/\S+/gu)];
    for (const word of words) {
      range.setStart(node, word.index);
      range.setEnd(node, word.index + word[0].length);
      for (const rect of range.getClientRects()) {
        const last = lines.at(-1);
        if (last !== undefined && Math.abs(last.box.top - rect.top) < 1) {
          last.text = `${last.text} ${word[0]}`;
          last.box = { ...last.box, right: Math.max(last.box.right, rect.right) };
        } else {
          const { left, top, right, bottom } = rect;
          lines.push({ text: word[0], box: { left, top, right, bottom } });
        }
      }
    }
    return lines;
  };

  const shrinkToInk = (text: string, box: Box, element: Element): Box => {
    if (styleOf(element).writingMode !== 'horizontal-tb') return box;
    const ink = readInk(text, element);
    if (ink === null) return box;
    const scale = heightOf(box) / (ink.fontBoundingBoxAscent + ink.fontBoundingBoxDescent);
    const baseline = box.top + ink.fontBoundingBoxAscent * scale;
    return {
      ...box,
      top: baseline - ink.actualBoundingBoxAscent * scale,
      bottom: baseline + ink.actualBoundingBoxDescent * scale,
    };
  };

  const isShortened = (element: Element, frame: Element): boolean => {
    for (let at: Element | null = element; at !== null; at = at.parentElement) {
      const style = styleOf(at);
      if (style.textOverflow === 'ellipsis' && style.overflowX !== 'visible') return true;
      if (style.webkitLineClamp !== 'none' && style.webkitLineClamp !== '') return true;
      if (at === frame) return false;
    }
    return false;
  };

  // eslint-disable-next-line unicorn-js/consistent-function-scoping -- the page runs this function's own text and nothing around it
  const isPreview = (frame: Element): boolean =>
    [frame, frame.parentElement].some((at) => at?.matches(':has(> [data-opens-text])') === true);

  const isInPreview = (element: Element): boolean =>
    styleOf(element).clipPath !== 'none' && isPreview(element);

  const defects: LayoutDefect[] = [];
  const report = (kind: LayoutDefectKind, element: string, measure: string, by?: Element): void => {
    if (!defects.some((known) => known.kind === kind && known.element === element))
      defects.push({ kind, element, measure, ...(by === undefined ? {} : { by: nameOf(by) }) });
  };

  const judgeFrames = ({ element, name, isText }: Target, box: Box): void => {
    if (widthOf(box) <= 0 || heightOf(box) <= 0) return;
    const { frames, isFixed } = readFrames(element);
    const free = { X: false, Y: false };
    let isPreviewed = false;
    for (const frame of isText ? [element, ...frames] : frames) {
      const isScrolledDown = isScrollable(frame, 'Y') && frame.scrollHeight > frame.clientHeight;
      const isScrolledAcross = isScrollable(frame, 'X') && frame.scrollWidth > frame.clientWidth;
      const isListPushedAcross =
        isScrolledDown &&
        isScrolledAcross &&
        !frame.matches('[data-text-viewer],[data-scrolls-sideways]');
      free.X ||= isScrolledAcross && !isListPushedAcross;
      free.Y ||= isScrolledDown;
      isPreviewed ||= isPreview(frame);
      const outer = frame.getBoundingClientRect();
      const { borderTopWidth, borderLeftWidth } = styleOf(frame);
      if (outer.width < DRAWN_PX || outer.height < DRAWN_PX) return;
      const left = outer.left + Number.parseFloat(borderLeftWidth);
      const top = outer.top + Number.parseFloat(borderTopWidth);
      const [layoutWidth, layoutHeight] =
        frame instanceof HTMLElement
          ? [frame.offsetWidth, frame.offsetHeight]
          : [outer.width, outer.height];
      const [zoomX, zoomY] = [outer.width / layoutWidth, outer.height / layoutHeight];
      const right = left + (frame.clientWidth || outer.width) * zoomX;
      const bottom = top + (frame.clientHeight || outer.height) * zoomY;
      const isCutAcross = !free.X && (isClipping(frame, 'X') || isListPushedAcross);
      const isCutDown = !free.Y && isClipping(frame, 'Y') && !isPreviewed;
      const across = isCutAcross ? Math.max(left - box.left, box.right - right) : 0;
      const down = isCutDown ? Math.max(top - box.top, box.bottom - bottom) : 0;
      if (Math.max(across, down) <= ROUNDING_PX) continue;
      if (isText) {
        if (isShortened(element, frame)) return;
        const [lost, whole, way] =
          across > down
            ? ([across, widthOf(box), 'wide'] as const)
            : ([down, heightOf(box), 'high'] as const);
        report('cut', name, `${px(Math.min(lost, whole))} of ${px(whole)} px ${way} lost`, frame);
        return;
      }
      const seen = intersect(box, {
        left: isCutAcross ? left : box.left,
        right: isCutAcross ? right : box.right,
        top: isCutDown ? top : box.top,
        bottom: isCutDown ? bottom : box.bottom,
      });
      const share = (widthOf(seen) * heightOf(seen)) / (widthOf(box) * heightOf(box));
      if (share < LEAST_CONTROL_SEEN)
        report('cut', name, `${px(share * 100)} % of it shows`, frame);
      return;
    }
    const beyond = Math.max(-box.left, box.right - innerWidth);
    if (!free.X && beyond > (isText ? ROUNDING_PX : EDGE_PX)) {
      report('off the side', name, `${px(beyond)} px past a ${px(innerWidth)} px screen`);
      return;
    }
    if (free.Y || isPreviewed || (isText && [element, ...frames].some(isInPreview))) return;
    const isStuck = isFixed || isPageLocked;
    const above = isStuck ? -box.top : -(box.top + root.scrollTop);
    const below = isStuck ? box.bottom - innerHeight : 0;
    const lost = Math.max(above, below);
    if (lost > (isText ? INK_ROUNDING_PX : heightOf(box) * (1 - LEAST_CONTROL_SEEN)))
      report(
        'cut',
        name,
        `${px(lost)} px past the ${above > below ? 'top' : 'bottom'} of the screen`,
      );
  };

  const judgeBox = ({ element, name, readBox }: Target): void => {
    let block: Element | null = element;
    while (block !== null && /^(?:inline|contents)$/u.test(styleOf(block).display))
      block = block.parentElement;
    if (block === null || block === document.body || block instanceof SVGElement) return;
    if (styleOf(block).overflowX !== 'visible' || isTilted(element)) return;
    if (block.closest('[data-scrolls-sideways]') !== null) return;
    const ink = readBox();
    const pulled = [0, 0];
    for (let box: Element | null = block; box !== null; box = box.parentElement) {
      const style = styleOf(box);
      if (style.display === 'contents') continue;
      if (style.overflowX !== 'visible' || box === document.body) return;
      const { left, right, width } = box.getBoundingClientRect();
      if (width <= 1) return;
      const [pulledLeft = 0, pulledRight = 0] = pulled;
      if (Math.max(ink.right - right - pulledRight, left - pulledLeft - ink.left) > ROUNDING_PX) {
        report('wider than its box', name, `${px(widthOf(ink))} px in a box of ${px(width)} px`);
        return;
      }
      const { transform, translate, scale } = style;
      if ([transform, translate, scale].some((move) => move !== 'none')) return;
      if (/^(?:absolute|fixed)$/u.test(style.position)) return;
      pulled[0] = pulledLeft + Math.max(0, -Number.parseFloat(style.marginLeft));
      pulled[1] = pulledRight + Math.max(0, -Number.parseFloat(style.marginRight));
    }
  };

  const listTexts = (): Target[] => {
    const found: Target[] = [];
    const walker = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const node = walker.currentNode;
      const element = node.parentElement;
      if (!(node instanceof Text) || element === null || node.data.trim() === '') continue;
      if (element.closest('script,style,noscript,textarea,select,option,title') !== null) continue;
      if (!isSeen(element)) continue;
      const start = element.getBoundingClientRect();
      for (const { text, box } of readLines(node)) {
        const ink = shrinkToInk(text, box, element);
        found.push({
          element,
          name: `text "${text.slice(0, LONGEST_NAME)}"`,
          isText: true,
          readBox: () => {
            const now = element.getBoundingClientRect();
            const [across, down] = [now.left - start.left, now.top - start.top];
            return {
              left: ink.left + across,
              right: ink.right + across,
              top: ink.top + down,
              bottom: ink.bottom + down,
            };
          },
        });
      }
    }
    return found;
  };
  const readDrawnBox = (element: Element): Box => {
    const shapes = [...element.querySelectorAll('*')].filter(
      (shape) =>
        shape instanceof SVGGraphicsElement &&
        !shape.matches('svg,g,a,switch') &&
        shape.getClientRects().length > 0 &&
        shape.closest('defs,symbol,clipPath,mask,pattern,marker') === null,
    );
    const isCropped = shapes.some((shape) => shape.parentElement?.closest('svg svg') !== null);
    if (!(element instanceof SVGGElement) || !isCropped) return element.getBoundingClientRect();
    const boxes = shapes.map((shape) => {
      const crop = shape.parentElement?.closest('svg svg');
      const matrix =
        crop?.parentElement instanceof SVGGraphicsElement
          ? crop.parentElement.getScreenCTM()
          : null;
      if (!(crop instanceof SVGSVGElement) || matrix === null) return shape.getBoundingClientRect();
      const { x, y, width, height } = crop;
      const [left, top] = [x.baseVal.value, y.baseVal.value];
      const corner = new DOMPoint(left, top).matrixTransform(matrix);
      const far = new DOMPoint(left + width.baseVal.value, top + height.baseVal.value);
      const { x: right, y: bottom } = far.matrixTransform(matrix);
      return intersect(shape.getBoundingClientRect(), {
        left: corner.x,
        top: corner.y,
        right,
        bottom,
      });
    });
    return {
      left: Math.min(...boxes.map(({ left }) => left)),
      top: Math.min(...boxes.map(({ top }) => top)),
      right: Math.max(...boxes.map(({ right }) => right)),
      bottom: Math.max(...boxes.map(({ bottom }) => bottom)),
    };
  };
  const listControls = (): Target[] =>
    [...scope.querySelectorAll(CONTROLS)].filter(isSeen).map((element) => ({
      element,
      name: nameOf(element),
      isText: false,
      readBox: () => readDrawnBox(element),
    }));

  // eslint-disable-next-line unicorn-js/consistent-function-scoping -- the page runs this function's own text and nothing around it
  const readOpacity = (color: string): number => {
    if (color === 'transparent') return 0;
    const alpha = /(?:,|\/)\s*([\d.]+%?)\)$/u.exec(color)?.[1];
    if (!color.startsWith('rgba') && !color.includes('/')) return 1;
    if (alpha === undefined) return 1;
    return alpha.endsWith('%') ? Number.parseFloat(alpha) / 100 : Number(alpha);
  };
  const isPaintedAt = (element: Element, x: number, y: number): boolean => {
    const { backgroundColor, backgroundImage, opacity } = styleOf(element);
    if (Number(opacity) < OPAQUE) return false;
    if (readOpacity(backgroundColor) >= OPAQUE || backgroundImage.includes('url(')) return true;
    if (element.matches('img,video,canvas')) return true;
    return [...element.childNodes].some((node) => {
      if (!(node instanceof Text) || node.data.trim() === '') return false;
      return readLines(node).some(({ text, box }) => {
        const ink = shrinkToInk(text, box, element);
        return ink.left <= x && x <= ink.right && ink.top <= y && y <= ink.bottom;
      });
    });
  };
  const drawers = [...document.querySelectorAll('[aria-expanded=true][aria-controls]')].flatMap(
    (control) => document.getElementById(control.getAttribute('aria-controls') ?? '') ?? [],
  );
  const isOpenedOver = (hit: Element, element: Element): boolean =>
    [hit.closest(POPOVERS), ...drawers.filter((drawer) => drawer.contains(hit))].some(
      (opened) => opened !== null && !opened.contains(element),
    );
  const findCover = (element: Element, x: number, y: number): Element | null => {
    const pile = document.elementsFromPoint(x, y);
    const own = pile.findIndex((hit) => hit === element || element.contains(hit));
    const above = own === -1 ? pile : pile.slice(0, own);
    for (const hit of above) {
      if (hit.contains(element)) {
        if (own === -1) return null;
        continue;
      }
      if (hit.closest('label')?.contains(element) === true) continue;
      if (
        isOpenedOver(hit, element) ||
        !hit.checkVisibility({ opacityProperty: true, visibilityProperty: true })
      )
        continue;
      if (isPaintedAt(hit, x, y)) return hit;
    }
    return null;
  };
  const isTilted = (element: Element | null): boolean => {
    if (element === null) return false;
    const { transform, rotate } = styleOf(element);
    const slant = /^matrix\([^,]+, ([^,]+)/u.exec(transform)?.[1];
    return rotate !== 'none' || Number(slant ?? 0) !== 0 || isTilted(element.parentElement);
  };
  const isUnderItsTile = ({ element, isText }: Target, cover: Element): boolean => {
    const tile = element.parentElement;
    if (isText || tile === null || element.textContent.trim() !== '') return false;
    if (!tile.contains(cover)) return false;
    const own = element.getBoundingClientRect();
    const { position } = styleOf(element);
    const whole = position === 'fixed' ? viewport() : tile.getBoundingClientRect();
    return (
      /absolute|fixed/u.test(position) &&
      own.width >= widthOf(whole) - EDGE_PX * 2 &&
      own.height >= heightOf(whole) - EDGE_PX * 2
    );
  };
  const listPoints = (box: Box, isText: boolean, isCentreOnly: boolean): [number, number][] => {
    const [width, height] = [widthOf(box), heightOf(box)];
    const [x, y] = [box.left + width / 2, box.top + height / 2];
    if (isCentreOnly) return [[x, y]];
    if (isText)
      return [
        [box.left + Math.min(EDGE_PX, width / 2), y],
        [x, y],
        [box.right - Math.min(EDGE_PX, width / 2), y],
      ];
    return [
      [x, y],
      [x, box.top + height * 0.2],
      [x, box.bottom - height * 0.2],
    ];
  };
  const readCover = (target: Target): { cover: Element; share: string } | null => {
    const box = target.readBox();
    const { frames } = readFrames(target.element);
    const seen = [...(target.isText ? [target.element] : []), ...frames]
      .filter((frame) => styleOf(frame).overflow !== 'visible')
      .map((frame) => frame.getBoundingClientRect())
      .reduce<Box>(intersect, viewport());
    const points = listPoints(box, target.isText, isTilted(target.element)).filter(
      ([x, y]) => x > seen.left && x < seen.right && y > seen.top && y < seen.bottom,
    );
    const covers = points
      .map(([x, y]) => findCover(target.element, x, y))
      .filter((cover) => cover !== null)
      .filter((cover) => !isUnderItsTile(target, cover));
    const [cover] = covers;
    return cover === undefined
      ? null
      : { cover, share: `${String(covers.length)} of ${String(points.length)} points` };
  };

  const touchable = new CSSStyleSheet();
  touchable.replaceSync('* { pointer-events: auto !important }');
  document.adoptedStyleSheets.push(touchable);
  const texts = listTexts();
  const controls = listControls();
  const targets = [...texts, ...controls];
  for (const target of targets) judgeFrames(target, target.readBox());
  for (const text of texts) judgeBox(text);

  for (const field of scope.querySelectorAll<
    HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
  >('input,select,textarea')) {
    if (!isSeen(field) || PLAIN_FIELDS.test(field.type) || field.type === 'hidden') continue;
    const style = styleOf(field);
    const fontPx = Number.parseFloat(style.fontSize);
    const sumOf = (...sizes: readonly string[]): number =>
      sizes.reduce((sum, size) => sum + Number.parseFloat(size), 0);
    const isSelect = field instanceof HTMLSelectElement;
    const browserControls: Readonly<Record<string, number>> = {
      search: SEARCH_CROSS.px + SEARCH_CROSS.perFontPx * fontPx,
      'select-one': isSelect && field.size > 1 ? 0 : SELECT_ARROW_PX,
    };
    const drawnByBrowser = style.appearance === 'none' ? 0 : (browserControls[field.type] ?? 0);
    const room =
      field.offsetWidth -
      drawnByBrowser -
      sumOf(style.paddingLeft, style.paddingRight, style.borderLeftWidth, style.borderRightWidth);
    const height =
      field.offsetHeight -
      sumOf(style.paddingTop, style.paddingBottom, style.borderTopWidth, style.borderBottomWidth);
    const shown = isSelect
      ? (field.selectedOptions[0]?.text ?? '')
      : field.value === ''
        ? field.placeholder
        : /number|date|time|month|week/u.test(field.type) || field.inputMode === 'numeric'
          ? field.value
          : '';
    const isPlaceholder = !isSelect && field.value === '';
    const isDrawnByEngine = /date|time|month|week/u.test(field.type);
    const wanted = isDrawnByEngine
      ? 0
      : (readInk(shown, field, isPlaceholder ? '::placeholder' : null)?.actualBoundingBoxRight ??
          0) ||
        0;
    const isLimited = !isSelect && field.maxLength > 0 && field.maxLength <= LEAST_FIELD_EMS * 2;
    if (height + ROUNDING_PX < fontPx)
      report(
        'squeezed field',
        nameOf(field),
        `${px(height)} px high for a text of ${px(fontPx)} px`,
      );
    else if (
      !(field instanceof HTMLTextAreaElement) &&
      style.textOverflow !== 'ellipsis' &&
      (wanted > room + ROUNDING_PX ||
        (field.type === 'number' && field.scrollWidth > field.clientWidth + ROUNDING_PX))
    )
      report(
        'squeezed field',
        nameOf(field),
        wanted > room + ROUNDING_PX
          ? `"${shown.slice(0, LONGEST_NAME)}" takes ${px(wanted)} px in ${px(room)} px`
          : `"${shown.slice(0, LONGEST_NAME)}" and its arrows take ${px(field.scrollWidth)} px in ${px(field.clientWidth)} px`,
      );
    else if (
      !isSelect &&
      !isLimited &&
      field.type !== 'number' &&
      field.inputMode !== 'numeric' &&
      room < fontPx * LEAST_FIELD_EMS
    )
      report('squeezed field', nameOf(field), `${px(room)} px wide for a text of ${px(fontPx)} px`);
  }

  const nearestScroller = (element: Element): Element =>
    readFrames(element).frames.find((frame) => isScrollable(frame, 'Y')) ?? root;
  const listRows = (list: Element): Element[] =>
    [...list.children].flatMap((row) =>
      styleOf(row).display === 'contents' ? listRows(row) : isSeen(row) ? [row] : [],
    );
  if (shouldFit) {
    const lists = [...scope.querySelectorAll(LISTS)].filter(
      (list) => isSeen(list) && list.closest('[data-text-viewer]') === null,
    );
    for (const list of lists) {
      if (lists.some((other) => other !== list && other.contains(list))) continue;
      const rows = [list, ...lists.filter((other) => list.contains(other))].flatMap(listRows);
      const scroller = isScrollable(list, 'Y') ? list : nearestScroller(list);
      if (rows.length === 0 || scroller.scrollHeight <= scroller.clientHeight + ROUNDING_PX)
        continue;
      if (scroller !== root && !isScrollable(scroller, 'Y')) continue;
      const frames = readFrames(list).frames.filter(
        (frame) => isClipping(frame, 'Y') || isScrollable(frame, 'Y'),
      );
      const seen = [...(scroller === root ? [] : [scroller]), ...frames]
        .map((frame) => frame.getBoundingClientRect())
        .reduce<Box>(intersect, viewport());
      const boxes = rows.map((row) => row.getBoundingClientRect()).filter((box) => box.height > 0);
      const isWhole = (box: Box): boolean => {
        if (box.top < seen.top - ROUNDING_PX || box.bottom > seen.bottom + ROUNDING_PX)
          return false;
        const [x, y] = [box.left + widthOf(box) / 2, box.bottom - EDGE_PX];
        const [hit] = document.elementsFromPoint(x, y);
        return (
          hit === undefined || list.contains(hit) || hit.contains(list) || !isPaintedAt(hit, x, y)
        );
      };
      const least = Math.min(...boxes.map(heightOf));
      if (boxes.length === 0 || boxes.some(isWhole)) continue;
      if (least > heightOf(seen) && heightOf(seen) >= innerHeight * TALL_LIST) continue;
      const room = intersect(seen, {
        ...seen,
        top: Math.max(seen.top, Math.min(...boxes.map((box) => box.top))),
      });
      report(
        'no whole row',
        nameOf(list),
        `rows of ${px(least)} px or more, ${px(heightOf(room))} px to show them`,
      );
    }
  }

  const scrollers = [root, ...scope.querySelectorAll('*')].filter(
    (element) =>
      (element === root || isScrollable(element, 'Y') || isScrollable(element, 'X')) &&
      (element.scrollHeight > element.clientHeight + 1 ||
        element.scrollWidth > element.clientWidth + 1),
  );
  const places = scrollers.map(
    (element) => [element, element.scrollLeft, element.scrollTop] as const,
  );
  const restore = (): void => {
    for (const [element, left, top] of places) element.scrollTo({ left, top, behavior: 'instant' });
  };
  const suspects = new Set(targets.filter((target) => readCover(target) !== null));
  for (const scroller of scrollers) {
    scroller.scrollTo({ top: scroller.scrollHeight, behavior: 'instant' });
    for (const target of targets)
      if (scroller.contains(target.element) && readCover(target) !== null) suspects.add(target);
  }
  restore();
  for (const target of suspects) {
    const covers = PLACES_TO_READ.map((block) => {
      target.element.scrollIntoView({ block, inline: 'center', behavior: 'instant' });
      const cover = readCover(target);
      restore();
      return cover;
    });
    const [covered] = covers;
    if (covered === undefined || covered === null || covers.includes(null)) continue;
    report('covered', target.name, covered.share, covered.cover);
  }
  document.adoptedStyleSheets = document.adoptedStyleSheets.filter((sheet) => sheet !== touchable);
  if (places.length > 0)
    await new Promise((resolve) => {
      requestAnimationFrame(() => {
        requestAnimationFrame(resolve);
      });
      setTimeout(resolve, 500);
    });
  return defects;
}
