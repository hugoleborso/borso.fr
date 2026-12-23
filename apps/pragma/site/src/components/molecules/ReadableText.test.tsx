import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import '../../i18n/i18n.setup';
import { stubLayout } from './layout.test-utils';
import { ReadableText } from './ReadableText';

const NOTE = 'The keyboard travels in the car, its case is fragile.';

// @FollowsBlueprint test-component-render
describe('ReadableText', () => {
  let restoreLayout: (() => void) | null = null;

  afterEach(() => {
    cleanup();
    restoreLayout?.();
  });

  it('offers nothing to open when the text reads whole on two lines', () => {
    restoreLayout = stubLayout({ clientHeight: 40, scrollHeight: 40 });
    render(<ReadableText name="Note" text={NOTE} />);
    expect(screen.getByText(NOTE)).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('opens a cut text whole in the text viewer, and closes it', () => {
    restoreLayout = stubLayout({ clientHeight: 40, scrollHeight: 80 });
    render(<ReadableText name="Note" text={NOTE} />);
    fireEvent.click(screen.getByRole('button', { name: 'Read it all: Note' }));
    const viewer = screen.getByRole('dialog', { name: 'Note' });
    expect(within(viewer).getByText(NOTE).closest('[data-text-viewer]')).not.toBeNull();
    fireEvent.click(within(viewer).getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
