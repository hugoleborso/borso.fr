import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import '../../i18n/i18n.setup';
import { LongText } from './LongText';

// @FollowsBlueprint test-jsdom-gap-stub
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.open = false;
  };
});

function renderText(contentHeight: number): HTMLElement {
  vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(contentHeight);
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(200);
  render(
    <LongText title="Le contexte">
      <p>Un texte</p>
      <a href="#ailleurs">un lien</a>
    </LongText>,
  );
  return screen.getByText('Un texte');
}

// @FollowsBlueprint test-component-render
describe('LongText', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('opens a text longer than its frame in the viewer on a tap, and closes it', () => {
    fireEvent.click(renderText(500));
    const viewer = screen.getByRole('dialog', { name: 'Le contexte' });
    expect(viewer.querySelector('[data-text-viewer]')?.textContent).toBe('Un texteun lien');
    expect(viewer.querySelectorAll('button')).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Fermer' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('fades the text itself, so that no band of another colour lies on its frame', () => {
    const text = renderText(500).closest('[data-clipped]');
    expect(text?.className).toContain('data-clipped:mask-b-from-');
    expect(screen.getByRole('button', { name: 'Lire tout le texte' }).className).toContain(
      'bg-transparent',
    );
    expect(document.querySelector('[class*="bg-linear"], [class*="from-surface"]')).toBeNull();
  });

  it('opens the viewer from its button, for a keyboard', () => {
    renderText(500);
    fireEvent.click(screen.getByRole('button', { name: 'Lire tout le texte' }));
    expect(screen.getByRole('dialog')).not.toBeNull();
  });

  it('closes the viewer on Escape', () => {
    fireEvent.click(renderText(500));
    fireEvent(screen.getByRole('dialog'), new Event('cancel', { cancelable: true }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('opens nothing when the text fits, or when the tap is on a link of a long text', () => {
    fireEvent.click(renderText(200));
    expect(screen.queryByRole('dialog')).toBeNull();
    cleanup();
    renderText(500);
    fireEvent.click(screen.getByRole('link'));
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
