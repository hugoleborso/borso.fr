// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ColourChoice } from './ColourChoice';

// @FollowsBlueprint test-component-render
describe('ColourChoice', () => {
  afterEach(cleanup);

  it('crosses out a taken colour in its own colour, and lets no one choose it', () => {
    render(
      <ColourChoice
        chosen="orange"
        taken={['red', 'orange']}
        label="colour"
        colourLabel={(colour) => colour}
        onChoose={vi.fn()}
      />,
    );
    const taken = screen.getByRole('radio', { name: 'red' });
    expect(taken).toHaveProperty('disabled', true);
    expect(taken.className).not.toContain('opacity');
    expect(taken.querySelector('[data-taken] .lucide-x')).not.toBeNull();
    expect(document.querySelectorAll('[data-taken]')).toHaveLength(1);
    const chosen = screen.getByRole('radio', { name: 'orange' });
    expect(chosen.querySelector('.lucide-check')).not.toBeNull();
  });
});
