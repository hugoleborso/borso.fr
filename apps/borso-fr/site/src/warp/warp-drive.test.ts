// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { installWarpDrive } from './warp-drive';
import { isJumping } from './warp-jump.store';

const HOLD_MILLISECONDS = 420;
const JUMPING_BODY_CLASS = 'jumping';

// @FollowsBlueprint test-jsdom-gap-stub
function installMatchMediaPreferringMotion(): void {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: (query: string) => ({ media: query, matches: false }),
  });
}

function clickLinkToAnotherPage(): void {
  const link = document.createElement('a');
  link.href = '/art/mondrian/';
  document.body.append(link);
  link.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 }));
  link.remove();
}

function restorePageFromBackForwardCache(): void {
  window.dispatchEvent(new Event('pageshow'));
}

describe('the departure of a page', () => {
  beforeAll(() => {
    installMatchMediaPreferringMotion();
    installWarpDrive(HOLD_MILLISECONDS);
  });

  afterEach(() => {
    restorePageFromBackForwardCache();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('fades for exactly as long as it holds the click before the browser leaves', () => {
    vi.useFakeTimers();
    const holdTimer = vi.spyOn(window, 'setTimeout');

    clickLinkToAnotherPage();

    expect(document.body.classList.contains(JUMPING_BODY_CLASS)).toBe(true);
    expect(document.documentElement.style.getPropertyValue('--transition-hold')).toBe(
      `${HOLD_MILLISECONDS}ms`,
    );
    expect(holdTimer).toHaveBeenCalledWith(expect.any(Function), HOLD_MILLISECONDS);
  });

  it('comes back from the back-forward cache with no jump under way', () => {
    vi.useFakeTimers();
    clickLinkToAnotherPage();

    restorePageFromBackForwardCache();

    expect(document.body.classList.contains(JUMPING_BODY_CLASS)).toBe(false);
    expect(isJumping()).toBe(false);
  });
});
