import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { measureScrolling, type ScrollAxis, type ScrollMeasure } from './scroll-measure.core';

const SCREEN_HEIGHT = 667;
const LAYOUT_LENGTHS = ['scrollHeight', 'clientHeight', 'scrollWidth', 'clientWidth'] as const;

function readBox(element: Element): DOMRect {
  const [left = 0, top = 0, width = 0, height = 0] = (element.getAttribute('data-box') ?? '')
    .split(' ')
    .map(Number);
  return DOMRect.fromRect({ x: left, y: top, width, height });
}

function draw(html: string): void {
  document.body.innerHTML = html;
}

function measureAll(axis: ScrollAxis = 'down'): readonly ScrollMeasure[] {
  return measureScrolling(window).filter((measure) => measure.axis === axis);
}

function measurePage(axis: ScrollAxis = 'down'): ScrollMeasure | undefined {
  return measureAll(axis).find(({ isPage }) => isPage);
}

function measureInner(axis: ScrollAxis = 'down'): ScrollMeasure | undefined {
  return measureAll(axis).find(({ isPage }) => !isPage);
}

beforeEach(() => {
  vi.stubGlobal('innerHeight', SCREEN_HEIGHT);
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    return readBox(this);
  });
  for (const length of LAYOUT_LENGTHS)
    vi.spyOn(Element.prototype, length, 'get').mockImplementation(function (this: Element) {
      return Number(this.getAttribute(`data-${length.toLowerCase()}`));
    });
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
  document.documentElement.removeAttribute('style');
  document.body.removeAttribute('style');
});

const ROWS = '<li data-box="20 100 300 50"></li><li data-box="20 250 200 50"></li>';

describe('measureScrolling, on the page', () => {
  it('measures both axes of the page', () => {
    document.documentElement.setAttribute('data-scrollheight', '1200');
    document.documentElement.setAttribute('data-clientheight', '667');
    document.documentElement.setAttribute('data-scrollwidth', '400');
    document.documentElement.setAttribute('data-clientwidth', '375');
    expect(measureScrolling(window)).toEqual([
      {
        element: 'the page',
        isPage: true,
        mark: null,
        isMovedByPage: false,
        isTextField: false,
        isTextViewer: false,
        isScrollable: true,
        axis: 'down',
        contentPx: 1200,
        viewPx: 667,
        listCount: 0,
        strangerCount: 0,
        listedPx: 0,
        markedPx: 0,
        screenHeightPx: SCREEN_HEIGHT,
      },
      expect.objectContaining({ axis: 'sideways', contentPx: 400, viewPx: 375 }),
    ]);
    for (const name of document.documentElement.getAttributeNames())
      document.documentElement.removeAttribute(name);
  });

  it.each([
    ['its root hides', () => document.documentElement.style.setProperty('overflow-y', 'hidden')],
    ['its body clips', () => document.body.style.setProperty('overflow-y', 'clip')],
  ])('is locked on the axis %s, and only there', (_shape, lock) => {
    lock();
    expect(measurePage()?.isScrollable).toBe(false);
    expect(measurePage('sideways')?.isScrollable).toBe(true);
  });

  it('counts the longest list down, and none sideways', () => {
    draw(`<ul>${ROWS}</ul><ol><li data-box="0 0 9 9"></li><li data-box="0 9 9 9"></li></ol>`);
    expect(measurePage()).toMatchObject({ listCount: 2, listedPx: 200, markedPx: 0 });
    expect(measurePage('sideways')).toMatchObject({ listedPx: 0, markedPx: 0 });
  });

  it('counts apart the marked list that the page moves', () => {
    draw(`<ul data-scrolls="list" data-scrolls-with-page>${ROWS}</ul>`);
    expect(measurePage()).toMatchObject({ markedPx: 200, strangerCount: 0 });
    expect(measurePage('sideways')?.markedPx).toBe(0);
  });

  it('finds the list inside a marked frame that the page moves', () => {
    draw(`<div data-scrolls="list" data-scrolls-with-page><ul>${ROWS}</ul></div>`);
    expect(measurePage()?.markedPx).toBe(200);
  });

  it('does not count a marked list that scrolls by itself', () => {
    draw(`<ul data-scrolls="list" data-box="0 0 9 9">${ROWS}</ul>`);
    expect(measurePage()?.markedPx).toBe(0);
  });
});

