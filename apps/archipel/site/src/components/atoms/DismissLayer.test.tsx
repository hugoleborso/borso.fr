// @vitest-environment jsdom
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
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
    render(<DismissLayer tone="light" onDismiss={vi.fn()} />);
    const name = i18next.getFixedT(language, 'common')('sheet.close');
    expect(name).not.toBe('sheet.close');
    const layer = screen.getByRole('button', { name });
    expect(layer.tabIndex).toBe(-1);
  });

  it('closes on a press of the layer', () => {
    const onDismiss = vi.fn();
    render(<DismissLayer tone="medium" onDismiss={onDismiss} />);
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
    render(<DismissLayer tone="medium" onDismiss={vi.fn()} />);
    const wasEscapeTaken = !fireEvent.keyDown(document.body, { key: 'Escape' });
    const wasEnterTaken = !fireEvent.keyDown(document.body, { key: 'Enter' });
    expect([wasEscapeTaken, wasEnterTaken]).toStrictEqual([true, false]);
  });

  it('stops listening for Escape once the layer is gone', () => {
    const onDismiss = vi.fn();
    const { unmount } = render(<DismissLayer tone="medium" onDismiss={onDismiss} />);
    unmount();
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it.each([
    ['light', 'bg-scrim'],
    ['medium', 'bg-scrim-medium'],
    ['strong', 'bg-scrim-strong'],
    ['deep', 'bg-scrim-deep'],
    ['clear', 'bg-transparent'],
  ] as const)('draws the %s layer in %s, over its parent', (tone, colour) => {
    render(<DismissLayer tone={tone} onDismiss={vi.fn()} />);
    expect(screen.getByRole('button').className.split(' ')).toStrictEqual([
      'absolute',
      'inset-0',
      colour,
    ]);
  });

  it('covers the whole screen when asked, as the opponent sheet needs from inside its strip', () => {
    render(<DismissLayer tone="light" reach="screen" onDismiss={vi.fn()} />);
    expect(screen.getByRole('button').className.split(' ')).toStrictEqual([
      'fixed',
      'inset-0',
      'bg-scrim',
    ]);
  });

  it('dims without closing under a sheet that must be answered: no button, and Escape passes on', () => {
    const { container } = render(<DismissLayer tone="medium" onDismiss={null} />);
    expect(screen.queryByRole('button')).toBeNull();
    const layer = container.firstElementChild;
    expect(layer?.getAttribute('aria-hidden')).toBe('true');
    expect(layer?.className).toBe('absolute inset-0 bg-scrim-medium');
    expect(fireEvent.keyDown(document.body, { key: 'Escape' })).toBe(true);
  });
});

const COMPONENTS_DIR = join(dirname(fileURLToPath(import.meta.url)), '..');
const BROWN_SCRIM = /^ {2}--color-scrim(-medium|-strong|-deep)?: rgb\(40 20 4 \/ (0\.\d+)\);$/gm;

function listSources(directory = ''): readonly string[] {
  return readdirSync(join(COMPONENTS_DIR, directory), { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return listSources(path);
    return entry.name.endsWith('.tsx') && !entry.name.includes('.test.') ? [path] : [];
  });
}

// @FollowsBlueprint test-source-invariant
describe('the dimming layer of every sheet', () => {
  it('is drawn in the brown of the artboards at their four strengths', () => {
    const tokens = readFileSync(join(COMPONENTS_DIR, '../styles/tokens.css'), 'utf8');
    const strengths = [...tokens.matchAll(BROWN_SCRIM)].map(([, name, alpha]) => [
      name ?? '',
      alpha,
    ]);
    expect(strengths).toStrictEqual([
      ['', '0.38'],
      ['-medium', '0.45'],
      ['-strong', '0.5'],
      ['-deep', '0.55'],
    ]);
  });

  it('is never black, in any component', () => {
    const black = listSources().filter((file) =>
      /\bbg-black\b/.test(readFileSync(join(COMPONENTS_DIR, file), 'utf8')),
    );
    expect(black).toStrictEqual([]);
  });
});
