// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { PageTitle } from './PageTitle';

// @FollowsBlueprint test-component-render
describe('PageTitle', () => {
  afterEach(() => {
    cleanup();
  });

  it('centres its trailing button on the title, without adding to the height of the header', () => {
    render(<PageTitle trailing={<button type="button">13</button>}>Talos propose</PageTitle>);
    const slot = screen.getByRole('button').parentElement;
    expect(slot?.className).toContain('-my-1.5');
    expect(slot?.parentElement?.className).toContain('items-center');
    expect(slot?.parentElement?.contains(screen.getByRole('heading'))).toBe(true);
  });

  it('draws no slot without a trailing button', () => {
    const { container } = render(<PageTitle>Todo</PageTitle>);
    expect(container.querySelector('[data-title-trailing]')).toBeNull();
  });
});