describe('measureScrolling, on what is inside', () => {
  it.each(['auto', 'scroll'])('watches a drawn element whose overflow is %s', (overflow) => {
    draw(`<div data-box="0 0 9 9" style="overflow-y: ${overflow}">Songs</div>`);
    expect(measureInner()).toMatchObject({ element: 'div "Songs"', isScrollable: true });
    expect(measureInner('sideways')?.isScrollable).toBe(false);
  });

  it.each([
    ['is not drawn', '<div style="overflow-y: auto">Songs</div>'],
    ['has no width', '<div data-box="0 0 0 9" style="overflow-y: auto">Songs</div>'],
    ['has no height', '<div data-box="0 0 9 0" style="overflow-y: auto">Songs</div>'],
    ['cannot scroll', '<div data-box="0 0 9 9">Songs</div>'],
    ['is a select', '<select data-box="0 0 9 9" style="overflow-y: auto"></select>'],
  ])('leaves out an element that %s', (_shape, html) => {
    draw(html);
    expect(measureInner()).toBeUndefined();
  });

  it('takes the element the document scrolls as the page, once', () => {
    draw('<main data-box="0 0 9 9" style="overflow-y: auto"></main>');
    Object.defineProperty(document, 'scrollingElement', {
      configurable: true,
      value: document.querySelector('main'),
    });
    expect(measureAll().map(({ element }) => element)).toEqual(['the page']);
    Reflect.deleteProperty(document, 'scrollingElement');
  });

  it('watches a marked element that does not scroll', () => {
    draw('<div data-box="0 0 9 9" data-scrolls="short-phone"></div>');
    expect(measureInner()).toMatchObject({ mark: 'short-phone', isScrollable: false });
  });

  it('names an element by its label, else by the start of its text', () => {
    draw(`<p data-box="0 0 9 9" data-scrolls="text" aria-label=" Notes ">${'a'.repeat(50)}</p>`);
    expect(measureInner()?.element).toBe('p "Notes"');
    document.querySelector('p')?.removeAttribute('aria-label');
    expect(measureInner()?.element).toBe(`p "${'a'.repeat(40)}"`);
  });

  it('tells a text field and a text viewer', () => {
    draw('<textarea data-box="0 0 9 9" data-scrolls="field"></textarea>');
    expect(measureInner()).toMatchObject({ isTextField: true, isTextViewer: false });
    draw('<div data-box="0 0 9 9" data-scrolls="text" data-text-viewer></div>');
    expect(measureInner()).toMatchObject({ isTextField: false, isTextViewer: true });
  });
});

function drawFrame(content: string, attributes = ''): void {
  draw(`<div data-box="0 0 9 9" data-scrolls="list" ${attributes}>${content}</div>`);
}

