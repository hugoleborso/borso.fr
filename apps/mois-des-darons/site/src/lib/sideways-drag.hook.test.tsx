import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { useSidewaysDrag } from './sideways-drag.hook';

interface ProbeProps {
  readonly onDrag: (movedBy: number) => void;
  readonly onTap: () => void;
}

function DragProbe({ onDrag, onTap }: ProbeProps) {
  const drag = useSidewaysDrag(onDrag);
  return (
    <div {...drag}>
      <button type="button" onClick={onTap}>
        chart
      </button>
    </div>
  );
}

function renderProbe() {
  const onDrag = vi.fn<ProbeProps['onDrag']>();
  const onTap = vi.fn<ProbeProps['onTap']>();
  render(<DragProbe onDrag={onDrag} onTap={onTap} />);
  return { onDrag, onTap, chart: screen.getByRole('button') };
}

// @FollowsBlueprint test-jsdom-gap-stub
beforeAll(() => {
  HTMLElement.prototype.setPointerCapture = () => undefined;
});

afterEach(cleanup);

// @FollowsBlueprint test-hook-probe
describe('useSidewaysDrag', () => {
  it('reports a sideways drag, and cancels the tap it ends with', () => {
    const { onDrag, onTap, chart } = renderProbe();
    fireEvent.pointerDown(chart, { clientX: 100, clientY: 100 });
    fireEvent.pointerMove(chart, { clientX: 120, clientY: 100 });
    fireEvent.pointerMove(chart, { clientX: 125, clientY: 100 });
    fireEvent.pointerUp(chart);
    fireEvent.click(chart);
    expect(onDrag.mock.calls).toEqual([[20], [5]]);
    expect(onTap).not.toHaveBeenCalled();

    fireEvent.click(chart);
    expect(onTap).toHaveBeenCalledOnce();
  });

  it('stops at the finger that lifts, whatever passes over next', () => {
    const { onDrag, chart } = renderProbe();
    fireEvent.pointerDown(chart, { clientX: 100, clientY: 100 });
    fireEvent.pointerMove(chart, { clientX: 120, clientY: 100 });
    fireEvent.pointerUp(chart);
    fireEvent.pointerMove(chart, { clientX: 160, clientY: 100 });
    expect(onDrag.mock.calls).toEqual([[20]]);
  });

  it('leaves alone a click that no pointer started, as a keyboard sends', () => {
    const { onTap, chart } = renderProbe();
    fireEvent.click(chart);
    expect(onTap).toHaveBeenCalledOnce();
  });

  it('leaves a tap alone, and ignores a pointer that only passes over', () => {
    const { onDrag, onTap, chart } = renderProbe();
    fireEvent.pointerMove(chart, { clientX: 300, clientY: 100 });
    fireEvent.pointerDown(chart, { clientX: 100, clientY: 100 });
    fireEvent.pointerMove(chart, { clientX: 102, clientY: 100 });
    fireEvent.pointerUp(chart);
    fireEvent.click(chart);
    expect(onDrag).not.toHaveBeenCalled();
    expect(onTap).toHaveBeenCalledOnce();
  });
});
