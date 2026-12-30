// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { JSX } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useSheetSwipe } from './sheet-swipe.hook';
import { SWIPE_CLOSE_DISTANCE_PX } from './sheet-swipe.utils';

const START_Y = 100;

interface SwipeProbeProps {
  readonly isClosable: boolean;
  readonly onClose: () => void;
}

function SwipeProbe({ isClosable, onClose }: SwipeProbeProps): JSX.Element {
  return <div data-testid="grabber" {...useSheetSwipe(isClosable, onClose)} />;
}

function touchAt(clientY: number) {
  return { touches: [{ clientY }] };
}

// @FollowsBlueprint test-hook-probe
describe('useSheetSwipe', () => {
  const onClose = vi.fn();
  const onError = vi.fn((event: ErrorEvent) => event.preventDefault());

  beforeEach(() => window.addEventListener('error', onError));

  afterEach(() => {
    window.removeEventListener('error', onError);
    const hasThrown = onError.mock.calls.length > 0;
    cleanup();
    vi.clearAllMocks();
    if (hasThrown) throw new Error('a touch handler threw');
  });

  function openSheet(isClosable = true) {
    render(
      <div data-sheet data-testid="sheet">
        <SwipeProbe isClosable={isClosable} onClose={onClose} />
      </div>,
    );
    return { sheet: screen.getByTestId('sheet'), grabber: screen.getByTestId('grabber') };
  }

  it('moves the sheet with the finger, then closes it past the threshold', () => {
    const { sheet, grabber } = openSheet();
    fireEvent.touchStart(grabber, touchAt(START_Y));
    expect(sheet.style.transition).toBe('none');
    fireEvent.touchMove(grabber, touchAt(START_Y + SWIPE_CLOSE_DISTANCE_PX));
    expect(sheet.style.transform).toBe(`translateY(${SWIPE_CLOSE_DISTANCE_PX}px)`);
    fireEvent.touchEnd(grabber);
    expect(onClose).toHaveBeenCalledOnce();
    expect(sheet.style.transition).toBe('');
    expect(sheet.style.transform).toBe('');
  });

  it('puts the sheet back after a short swipe, and closes nothing on the next touch', () => {
    const { sheet, grabber } = openSheet();
    fireEvent.touchStart(grabber, touchAt(START_Y));
    fireEvent.touchMove(grabber, touchAt(START_Y + SWIPE_CLOSE_DISTANCE_PX - 1));
    fireEvent.touchEnd(grabber);
    fireEvent.touchEnd(grabber);
    expect(onClose).not.toHaveBeenCalled();
    expect(sheet.style.transform).toBe('');
  });

  it('puts the sheet back when the phone takes the touch away, however far it went', () => {
    const { sheet, grabber } = openSheet();
    fireEvent.touchStart(grabber, touchAt(START_Y));
    fireEvent.touchMove(grabber, touchAt(START_Y + SWIPE_CLOSE_DISTANCE_PX));
    fireEvent.touchCancel(grabber);
    fireEvent.touchEnd(grabber);
    expect(onClose).not.toHaveBeenCalled();
    expect(sheet.style.transform).toBe('');
  });

  it('leaves a sheet that cannot be closed where it is', () => {
    const { sheet, grabber } = openSheet(false);
    fireEvent.touchStart(grabber, touchAt(START_Y));
    fireEvent.touchMove(grabber, touchAt(START_Y + SWIPE_CLOSE_DISTANCE_PX));
    fireEvent.touchEnd(grabber);
    expect(onClose).not.toHaveBeenCalled();
    expect(sheet.style.transition).toBe('');
    expect(sheet.style.transform).toBe('');
  });

  it('ignores an event that carries no finger', () => {
    const { sheet, grabber } = openSheet();
    fireEvent.touchStart(grabber, { touches: [] });
    expect(sheet.style.transition).toBe('');
    fireEvent.touchStart(grabber, touchAt(START_Y));
    fireEvent.touchMove(grabber, { touches: [] });
    expect(sheet.style.transform).toBe('');
  });

  it('does nothing outside a sheet', () => {
    render(<SwipeProbe isClosable onClose={onClose} />);
    const grabber = screen.getByTestId('grabber');
    fireEvent.touchStart(grabber, touchAt(START_Y));
    fireEvent.touchMove(grabber, touchAt(START_Y + SWIPE_CLOSE_DISTANCE_PX));
    fireEvent.touchEnd(grabber);
    expect(onClose).not.toHaveBeenCalled();
  });
});
