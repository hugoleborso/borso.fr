// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BREAKPOINT_BELOW_LG } from '../../components/molecules/media-query-matching.hook';
import { scrollPageToTop } from '../../lib/page-scroll.adapter';
import type { StageFullScreen } from './stage-full-screen.hook';
import { useStageSelection } from './stage-selection.hook';

vi.mock('../../lib/page-scroll.adapter', () => ({ scrollPageToTop: vi.fn() }));

const PAGE: StageFullScreen = {
  isFullScreen: false,
  isPickVisit: false,
  enter: vi.fn(),
  enterByPicking: vi.fn(),
  leave: vi.fn(),
};
const VISIT: StageFullScreen = { ...PAGE, isFullScreen: true, isPickVisit: true };

function stubWidth(isPhone: boolean): void {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: isPhone && query === BREAKPOINT_BELOW_LG,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
}

function renderSelection() {
  return renderHook((fullScreen: StageFullScreen) => useStageSelection(fullScreen), {
    initialProps: PAGE,
  });
}

// @FollowsBlueprint test-component-render
describe('useStageSelection', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    stubWidth(true);
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('opens one full screen for a pick on a phone, and leaves the page where it was', () => {
    const { result, rerender } = renderSelection();
    expect(result.current.isCardOnlyFullScreen).toBe(true);
    act(() => result.current.pick('mic'));
    expect(PAGE.enterByPicking).toHaveBeenCalledOnce();
    rerender(VISIT);
    expect(result.current.selectedKey).toBe('mic');
    act(() => result.current.pick('cable'));
    expect(result.current.selectedKey).toBe('cable');
    expect(PAGE.enterByPicking).toHaveBeenCalledOnce();
    act(() => result.current.closeCard());
    expect(PAGE.leave).toHaveBeenCalledOnce();
    rerender(PAGE);
    expect(result.current.selectedKey).toBeNull();
    expect(scrollPageToTop).not.toHaveBeenCalled();
  });

  it('chooses on a wide page, back at its top, until the card closes', () => {
    stubWidth(false);
    const { result } = renderSelection();
    expect(result.current.isCardOnlyFullScreen).toBe(false);
    act(() => result.current.pick('mic'));
    expect(result.current.selectedKey).toBe('mic');
    expect(scrollPageToTop).toHaveBeenCalledOnce();
    act(() => result.current.closeCard());
    expect(result.current.selectedKey).toBeNull();
    expect(PAGE.enterByPicking).not.toHaveBeenCalled();
    expect(PAGE.leave).not.toHaveBeenCalled();
  });

  it('keeps on the page the object chosen in a full screen its icon opened, until forgotten', () => {
    const { result, rerender } = renderSelection();
    rerender({ ...PAGE, isFullScreen: true });
    act(() => result.current.pick('mic'));
    expect(PAGE.enterByPicking).not.toHaveBeenCalled();
    rerender(PAGE);
    expect(result.current.selectedKey).toBe('mic');
    act(() => result.current.forget());
    expect(result.current.selectedKey).toBeNull();
  });
});
