// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { Button } from './Button';

// @FollowsBlueprint test-component-render
describe('Button', () => {
  afterEach(cleanup);

  it('fades while it is held', () => {
    render(<Button disabled>Paid</Button>);

    expect(screen.getByRole('button').className).toContain('disabled:opacity-');
  });
});
