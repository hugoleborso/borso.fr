// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import '../../i18n/i18n.setup';
import { InspirationPickerSheet } from './InspirationPickerSheet';

// @FollowsBlueprint test-component-render
describe('InspirationPickerSheet', () => {
  afterEach(cleanup);

  it('keeps the new inspiration button out of the part of the sheet that scrolls', () => {
    render(
      <InspirationPickerSheet
        inspirations={[]}
        outcome="read"
        onPick={() => undefined}
        onCreate={() => undefined}
        onClose={() => undefined}
      />,
    );
    const button = screen.getByRole('button', { name: 'New inspiration' });
    expect(button.closest('[data-sheet-body]')).toBeNull();
    expect(screen.getByRole('list').closest('[data-sheet-body]')).not.toBeNull();
  });
});
