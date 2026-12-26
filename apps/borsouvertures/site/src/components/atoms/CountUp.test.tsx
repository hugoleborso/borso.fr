// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { CountUp } from './CountUp';

function writePoints(points: number): string {
  return `${String(points)} points`;
}

function writeGoal(points: number): string {
  return `${String(points)}/300`;
}

// @FollowsBlueprint test-component-render
describe('CountUp', () => {
  it('shows the last value at once where the browser has no animation', () => {
    const { rerender } = render(<CountUp value={10} startFrom={0} format={writePoints} />);
    expect(screen.getByText('10 points')).toBeTruthy();
    rerender(<CountUp value={30} startFrom={0} format={writePoints} />);
    expect(screen.getByText('30 points')).toBeTruthy();
    expect(screen.queryByText('10 points')).toBeNull();
  });

  it('ends in the last words asked for, when they change during the count', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'] });
    Element.prototype.animate = vi.fn();
    document.documentElement.style.setProperty('--motion-count', '60ms');
    document.documentElement.style.setProperty('--motion-count-delay', '0ms');
    const { container, rerender } = render(
      <CountUp value={10} startFrom={0} format={writePoints} />,
    );
    rerender(<CountUp value={10} startFrom={0} format={writeGoal} />);
    vi.advanceTimersByTime(200);
    expect(container.textContent).toBe('10/300');
  });
});
