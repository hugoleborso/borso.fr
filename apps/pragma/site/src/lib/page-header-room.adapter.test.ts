// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  HEADER_HEIGHT_PROPERTY,
  NOTICE_HEIGHT_PROPERTY,
  reserveRoomForFailureNotice,
  reserveRoomForPageHeader,
  reserveRoomForSceneNotice,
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

  it('follows the header when it grows, and frees the room once it leaves', () => {
    const resizeCallbacks: (() => void)[] = [];
    const disconnect = vi.fn();
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(callback: () => void) {
          resizeCallbacks.push(callback);
        }
        observe = vi.fn();
        disconnect = disconnect;
      },
    );
    const header = headerOfHeight(HEADER_HEIGHT);
    const release = reserveRoomForPageHeader(header);

    header.getBoundingClientRect = () => DOMRect.fromRect({ height: HEADER_HEIGHT + 40 });
    for (const callback of resizeCallbacks) callback();
    expect(readRoom()).toBe(`${HEADER_HEIGHT + 40}px`);

    release?.();
    expect(disconnect).toHaveBeenCalledOnce();
    expect(readRoom()).toBe('');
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

  it('keeps no room for a header that is on no page', () => {
    expect(reserveRoomForPageHeader(document.createElement('header'))).toBeUndefined();
  });

  it('does nothing when React detaches the header', () => {
    expect(reserveRoomForPageHeader(null)).toBeUndefined();
  });
});
