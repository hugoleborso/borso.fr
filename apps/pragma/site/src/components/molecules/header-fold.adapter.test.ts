// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { followListUnderHeader } from './header-fold.adapter';

const HEADER_WITH_TABS =
  '<header data-page-header><a>Setlists</a><div data-page-header-actions></div>' +
  '<div role="tablist"></div></header>';

function find(selector: string): HTMLElement {
  const element = document.querySelector<HTMLElement>(selector);
  if (element === null) throw new Error(`no ${selector}`);
  return element;
}

function place(selector: string, top: number, height: number): void {
  vi.spyOn(find(selector), 'getBoundingClientRect').mockReturnValue(
    new DOMRect(0, top, 375, height),
  );
}

function openPage(header: string) {
  document.body.innerHTML = `<section>${header}<ol data-list></ol><p></p></section>`;
  const onScroll = vi.fn();
  const leave = followListUnderHeader('[data-list]', onScroll)(find('section'));
  return { onScroll, leave };
}

function scroll(element: HTMLElement, target: EventTarget = element): void {
  Object.defineProperty(element, 'scrollHeight', { value: 900, configurable: true });
  Object.defineProperty(element, 'clientHeight', { value: 300, configurable: true });
  Object.assign(element, { scrollTop: 40 });
  target.dispatchEvent(new Event('scroll'));
}

// @FollowsBlueprint test-pure-unit
describe('the scroll of a list under its header', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    document.body.innerHTML = '';
  });

  it('reads how far the list went, how far it can go, and what the fold gives', () => {
    const { onScroll, leave } = openPage(HEADER_WITH_TABS);
    place('a', 8, 44);
    place('[data-page-header-actions]', 52, 44);
    place('[role=tablist]', 114, 45);
    scroll(find('ol'));
    const reading = { scrolledPx: 40, scrollRoomPx: 600, foldGivesPx: 62 };
    expect(onScroll.mock.calls).toEqual([[reading]]);
    scroll(document.documentElement, document);
    expect(onScroll.mock.calls).toEqual([[reading], [reading]]);
    leave?.();
    scroll(find('ol'));
    expect(onScroll).toHaveBeenCalledTimes(2);
  });

  it('reads nothing given by a header with nothing to fold', () => {
    const { onScroll, leave } = openPage('<header data-page-header></header>');
    scroll(find('ol'));
    expect(onScroll.mock.calls[0]?.[0]).toMatchObject({ foldGivesPx: 0 });
    leave?.();
  });

  it('ignores another scroller and a page with no header', () => {
    const other = openPage(HEADER_WITH_TABS);
    scroll(find('p'));
    other.leave?.();
    const headless = openPage('');
    scroll(find('ol'));
    headless.leave?.();
    window.dispatchEvent(new Event('scroll'));
    expect(other.onScroll).not.toHaveBeenCalled();
    expect(headless.onScroll).not.toHaveBeenCalled();
  });

  it('reads a list at its top under a header that leaves with the page', () => {
    const { onScroll, leave } = openPage(HEADER_WITH_TABS);
    find('header').style.position = 'absolute';
    scroll(document.documentElement, document);
    expect(onScroll.mock.calls[0]?.[0]).toMatchObject({ scrolledPx: 0, scrollRoomPx: 600 });
    leave?.();
  });

  it('follows nothing once the page is gone', () => {
    expect(followListUnderHeader('[data-list]', vi.fn())(null)).toBeUndefined();
  });
});