describe('measureScrolling, on the lists an element holds', () => {
  it('measures a marked list by its own rows, on each axis', () => {
    draw(`<ul data-box="0 0 9 9" data-scrolls="list">${ROWS}</ul>`);
    expect(measureInner()).toMatchObject({ listCount: 1, strangerCount: 0, listedPx: 200 });
    expect(measureInner('sideways')?.listedPx).toBe(300);
  });

  it('measures the longer list a marked list holds', () => {
    draw(
      `<ul data-box="0 0 9 9" data-scrolls="list" style="overflow-y: auto"><li><ol>${ROWS}</ol></li></ul>`,
    );
    expect(measureInner()).toMatchObject({ listCount: 1, listedPx: 200 });
  });

  it.each([
    'ul',
    'ol',
    'table',
    'tbody',
    'div role="list"',
    'div role="listbox"',
    'div role="feed"',
    'div role="grid"',
    'div role="table"',
    'div role="tablist"',
  ])('knows <%s> as a list', (tag) => {
    document.body.replaceChildren();
    const [name = '', role] = tag.split(' role=');
    const list = document.createElement(name);
    if (role !== undefined) list.setAttribute('role', role.replaceAll('"', ''));
    const frame = document.createElement('div');
    frame.setAttribute('style', 'overflow-y: auto');
    frame.setAttribute('data-box', '0 0 9 9');
    frame.append(list);
    document.body.append(frame);
    expect(measureInner()?.listCount).toBe(1);
  });

  it('counts a list once with the lists it nests', () => {
    drawFrame(`<ul><li><ul></ul></li></ul>`, 'style="overflow-y: auto"');
    expect(measureInner()?.listCount).toBe(1);
  });

  it('counts two lists side by side', () => {
    drawFrame('<ul></ul><ul></ul>', 'style="overflow-y: auto"');
    expect(measureInner()?.listCount).toBe(2);
  });

  it('leaves out the list of a scroller it holds', () => {
    drawFrame(
      `<section style="overflow-x: auto"><ul>${ROWS}</ul></section>`,
      'style="overflow-y: auto"',
    );
    expect(measureInner()).toMatchObject({ listCount: 0, listedPx: 0 });
  });

  it('leaves the list of a scrolling body to the page', () => {
    document.body.style.overflowY = 'auto';
    draw(`<ul>${ROWS}</ul>`);
    expect(measurePage()?.listCount).toBe(1);
    draw('<p data-box="0 0 9 9">Songs</p>');
    expect(measurePage()?.strangerCount).toBe(0);
  });

  it('gives the list of a frame that does not scroll to the page, unless the page moves it', () => {
    drawFrame('<ul></ul>');
    expect(measureInner()?.listCount).toBe(0);
    drawFrame('<ul></ul>', 'data-scrolls-with-page');
    expect(measureInner()).toMatchObject({ listCount: 1, isMovedByPage: true });
  });

  it('counts what is drawn beside the list, but not what is pinned, hidden or around it', () => {
    drawFrame(
      `<section data-box="0 0 9 9"><ul data-box="0 0 9 9"><li data-box="0 0 9 9"></li></ul></section>
       <p data-box="0 0 9 9"></p>
       <p></p>
       <header data-box="0 0 9 9" style="position: sticky"><b data-box="0 0 9 9"></b></header>`,
      'style="overflow-y: auto"',
    );
    expect(measureInner()?.strangerCount).toBe(1);
  });

  it('counts a stranger in a frame that is itself in a pinned element', () => {
    draw(`<aside style="position: sticky"><div data-box="0 0 9 9" data-scrolls="list">
      <p data-box="0 0 9 9"></p></div></aside>`);
    expect(measureInner()?.strangerCount).toBe(1);
  });

  it('counts nothing for a list of a single drawn row', () => {
    draw(`<ul data-box="0 0 9 9" data-scrolls="list">
      <li data-box="0 0 300 500"></li><li data-box="0 900 0 9"></li></ul>`);
    expect(measureInner()?.listedPx).toBe(0);
  });

  it('counts the whole height of a list that draws only its visible rows', () => {
    draw(`<ul data-box="0 0 9 5000" data-scrolls="list">
      <li aria-setsize="64" data-box="0 0 9 9"></li><li data-box="0 9 9 9"></li></ul>`);
    expect(measureInner()?.listedPx).toBe(5000);
  });

  it('counts the rows of a list that draws every row it announces', () => {
    draw(`<ul data-box="0 0 9 5000" data-scrolls="list">
      <li aria-setsize="2" data-box="0 0 9 9"></li><li aria-setsize="2" data-box="0 9 9 9"></li></ul>`);
    expect(measureInner()?.listedPx).toBe(18);
  });
});
