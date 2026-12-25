// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { EnergyMeter } from './EnergyMeter';

const PRESS = { pointerId: 1, clientX: 100, clientY: 400 };

function pressTheBars() {
  const onChange = vi.fn();
  render(
    <EnergyMeter
      value={5}
      minimum={1}
      maximum={10}
      label="Energy"
      filledClassName=""
      emptyClassName=""
      onChange={onChange}
    />,
  );
  const bars = screen.getByRole('slider');
  bars.setPointerCapture = () => undefined;
  fireEvent.pointerDown(bars, PRESS);
  return { bars, onChange };
}

// @FollowsBlueprint test-component-render
describe('a finger on the energy bars', () => {
  afterEach(cleanup);

  it('changes nothing when it scrolls the page, even drifting sideways', () => {
    const { bars, onChange } = pressTheBars();
    fireEvent.pointerMove(bars, { pointerId: 1, clientX: 118, clientY: 350 });
    fireEvent.pointerCancel(bars, { pointerId: 1 });
    expect(onChange).not.toHaveBeenCalled();
  });

  it('changes the level when it slides along them', () => {
    const { bars, onChange } = pressTheBars();
    fireEvent.pointerMove(bars, { pointerId: 1, clientX: 132, clientY: 395 });
    expect(onChange).toHaveBeenCalledExactlyOnceWith(6);
  });

  it('keeps sliding once it has started, wherever the finger goes', () => {
    const { bars, onChange } = pressTheBars();
    fireEvent.pointerMove(bars, { pointerId: 1, clientX: 132, clientY: 400 });
    fireEvent.pointerMove(bars, { pointerId: 1, clientX: 164, clientY: 300 });
    expect(onChange).toHaveBeenLastCalledWith(7);
  });
});
