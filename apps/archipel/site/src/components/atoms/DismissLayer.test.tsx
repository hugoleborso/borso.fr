import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import i18next from 'i18next';
import { afterEach, describe, expect, it, vi } from 'vitest';
import '@site/i18n/i18n.setup';
import { DismissLayer } from './DismissLayer';

const LANGUAGES = ['fr', 'en'] as const;

// @FollowsBlueprint test-component-render
describe('DismissLayer', () => {
  afterEach(async () => {
    cleanup();
    await i18next.changeLanguage('fr');
  });

  it.each(LANGUAGES)('is one button named as closing the sheet, in %s', async (language) => {
    await i18next.changeLanguage(language);
    render(<DismissLayer tone="scrim" onDismiss={vi.fn()} />);
    const name = i18next.getFixedT(language, 'common')('sheet.close');
    expect(name).not.toBe('sheet.close');
    const layer = screen.getByRole('button', { name });
    expect(layer.tabIndex).toBe(-1);
  });

  it('closes on a press of the layer', () => {
    const onDismiss = vi.fn();
    render(<DismissLayer tone="sheet" onDismiss={onDismiss} />);
    fireEvent.click(screen.getByRole('button'));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('closes on Escape wherever the focus is, and on no other key', () => {
    const onDismiss = vi.fn();
    render(
      <>
        <input aria-label="code" />
        <DismissLayer tone="clear" onDismiss={onDismiss} />
      </>,
    );
    fireEvent.keyDown(screen.getByRole('textbox', { name: 'code' }), { key: 'Escape' });
    fireEvent.keyDown(document.body, { key: 'Escape' });
    fireEvent.keyDown(document.body, { key: 'Enter' });
    expect(onDismiss).toHaveBeenCalledTimes(2);
  });

  it('takes the Escape it closes on, so the offer tray under the layer keeps its draft', () => {
    render(<DismissLayer tone="sheet" onDismiss={vi.fn()} />);
    const wasEscapeTaken = !fireEvent.keyDown(document.body, { key: 'Escape' });
    const wasEnterTaken = !fireEvent.keyDown(document.body, { key: 'Enter' });
    expect([wasEscapeTaken, wasEnterTaken]).toStrictEqual([true, false]);
  });

  it('stops listening for Escape once the layer is gone', () => {
    const onDismiss = vi.fn();
    const { unmount } = render(<DismissLayer tone="sheet" onDismiss={onDismiss} />);
    unmount();
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it('dims the sheet layer and the scrim, and leaves the clear layer see-through', () => {
    render(
      <>
        <DismissLayer tone="sheet" onDismiss={vi.fn()} />
        <DismissLayer tone="scrim" onDismiss={vi.fn()} />
        <DismissLayer tone="clear" onDismiss={vi.fn()} />
      </>,
    );
    const [sheet, scrim, clear] = screen.getAllByRole('button');
    expect(sheet?.className).toContain('bg-black/25');
    expect(scrim?.className).toContain('bg-scrim');
    expect(clear?.className).toContain('bg-transparent');
  });
});
