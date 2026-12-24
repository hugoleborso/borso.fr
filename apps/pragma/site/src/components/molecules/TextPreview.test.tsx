// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import '../../i18n/i18n.setup';
import { TextPreview } from './TextPreview';

// @FollowsBlueprint test-component-render
describe('TextPreview', () => {
  afterEach(() => {
    cleanup();
  });

  it('opens the whole text in a viewer that is the only thing that scrolls, and closes it', async () => {
    const user = userEvent.setup();
    render(<TextPreview name="Notes" firstLines={<p>First</p>} wholeText={<p>Whole text</p>} />);
    expect(screen.queryByRole('dialog')).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Read it all: Notes' }));

    const viewer = screen.getByRole('dialog', { name: 'Notes' });
    const text = within(viewer).getByText('Whole text');
    expect(text.closest('[data-text-viewer]')).not.toBeNull();
    expect(within(viewer).getAllByRole('button')).toHaveLength(1);

    await user.click(within(viewer).getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
