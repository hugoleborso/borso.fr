// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useOutsidePress } from './outside-press.hook';

function Probe({ onOutside }: { readonly onOutside: () => void }) {
  useOutsidePress('[data-surface]', onOutside);
  return (
    <div data-surface>
      <i data-inside />
    </div>
  );
}

function pressOn(target: EventTarget | null | undefined): void {
  target?.dispatchEvent(new Event('pointerdown', { bubbles: true }));
}

// @FollowsBlueprint test-hook-probe
describe('useOutsidePress', () => {
  afterEach(cleanup);

  it('tells a press outside the surface, and none inside it or after it is gone', () => {
    const onOutside = vi.fn();
    const { container, unmount } = render(<Probe onOutside={onOutside} />);
    pressOn(container.querySelector('[data-inside]'));
    expect(onOutside).not.toHaveBeenCalled();
    pressOn(document.body);
    expect(onOutside).toHaveBeenCalledTimes(1);
    pressOn(document);
    expect(onOutside).toHaveBeenCalledTimes(2);
    unmount();
    pressOn(document.body);
    expect(onOutside).toHaveBeenCalledTimes(2);
  });

  it('tells the reader of the last render only', () => {
    const [first, last] = [vi.fn(), vi.fn()];
    const { rerender } = render(<Probe onOutside={first} />);
    rerender(<Probe onOutside={last} />);
    pressOn(document.body);
    expect(first).not.toHaveBeenCalled();
    expect(last).toHaveBeenCalledOnce();
  });
});
