import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import i18next from 'i18next';
import { afterEach, describe, expect, it, vi } from 'vitest';
import '@site/i18n/i18n.setup';
import { SheetPanel } from './SheetPanel';

const LANGUAGES = ['fr', 'en'] as const;

// @FollowsBlueprint test-component-render
describe('SheetPanel', () => {
  afterEach(async () => {
    cleanup();
    await i18next.changeLanguage('fr');
  });

  it.each(LANGUAGES)(
    'names the dimmed layer once, as closing the sheet, the same for every sheet, in %s',
    async (language) => {
      await i18next.changeLanguage(language);
      const closeName = i18next.getFixedT(language, 'common')('sheet.close');
      render(
        <>
          <SheetPanel label="Robots" onDismiss={vi.fn()}>
            robots
          </SheetPanel>
          <SheetPanel label="Rejoindre" onDismiss={vi.fn()}>
            join
          </SheetPanel>
        </>,
      );
      expect(closeName).not.toBe('sheet.close');
      expect(screen.getAllByRole('button', { name: closeName })).toHaveLength(2);
      expect(screen.queryByRole('button', { name: 'Robots' })).toBeNull();
      expect(screen.queryByRole('button', { name: 'Rejoindre' })).toBeNull();
      expect(screen.getByRole('dialog', { name: 'Robots' })).toBeTruthy();
    },
  );

  it('closes on a press of the dimmed layer', () => {
    const onDismiss = vi.fn();
    render(
      <SheetPanel label="Robots" onDismiss={onDismiss}>
        robots
      </SheetPanel>,
    );
    fireEvent.click(screen.getByRole('button', { name: i18next.t('common:sheet.close') }));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('closes on Escape, wherever the focus is', () => {
    const onDismiss = vi.fn();
    render(
      <SheetPanel label="Rejoindre" onDismiss={onDismiss}>
        <input aria-label="code" />
      </SheetPanel>,
    );
    fireEvent.keyDown(screen.getByRole('textbox', { name: 'code' }), { key: 'Escape' });
    fireEvent.keyDown(document.body, { key: 'Escape' });
    fireEvent.keyDown(document.body, { key: 'Enter' });
    expect(onDismiss).toHaveBeenCalledTimes(2);
  });

  it('stops listening for Escape once the sheet is gone', () => {
    const onDismiss = vi.fn();
    const { unmount } = render(
      <SheetPanel label="Rejoindre" onDismiss={onDismiss}>
        join
      </SheetPanel>,
    );
    unmount();
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it('offers no closing layer on a sheet that must be answered', () => {
    render(<SheetPanel label="Défausse">discard</SheetPanel>);
    expect(screen.queryByRole('button')).toBeNull();
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(screen.getByRole('dialog', { name: 'Défausse' })).toBeTruthy();
  });
});
