// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AutoGrowTextarea } from './AutoGrowTextarea';

const BORDER_HEIGHT_PX = 2;
const FALLBACK_FONT_TEXT_HEIGHT_PX = 168;
const WEB_FONT_TEXT_HEIGHT_PX = 120;
const TYPED_TEXT_HEIGHT_PX = 216;
const ANY_CLIENT_HEIGHT_PX = 70;
const TWO_ROWS_HEIGHT_PX = 64;
const ONE_LINE_HEIGHT_PX = 42;
const NOTE = 'Couper la batterie net avant le pont.\nHugo reprend seul.';

const layout = { textHeightPx: FALLBACK_FONT_TEXT_HEIGHT_PX };
const DO_NOTHING = (): void => undefined;

function defineGetter(name: 'scrollHeight' | 'clientHeight' | 'offsetHeight', read: () => number) {
  Object.defineProperty(HTMLTextAreaElement.prototype, name, { configurable: true, get: read });
}

function holdFontsLoading(): () => Promise<void> {
  const loading = { finish: DO_NOTHING };
  const ready = new Promise<void>((resolve) => {
    loading.finish = resolve;
  });
  Object.defineProperty(document, 'fonts', { configurable: true, value: { ready } });
  return async () => {
    loading.finish();
    await act(async () => {
      await ready;
    });
  };
}

// @FollowsBlueprint test-component-render
describe('a textarea that grows to fit its text', () => {
  beforeEach(() => {
    layout.textHeightPx = FALLBACK_FONT_TEXT_HEIGHT_PX;
    defineGetter('scrollHeight', () => layout.textHeightPx);
    defineGetter('clientHeight', () => ANY_CLIENT_HEIGHT_PX);
    defineGetter('offsetHeight', () => ANY_CLIENT_HEIGHT_PX + BORDER_HEIGHT_PX);
  });

  afterEach(() => {
    cleanup();
    Reflect.deleteProperty(HTMLTextAreaElement.prototype, 'scrollHeight');
    Reflect.deleteProperty(HTMLTextAreaElement.prototype, 'clientHeight');
    Reflect.deleteProperty(HTMLTextAreaElement.prototype, 'offsetHeight');
    Reflect.deleteProperty(document, 'fonts');
  });

  it('fits a saved note again once the web font that wraps it finishes loading', async () => {
    const finishLoadingFonts = holdFontsLoading();
    render(<AutoGrowTextarea aria-label="Notes" defaultValue={NOTE} />);
    const notes = screen.getByRole('textbox', { name: 'Notes' });
    expect(notes.style.height).toBe(`${String(FALLBACK_FONT_TEXT_HEIGHT_PX + BORDER_HEIGHT_PX)}px`);

    layout.textHeightPx = WEB_FONT_TEXT_HEIGHT_PX;
    await finishLoadingFonts();

    expect(notes.style.height).toBe(`${String(WEB_FONT_TEXT_HEIGHT_PX + BORDER_HEIGHT_PX)}px`);
  });

  it('fits its text once the tab that hid it is shown', () => {
    const observed: { notify: () => void } = { notify: DO_NOTHING };
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(notify: () => void) {
          observed.notify = notify;
        }
        observe = DO_NOTHING;
        disconnect = DO_NOTHING;
      },
    );
    layout.textHeightPx = 0;
    render(<AutoGrowTextarea aria-label="Notes" defaultValue={NOTE} />);
    const notes = screen.getByRole('textbox', { name: 'Notes' });

    layout.textHeightPx = TYPED_TEXT_HEIGHT_PX;
    Object.defineProperty(notes, 'clientWidth', { value: 300 });
    observed.notify();

    expect(notes.style.height).toBe(`${String(TYPED_TEXT_HEIGHT_PX + BORDER_HEIGHT_PX)}px`);
    vi.unstubAllGlobals();
  });

  it('fits a note that arrives after the sheet is open, and goes back to its rows once emptied', () => {
    layout.textHeightPx = WEB_FONT_TEXT_HEIGHT_PX;
    const view = render(<AutoGrowTextarea aria-label="Notes" value="" onChange={DO_NOTHING} />);
    const notes = screen.getByRole('textbox', { name: 'Notes' });
    expect(notes.style.height).toBe('');
    layout.textHeightPx = TYPED_TEXT_HEIGHT_PX;
    view.rerender(<AutoGrowTextarea aria-label="Notes" value={NOTE} onChange={DO_NOTHING} />);
    expect(notes.style.height).toBe(`${String(TYPED_TEXT_HEIGHT_PX + BORDER_HEIGHT_PX)}px`);
    view.rerender(<AutoGrowTextarea aria-label="Notes" value="" onChange={DO_NOTHING} />);
    expect(notes.style.height).toBe('');
  });

  it('grows with what the member types', () => {
    render(<AutoGrowTextarea aria-label="Notes" defaultValue={NOTE} />);
    const notes = screen.getByRole('textbox', { name: 'Notes' });

    layout.textHeightPx = TYPED_TEXT_HEIGHT_PX;
    fireEvent.change(notes, { target: { value: `${NOTE}\nTempo 92.` } });

    expect(notes.style.height).toBe(`${String(TYPED_TEXT_HEIGHT_PX + BORDER_HEIGHT_PX)}px`);
  });

  it('stays on one line for a text of one line, when it starts there', () => {
    Object.defineProperty(HTMLTextAreaElement.prototype, 'scrollHeight', {
      configurable: true,
      get(this: HTMLTextAreaElement) {
        return this.style.height === 'auto' ? TWO_ROWS_HEIGHT_PX : ONE_LINE_HEIGHT_PX;
      },
    });
    render(
      <AutoGrowTextarea isOneLineAtFirst aria-label="Notes" value="a" onChange={DO_NOTHING} />,
    );
    const notes = screen.getByRole('textbox', { name: 'Notes' });
    expect(notes.style.height).toBe(`${String(ONE_LINE_HEIGHT_PX + BORDER_HEIGHT_PX)}px`);
  });
});
