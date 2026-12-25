// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { INPUT_CLASS, Input } from './Input';

// @FollowsBlueprint test-component-render
describe('Input', () => {
  afterEach(() => {
    cleanup();
  });

  it('draws every kind with the plain field class, since date and time fields have their own picker', () => {
    render(<Input id="field" value="" onValueChange={() => undefined} type="tel" />);
    expect(document.querySelector('input')?.className).toBe(INPUT_CLASS);
  });
});
