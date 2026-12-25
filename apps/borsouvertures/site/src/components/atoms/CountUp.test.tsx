// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CountUp } from './CountUp';

function writePoints(points: number): string {
  return `${String(points)} points`;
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
});
