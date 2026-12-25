// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  HEADER_HEIGHT_PROPERTY,
  NOTICE_HEIGHT_PROPERTY,
  reserveRoomForFailureNotice,
  reserveRoomForPageHeader,
  reserveRoomForSceneNotice,
  TALL_HEADER_ATTRIBUTE,
} from './page-header-room.adapter';

const HEADER_HEIGHT = 132;

function headerOfHeight(height: number): HTMLElement {
  const header = document.createElement('header');
  header.getBoundingClientRect = () => DOMRect.fromRect({ height });
  document.body.append(header);
  return header;
}

function readRoom(): string {
  return document.documentElement.style.getPropertyValue(HEADER_HEIGHT_PROPERTY);
}

describe('reserveRoomForPageHeader', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    document.body.replaceChildren();
    document.documentElement.style.removeProperty(HEADER_HEIGHT_PROPERTY);
  });

  it('reserves the height of the header for the content under it', () => {
    vi.stubGlobal('ResizeObserver', undefined);
    const release = reserveRoomForPageHeader(headerOfHeight(HEADER_HEIGHT));
    expect(readRoom()).toBe(`${HEADER_HEIGHT}px`);

    release?.();
    expect(readRoom()).toBe('');
  });

  it('follows the header when it grows, by its padding alone too, and frees the room once it leaves', () => {
    const resizeCallbacks: (() => void)[] = [];
    const disconnect = vi.fn();
    const observe = vi.fn();
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(callback: () => void) {
          resizeCallbacks.push(callback);
        }
        observe = observe;
        disconnect = disconnect;
      },
    );
    const header = headerOfHeight(HEADER_HEIGHT);
    const release = reserveRoomForPageHeader(header);
    expect(observe).toHaveBeenCalledWith(header, { box: 'border-box' });

    header.getBoundingClientRect = () => DOMRect.fromRect({ height: HEADER_HEIGHT + 40 });
    for (const callback of resizeCallbacks) callback();
    expect(readRoom()).toBe(`${HEADER_HEIGHT + 40}px`);

    release?.();
    expect(disconnect).toHaveBeenCalledOnce();
    expect(readRoom()).toBe('');
  });

  it('writes the heights where the stylesheet reads them', () => {
    vi.stubGlobal('ResizeObserver', undefined);
    const releaseHeader = reserveRoomForPageHeader(headerOfHeight(HEADER_HEIGHT));
    const releaseNotice = reserveRoomForFailureNotice(headerOfHeight(57));
    const { style } = document.documentElement;
    expect(style.getPropertyValue('--page-header-height')).toBe(`${HEADER_HEIGHT}px`);
    expect(style.getPropertyValue('--failure-notice-height')).toBe('57px');
    releaseNotice?.();
    releaseHeader?.();
  });

  it('keeps the room of the failure notice apart from the room of the header', () => {
    vi.stubGlobal('ResizeObserver', undefined);
    const release = reserveRoomForFailureNotice(headerOfHeight(HEADER_HEIGHT));
    const rootStyle = document.documentElement.style;
    expect(rootStyle.getPropertyValue(NOTICE_HEIGHT_PROPERTY)).toBe(`${HEADER_HEIGHT}px`);
    expect(readRoom()).toBe('');
    release?.();
    expect(rootStyle.getPropertyValue(NOTICE_HEIGHT_PROPERTY)).toBe('');
  });

  it('keeps the room of a notice told in a scene inside that scene, so its sheets open under it', () => {
    vi.stubGlobal('ResizeObserver', undefined);
    const scene = document.createElement('dialog');
    document.body.append(scene);
    const notice = headerOfHeight(HEADER_HEIGHT);
    scene.append(notice);
    const release = reserveRoomForSceneNotice(notice);
    expect(scene.style.getPropertyValue(NOTICE_HEIGHT_PROPERTY)).toBe(`${HEADER_HEIGHT}px`);
    expect(document.documentElement.style.getPropertyValue(NOTICE_HEIGHT_PROPERTY)).toBe('');
    release?.();
    expect(scene.style.getPropertyValue(NOTICE_HEIGHT_PROPERTY)).toBe('');
  });

  describe('on a header that leaves the list no room', () => {
    const page = document.documentElement;
    const isScrolledAway = (): boolean => page.hasAttribute(TALL_HEADER_ATTRIBUTE);
    const resizeTo = (height: number): void => {
      vi.spyOn(page, 'clientHeight', 'get').mockReturnValue(height);
      window.dispatchEvent(new Event('resize'));
    };

    it('lets it scroll away, as soon as a notice or the screen takes the room', () => {
      vi.stubGlobal('ResizeObserver', undefined);
      resizeTo(568);
      const release = reserveRoomForPageHeader(headerOfHeight(300));
      expect(isScrolledAway()).toBe(false);
      const releaseNotice = reserveRoomForFailureNotice(headerOfHeight(57));
      expect(isScrolledAway()).toBe(true);
      releaseNotice?.();
      expect(isScrolledAway()).toBe(false);

      resizeTo(500);
      expect(isScrolledAway()).toBe(true);
      release?.();
      expect(isScrolledAway()).toBe(false);
      resizeTo(200);
      expect(readRoom()).toBe('');
    });

    it('holds it in place while a keyboard is open, until the keyboard has left', () => {
      vi.stubGlobal('ResizeObserver', undefined);
      resizeTo(664);
      const header = headerOfHeight(161);
      const [first, second] = [document.createElement('input'), document.createElement('textarea')];
      header.append(first, second);
      const release = reserveRoomForPageHeader(header);

      first.focus();
      resizeTo(374);
      expect(isScrolledAway()).toBe(false);
      second.focus();
      expect(isScrolledAway()).toBe(false);
      second.blur();
      expect(isScrolledAway()).toBe(false);
      const releaseNotice = reserveRoomForFailureNotice(headerOfHeight(57));
      expect(isScrolledAway()).toBe(false);
      releaseNotice?.();
      resizeTo(664);
      expect(isScrolledAway()).toBe(false);
      release?.();
    });
  });

  it('keeps no room for a header that is on no page', () => {
    expect(reserveRoomForPageHeader(document.createElement('header'))).toBeUndefined();
  });

  it('does nothing when React detaches the header', () => {
    expect(reserveRoomForPageHeader(null)).toBeUndefined();
  });
});
