// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '../../i18n/i18n.setup';
import { SceneTransitionStrip } from './SceneTransitionStrip';

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean;
}
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

// @FollowsBlueprint test-jsdom-gap-stub
function stubDialogModalMissingFromJsdom(): void {
  function stubShowModal(this: HTMLDialogElement): void {
    this.setAttribute('open', '');
  }
  Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
    configurable: true,
    value: stubShowModal,
  });
}

describe('SceneTransitionStrip', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    stubDialogModalMissingFromJsdom();
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
    act(() => {
      root.render(
        <SceneTransitionStrip
          nextTitle="Midnight Drive"
          nextTonality={null}
          transition={{ isRisky: false, members: [] }}
          note=""
        />,
      );
    });
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  it('closes the popup natively from its close button, so the browser hands focus back to the strip', () => {
    act(() => {
      container.querySelector('button')?.click();
    });
    const closeButton = container.querySelector<HTMLButtonElement>('dialog [data-sheet-close]');
    expect(closeButton?.type).toBe('submit');
    expect(closeButton?.form?.method).toBe('dialog');
  });

  it('shows the first lines of a long note, and the whole of it alone once asked', () => {
    const heights = vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(500);
    act(() => {
      root.render(
        <SceneTransitionStrip
          nextTitle="Midnight Drive"
          nextTonality={null}
          transition={{ isRisky: false, members: [] }}
          note="Léa announces the next song."
        />,
      );
    });
    act(() => container.querySelector('button')?.click());
    expect(container.querySelector('dialog [data-text-viewer]')).toBeNull();
    act(() => container.querySelector<HTMLButtonElement>('dialog [data-opens-text]')?.click());
    const viewer = container.querySelector('dialog [data-text-viewer]');
    expect(viewer?.textContent).toBe('Léa announces the next song.');
    expect(container.querySelector('dialog section')).toBeNull();
    heights.mockRestore();
  });

  it('removes the popup once the dialog has closed', () => {
    act(() => {
      container.querySelector('button')?.click();
    });
    act(() => {
      container.querySelector('dialog')?.dispatchEvent(new Event('close'));
    });
    expect(container.querySelector('dialog')).toBeNull();
  });

  it('reads focus, backdrop and warning from fixed stage tokens, since lowered tokens resolve on the root scheme', () => {
    act(() => {
      root.render(
        <SceneTransitionStrip
          nextTitle="Midnight Drive"
          nextTonality={null}
          transition={{ isRisky: true, members: [] }}
          note=""
        />,
      );
    });
    act(() => {
      container.querySelector('button')?.click();
    });
    const dialog = container.querySelector('dialog');
    const closeButton = container.querySelector('dialog [data-sheet-close]');
    const warnings = [...container.querySelectorAll('[data-transition-risky]')];

    expect(container.querySelector('button')?.classList).toContain(
      'focus-visible:outline-stage-focus',
    );
    expect(closeButton?.classList).toContain('focus-visible:outline-stage-focus');
    expect(closeButton?.classList).not.toContain('focus-visible:outline-focus');
    expect(dialog?.classList).toContain('backdrop:bg-stage-scrim');
    expect(warnings.length).toBeGreaterThan(0);
    for (const warning of warnings) expect(warning.classList).toContain('text-stage-warn');
  });
});
