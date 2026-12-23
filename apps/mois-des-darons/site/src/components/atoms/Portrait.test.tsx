import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { Portrait } from './Portrait';

afterEach(cleanup);

// @FollowsBlueprint test-component-render
describe('Portrait', () => {
  it('shows the photo, or the first letter of the pseudo when there is none', () => {
    const { container, rerender } = render(<Portrait pseudo="Papa Perceuse" photoAddress={null} />);
    expect(container.textContent).toBe('P');
    rerender(<Portrait pseudo="Papa Perceuse" photoAddress="https://photos.example.com/m1.jpg" />);
    expect(container.textContent).toBe('');
    expect(container.querySelector('img')?.getAttribute('src')).toBe(
      'https://photos.example.com/m1.jpg',
    );
  });
});
