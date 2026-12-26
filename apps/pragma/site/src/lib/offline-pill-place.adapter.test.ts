// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createOfflinePillPlace, type OfflinePillPlace } from './offline-pill-place.adapter';

const WIDTH_BY_EXTENT: Readonly<Record<string, number>> = {
  whole: 200,
  short: 150,
  state: 100,
  dot: 8,
};
const DOT_HEIGHT = 8;
const PILL_HEIGHT = 24;
const PAGE = DOMRect.fromRect({ width: 375, height: 500 });

function drawAt(element: Element, ...[left, top, width, height]: readonly number[]): void {
  const box = DOMRect.fromRect({ x: left, y: top, width, height });
  Object.assign(element, { getBoundingClientRect: () => box });
}

function addTo(
  parent: Element,
  tag: string,
  text: string,
  ...box: [number, number, number, number]
) {
  const element = document.createElement(tag);
  element.textContent = text;
  drawAt(element, ...box);
  parent.append(element);
  return element;
}

// @FollowsBlueprint test-component-render
describe('the place of the offline pill', () => {
  let main: HTMLElement;
  let anchor: HTMLElement;
  let place: OfflinePillPlace;
  let release: (() => void) | undefined;
  let resizeHeader: () => void;
  const observed: Element[] = [];

  function openHeader(...title: [number, number, number, number]): HTMLElement {
    const header = document.createElement('header');
    header.dataset.pageHeader = '';
    header.style.paddingRight = '16px';
    drawAt(header, 0, 0, 375, 120);
    addTo(header, 'h1', 'Sessions', ...title);
    main.append(header);
    return header;
  }

  function readPlace() {
    const { extent } = place.element.dataset;
    const { top, right } = place.element.style;
    return { extent, top, right, parent: place.element.parentElement };
  }

  beforeEach(() => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(settle: () => void) {
          resizeHeader = settle;
        }
        observe = (element: Element) => observed.push(element);
        disconnect = () => void (observed.length = 0);
      },
    );
    vi.spyOn(Range.prototype, 'getClientRects').mockImplementation(function (this: Range) {
      const box = this.startContainer.parentElement?.getBoundingClientRect() ?? PAGE;
      const collapsed = DOMRect.fromRect({ x: 300, y: 20 });
      return Object.assign([box, collapsed], { item: () => box });
    });
    vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(375);
    main = document.createElement('main');
    drawAt(main, 0, 0, 375, 500);
    anchor = document.createElement('div');
    main.append(anchor);
    document.body.append(main);
    place = createOfflinePillPlace();
    place.element.getBoundingClientRect = () => {
      const extent = place.element.dataset.extent ?? '';
      const height = extent === 'dot' ? DOT_HEIGHT : PILL_HEIGHT;
      return DOMRect.fromRect({ width: WIDTH_BY_EXTENT[extent] ?? 0, height });
    };
    addTo(place.element, 'p', '', 200, 13, 100, 24);
  });

  afterEach(() => {
    release?.();
    release = undefined;
    document.body.replaceChildren();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('stands on the line of the title, out of the flow of the page and of its presses', () => {
    const header = openHeader(16, 8, 100, 34);
    release = place.follow(anchor);
    expect(readPlace()).toEqual({ extent: 'whole', top: '13px', right: '16px', parent: header });
    expect(place.element.className).toContain('absolute');
    expect(place.element.className).toContain('pointer-events-none');
  });

  it('keeps the margin of the header, and its place under a notice that pushed the header down', () => {
    const header = openHeader(16, 65, 60, 34);
    drawAt(header, 0, 57, 375, 120);
    header.style.paddingRight = '36px';
    release = place.follow(anchor);
    expect(readPlace()).toMatchObject({ extent: 'whole', top: '13px', right: '36px' });
  });

  it('goes down to the next line when a control holds the first, whatever its text', () => {
    const header = openHeader(16, 8, 100, 34);
    addTo(header, 'input', '', 150, 3, 209, 44);
    addTo(header, 'button', 'All', 16, 60, 80, 40);
    release = place.follow(anchor);
    expect(readPlace()).toMatchObject({ extent: 'whole', top: '68px' });
  });

  it('writes the bare count, then the state, then the dot alone in the margin, as room lacks', () => {
    const header = openHeader(16, 8, 180, 34);
    release = place.follow(anchor);
    expect(readPlace()).toMatchObject({ extent: 'short', top: '13px' });
    const button = addTo(header, 'button', 'Go', 320, 8, 39, 34);
    resizeHeader();
    expect(readPlace()).toMatchObject({ extent: 'state', top: '13px', right: '61px' });
    drawAt(button, 280, 8, 79, 34);
    resizeHeader();
    expect(readPlace()).toMatchObject({ extent: 'dot', top: '21px', right: '4px' });
    button.remove();
    window.dispatchEvent(new Event('resize'));
    expect(readPlace().extent).toBe('short');
  });

  it('sees no obstacle in what is hidden, nor in a box that only holds the others', () => {
    const header = openHeader(16, 8, 100, 34);
    const row = addTo(header, 'div', '', 16, 8, 343, 34);
    addTo(row, 'span', 'Sort', 16, 8, 30, 20);
    addTo(header, 'button', 'Hidden', 200, 20, 1, 1);
    addTo(header, 'button', 'Flat', 200, 20, 100, 0);
    release = place.follow(anchor);
    expect(readPlace().extent).toBe('whole');
  });

  it('keeps clear of a picture without text', () => {
    const header = openHeader(16, 8, 100, 34);
    addTo(header, 'svg', '', 180, 8, 179, 34);
    release = place.follow(anchor);
    expect(readPlace().extent).toBe('dot');
  });

  it('follows the member from one page to the next, and what the page draws later', async () => {
    const first = openHeader(16, 8, 100, 34);
    release = place.follow(anchor);
    expect(observed).toEqual([first]);
    first.remove();
    const second = openHeader(16, 44, 100, 34);
    await vi.waitFor(() => expect(readPlace()).toMatchObject({ top: '49px', parent: second }));
    expect(observed).toEqual([second]);
    addTo(second, 'button', 'Edit', 180, 40, 179, 44);
    await vi.waitFor(() => expect(readPlace().extent).toBe('dot'));
  });

  it('stays still over a scrolled page that has no header, and returns to the flow of the next header', async () => {
    drawAt(main, 0, -80, 375, 900);
    release = place.follow(anchor);
    expect(readPlace()).toMatchObject({ top: '18px', right: '16px' });
    expect(place.element.dataset.onPage).toBe('');
    openHeader(16, 8, 100, 34);
    await vi.waitFor(() => expect(place.element.dataset.onPage).toBeUndefined());
  });

  it('stands on the page itself, off its edge, when the page has no header', () => {
    release = place.follow(anchor);
    expect(readPlace()).toEqual({ extent: 'whole', top: '18px', right: '16px', parent: main });
  });

  it('stands on a page whose header is hidden, over its scene and near its top', () => {
    const header = openHeader(0, 0, 0, 0);
    drawAt(header, 0, 0, 0, 0);
    addTo(main, 'canvas', '', 0, 0, 375, 500);
    addTo(main, 'p', 'Far below', 16, 400, 60, 20);
    addTo(main, 'button', 'Cables', 16, 100, 100, 40);
    release = place.follow(anchor);
    expect(readPlace()).toEqual({ extent: 'whole', top: '108px', right: '16px', parent: main });
    header.remove();
    for (const button of main.querySelectorAll('button')) button.remove();
    resizeHeader();
    expect(readPlace().extent).toBe('dot');
  });

  it('waits outside the page until there is something to say', async () => {
    place.element.replaceChildren();
    const header = openHeader(16, 8, 100, 34);
    release = place.follow(anchor);
    expect(readPlace().parent).toBeNull();
    place.element.append(document.createElement('p'));
    await vi.waitFor(() => expect(readPlace().parent).toBe(header));
  });

  it('measures again once the letters of the page have loaded, and leaves with the shell', () => {
    const header = openHeader(16, 8, 100, 34);
    release = place.follow(anchor);
    const [title] = header.children;
    if (title !== undefined) drawAt(title, 16, 8, 180, 34);
    document.fonts.dispatchEvent(new Event('loadingdone'));
    expect(readPlace().extent).toBe('short');
    release?.();
    release = undefined;
    expect(readPlace().parent).toBeNull();
    document.fonts.dispatchEvent(new Event('loadingdone'));
    window.dispatchEvent(new Event('resize'));
    expect(readPlace().parent).toBeNull();
    expect(observed).toEqual([]);
  });

  it('does nothing when React detaches its anchor, or outside a page', () => {
    expect(place.follow(null)).toBeUndefined();
    expect(place.follow(document.createElement('div'))).toBeUndefined();
  });
});
