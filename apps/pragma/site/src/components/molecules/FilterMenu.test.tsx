// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import '../../i18n/i18n.setup';
import { FilterMenu } from './FilterMenu';

const OPTIONS = [
  { value: 'all', label: 'All (7)' },
  { value: 'open', label: 'Open (5)' },
] as const;

// @FollowsBlueprint test-component-render
describe('FilterMenu', () => {
  afterEach(() => {
    cleanup();
  });

  it('names the current filter on one button, and lists every filter behind it', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<FilterMenu options={OPTIONS} value="open" onChange={onChange} />);
    const button = screen.getByRole('button', { name: 'Filter: Open (5)' });
    expect(button.textContent).toBe('Open (5)');

    await user.click(button);
    expect(screen.getAllByRole('menuitem').map((item) => item.textContent)).toEqual([
      'All (7)',
      'Open (5)',
    ]);
    await user.click(screen.getByRole('menuitem', { name: 'All (7)' }));
    expect(onChange).toHaveBeenCalledExactlyOnceWith('all');
  });
});
