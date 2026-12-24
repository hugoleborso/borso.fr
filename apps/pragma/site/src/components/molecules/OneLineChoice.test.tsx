// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { stubLayout } from './layout.test-utils';
import { OneLineChoice } from './OneLineChoice';

const OPTIONS = [
  { value: 'chords', label: 'Chords' },
  { value: 'bass', label: 'Bass' },
];

function renderChoice(onChange = vi.fn()): typeof onChange {
  render(
    <OneLineChoice label="Charts" options={OPTIONS} value="bass" onChange={onChange}>
      <button type="button">Pills</button>
    </OneLineChoice>,
  );
  return onChange;
}

// @FollowsBlueprint test-component-render
describe('OneLineChoice', () => {
  let restoreLayout: (() => void) | null = null;

  afterEach(() => {
    cleanup();
    restoreLayout?.();
  });

  it('shows the choices themselves when they fit on one line', () => {
    restoreLayout = stubLayout({ clientWidth: 343, scrollWidth: 343 });
    renderChoice();
    expect(screen.queryByRole('combobox')).toBeNull();
    expect(screen.getByText('Pills').closest('[inert]')).toBeNull();
  });

  it('becomes a select, never a sideways scroll, when they do not', () => {
    restoreLayout = stubLayout({ clientWidth: 343, scrollWidth: 653 });
    const onChange = renderChoice();
    const select = screen.getByRole('combobox', { name: 'Charts' });
    expect(select instanceof HTMLSelectElement ? select.value : null).toBe('bass');
    expect(screen.getByText('Pills').closest('[inert]')).not.toBeNull();
    fireEvent.change(select, { target: { value: 'chords' } });
    expect(onChange).toHaveBeenCalledExactlyOnceWith('chords');
  });
});
