// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { SeatFace } from './SeatFace';

afterEach(cleanup);

// @FollowsBlueprint test-component-render
describe('SeatFace', () => {
  it('shows a robot by its face, in the colour and at the size of its seat', () => {
    const { container } = render(<SeatFace colour="blue" isBot size={34} />);
    const face = container.querySelector<SVGElement>('[data-robot-face]');
    expect(face?.dataset.robotFace).toBe('blue');
    expect(face?.getAttribute('width')).toBe('34');
    expect(face?.getAttribute('class')).toBe('shrink-0');
  });

  it('shows a player by a disc', () => {
    const { container } = render(<SeatFace colour="blue" isBot={false} size={34} />);
    expect(container.querySelector('[data-robot-face]')).toBeNull();
    expect(container.querySelector<HTMLElement>('span')?.style.width).toBe('34px');
  });
});
