// @vitest-environment jsdom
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

function mockHeights(contentHeight: number): void {
  vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(contentHeight);
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(200);
}

function renderText(contentHeight: number): HTMLElement {
  mockHeights(contentHeight);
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
    expect(viewer.querySelector('header')?.textContent).toBe('Le contexte');
    expect(viewer.querySelector('[data-text-viewer]')?.textContent).toBe('Un texteun lien');
    expect(viewer.querySelectorAll('button')).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Fermer' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('stacks the viewer in a column, so a failure message takes its own room above the text', () => {
    fireEvent.click(renderText(500));
    expect(screen.getByRole('dialog').className).toMatch(/\bopen:flex flex-col\b/u);
  });

  it('gives the first focus to the text, so the close button opens without a ring', () => {
    fireEvent.click(renderText(500));
    const focused = document.querySelector('dialog [autofocus]');
    expect(focused?.parentElement?.hasAttribute('data-text-viewer')).toBe(true);
  });

  it('draws the title line above the text, and only in the header of the viewer', () => {
    mockHeights(500);
    render(
      <LongText title="Le devis" titleLine={<h2>Le devis</h2>}>
        <p>Un texte</p>
      </LongText>,
    );
    expect(document.querySelector('[data-clipped]')?.textContent).toBe('Le devisUn texte');
    fireEvent.click(screen.getByText('Un texte'));
    expect(document.querySelector('dialog header')?.textContent).toBe('Le devis');
    expect(document.querySelector('[data-text-viewer]')?.textContent).toBe('Un texte');
  });

  it('reads a title without a text whole in the viewer, and not a second time in its header', () => {
    mockHeights(500);
    render(<LongText title="Un long titre" titleLine={<h2>Un long titre</h2>} />);
    fireEvent.click(screen.getByText('Un long titre'));
    expect(document.querySelector('dialog header')?.textContent).toBe('');
    expect(document.querySelector('[data-text-viewer]')?.textContent).toBe('Un long titre');
  });

  it('cannot scroll a cut text, so the focus on a link leaves its first line in place', () => {
    renderText(500);
    for (
      let box = document.querySelector('[data-clipped]');
      box !== null && box !== document.body;
      box = box.parentElement
    ) {
      expect(box.className).not.toMatch(/overflow-(hidden|auto|scroll)/);
    }
    expect(document.querySelector('[data-clipped]')?.className).toContain('overflow-clip');
  });

  it('opens the viewer from its button, for a keyboard', () => {
    renderText(500);
    fireEvent.click(screen.getByRole('button', { name: 'Lire tout le texte' }));
    expect(screen.getByRole('dialog')).not.toBeNull();
  });

  it('keeps a press in the viewer from the row that holds the text', () => {
    mockHeights(500);
    const pressRow = vi.fn();
    render(
      <div onPointerDown={pressRow}>
        <LongText title="Le contexte">
          <p>Un texte</p>
        </LongText>
      </div>,
    );
    fireEvent.click(screen.getByText('Un texte'));
    fireEvent.pointerDown(screen.getByRole('dialog'));
    expect(pressRow).not.toHaveBeenCalled();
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
