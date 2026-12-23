import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SegmentedChoice } from './SegmentedChoice';

const VIEWS = [
  { value: 'to-do', label: 'À faire' },
  { value: 'voting', label: 'Au vote' },
];

afterEach(cleanup);

// @FollowsBlueprint test-component-render
describe('SegmentedChoice', () => {
  it('names the group, checks the current option and hands over the one tapped', async () => {
    const onChange = vi.fn();
    render(<SegmentedChoice legend="Tâches" options={VIEWS} value="to-do" onChange={onChange} />);
    expect(screen.getByRole('group', { name: 'Tâches' })).toBeTruthy();
    expect(screen.getByRole<HTMLInputElement>('radio', { name: 'À faire' }).checked).toBe(true);
    await userEvent.click(screen.getByText('Au vote'));
    expect(onChange).toHaveBeenCalledExactlyOnceWith('voting');
  });
});
