import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { DATE_TIME_INPUT_CLASS, INPUT_CLASS, Input, type InputKind } from './Input';

const DATE_TIME_KINDS: readonly InputKind[] = ['date', 'datetime-local'];

function renderInput(type: InputKind): HTMLInputElement {
  render(<Input id="field" value="" onValueChange={() => undefined} type={type} />);
  const input = document.querySelector('input');
  if (input === null) throw new Error('no input rendered');
  return input;
}

// @FollowsBlueprint test-component-render
describe('Input', () => {
  afterEach(() => {
    cleanup();
  });

  it.each(DATE_TIME_KINDS)(
    'styles a %s field with the shared date and time class, which follows the theme and rings on focus',
    (type) => {
      const input = renderInput(type);
      expect(input.className).toBe(DATE_TIME_INPUT_CLASS);
      expect(input.className).toContain('scheme-light-dark');
      expect(input.className).toContain('focus:outline-accent');
      expect(input.className).toContain('appearance-none');
    },
  );

  it('keeps the plain field class on a text field', () => {
    expect(renderInput('text').className).toBe(INPUT_CLASS);
  });
});
