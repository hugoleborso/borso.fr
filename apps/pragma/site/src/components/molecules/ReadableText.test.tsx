// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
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

  it('gives the text its lines back when it fits once its font is there', () => {
    let isFontThere = false;
    const fonts = new EventTarget();
    Object.defineProperty(document, 'fonts', { configurable: true, value: fonts });
    Object.defineProperties(HTMLElement.prototype, {
      clientHeight: { configurable: true, get: () => 40 },
      scrollHeight: {
        configurable: true,
        get(this: HTMLElement) {
          const isNarrowed = this.classList.contains('pr-6') && this.style.paddingRight === '';
          return isFontThere && !isNarrowed ? 40 : 60;
        },
      },
    });
    restoreLayout = () => {
      Reflect.deleteProperty(HTMLElement.prototype, 'clientHeight');
      Reflect.deleteProperty(HTMLElement.prototype, 'scrollHeight');
      Reflect.deleteProperty(document, 'fonts');
    };
    render(<ReadableText name="Note" text={NOTE} />);
    expect(screen.getByRole('button', { name: 'Read it all: Note' })).toBeTruthy();
    isFontThere = true;
    act(() => void fonts.dispatchEvent(new Event('loadingdone')));
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('keeps the line breaks the member typed, and offers the viewer once their lines pass two', () => {
    restoreLayout = stubLayout({ clientHeight: 40, scrollHeight: 60 });
    const steps = '1. Open\n2. Tap\n3. Close';
    render(<ReadableText name="Details" text={steps} />);
    const shown = screen.getByText(/1\. Open/);
    expect(shown.textContent).toBe(steps);
    expect(shown.classList.contains('whitespace-pre-line')).toBe(true);
    expect(shown.classList.contains('line-clamp-2')).toBe(true);
    expect(screen.getByRole('button', { name: 'Read it all: Details' })).toBeTruthy();
  });

  it('gives a line up before anything around it when the screen is short, if asked to', () => {
    restoreLayout = stubLayout({ clientHeight: 40, scrollHeight: 80 });
    render(<ReadableText name="Note" text={NOTE} fit="one-line-when-short" />);
    const { classList } = screen.getByText(NOTE);
    expect(classList.contains('line-clamp-2')).toBe(true);
    expect(classList.contains('compact-screen:line-clamp-1')).toBe(true);
  });

  it('shows the lines that fit in the room left, with no fixed count, if asked to', () => {
    restoreLayout = stubLayout({ clientHeight: 138, scrollHeight: 672 });
    render(<ReadableText name="Note" text={NOTE} fit="room-left" />);
    const { classList } = screen.getByText(NOTE);
    expect(classList.contains('overflow-hidden')).toBe(true);
    expect(classList.contains('min-h-0')).toBe(true);
    expect(classList.contains('line-clamp-2')).toBe(false);
    const opener = screen.getByRole('button', { name: 'Read it all: Note' });
    expect(opener.classList.contains('bg-linear-to-t')).toBe(true);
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
