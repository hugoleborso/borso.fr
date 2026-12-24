// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import '../../i18n/i18n.setup';
import { TodoRow } from './TodoRow';

const LONG_PRESS_MS = 450;

function renderRow(overrides: Partial<Parameters<typeof TodoRow>[0]> = {}) {
  const props = {
    text: 'Envoyer le CV',
    isDone: false,
    dueLabel: "Aujourd'hui",
    dueTone: 'warning' as const,
    dueIcon: 'clock' as const,
    onToggle: vi.fn(),
    ...overrides,
  };
  render(
    <ul>
      <TodoRow {...props} />
    </ul>,
  );
  return props;
}

function pressSurface(): HTMLElement {
  const surface = screen.getByText('Envoyer le CV').closest<HTMLElement>('[style]');
  if (surface === null) throw new Error('no press surface');
  return surface;
}

// @FollowsBlueprint test-component-render
describe('TodoRow', () => {
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('shows the text and the due date, and reports a check', async () => {
    const { onToggle } = renderRow();
    expect(screen.getByText("Aujourd'hui")).toBeTruthy();
    await userEvent.click(screen.getByRole('checkbox', { name: 'Cocher « Envoyer le CV »' }));
    expect(onToggle).toHaveBeenCalledOnce();
  });

  it('opens the detail on a tap of the text, and shows a done todo checked', async () => {
    const onOpen = vi.fn();
    renderRow({ isDone: true, dueLabel: null, onOpen });
    await userEvent.click(screen.getByText('Envoyer le CV'));
    expect(onOpen).toHaveBeenCalledOnce();
    expect(screen.getByRole<HTMLInputElement>('checkbox').checked).toBe(true);
  });

  it('reports a long press and swallows the tap that ends it', () => {
    vi.useFakeTimers();
    const onLongPress = vi.fn();
    const onOpen = vi.fn();
    renderRow({ onLongPress, onOpen });
    const surface = pressSurface();
    fireEvent.pointerDown(surface, { button: 0, clientX: 10, clientY: 10 });
    act(() => {
      vi.advanceTimersByTime(LONG_PRESS_MS);
    });
    fireEvent.pointerUp(surface);
    fireEvent.click(screen.getByText('Envoyer le CV'));
    expect(onLongPress).toHaveBeenCalledOnce();
    expect(onOpen).not.toHaveBeenCalled();
  });

  it('gives up the long press when the finger moves, as when scrolling', () => {
    vi.useFakeTimers();
    const onLongPress = vi.fn();
    renderRow({ onLongPress });
    const surface = pressSurface();
    fireEvent.pointerDown(surface, { button: 0, clientX: 10, clientY: 10 });
    fireEvent.pointerMove(surface, { clientX: 10, clientY: 40 });
    act(() => {
      vi.advanceTimersByTime(LONG_PRESS_MS);
    });
    fireEvent.pointerCancel(surface);
    expect(onLongPress).not.toHaveBeenCalled();
  });

  it('checks the todo on a swipe to the right, and not on a short one', () => {
    const { onToggle } = renderRow();
    const surface = pressSurface();
    fireEvent.pointerDown(surface, { button: 0, clientX: 10, clientY: 10 });
    fireEvent.pointerMove(surface, { clientX: 50, clientY: 12 });
    fireEvent.pointerUp(surface);
    expect(onToggle).not.toHaveBeenCalled();
    fireEvent.pointerDown(surface, { button: 0, clientX: 10, clientY: 10 });
    fireEvent.pointerMove(surface, { clientX: 110, clientY: 14 });
    expect(surface.style.transform).toBe('translateX(100px)');
    fireEvent.pointerUp(surface);
    expect(onToggle).toHaveBeenCalledOnce();
    expect(surface.style.transform).toBe('translateX(0px)');
  });

  it('deletes the todo on a swipe to the left, and only when deletion is offered', () => {
    const onDelete = vi.fn();
    const { onToggle } = renderRow({ onDelete });
    const surface = pressSurface();
    fireEvent.pointerDown(surface, { button: 0, clientX: 200, clientY: 10 });
    fireEvent.pointerMove(surface, { clientX: 100, clientY: 14 });
    expect(surface.style.transform).toBe('translateX(-100px)');
    fireEvent.pointerUp(surface);
    expect(onDelete).toHaveBeenCalledOnce();
    expect(onToggle).not.toHaveBeenCalled();
    cleanup();
    renderRow();
    const withoutDeletion = pressSurface();
    fireEvent.pointerDown(withoutDeletion, { button: 0, clientX: 200, clientY: 10 });
    fireEvent.pointerMove(withoutDeletion, { clientX: 100, clientY: 14 });
    expect(withoutDeletion.style.transform).toBe('translateX(0px)');
  });

  it('ignores a secondary button and keeps the native menu only where nothing is bound', () => {
    vi.useFakeTimers();
    const onLongPress = vi.fn();
    renderRow({ onLongPress });
    const surface = pressSurface();
    fireEvent.pointerDown(surface, { button: 2, clientX: 10, clientY: 10 });
    act(() => {
      vi.advanceTimersByTime(LONG_PRESS_MS);
    });
    expect(onLongPress).not.toHaveBeenCalled();
    expect(fireEvent.contextMenu(surface)).toBe(false);
  });

  it('writes the tags after the text, outside its strike, and the notes under it', () => {
    renderRow({
      isDone: true,
      tags: [
        { label: 'taff', tone: 'outline' },
        { label: 'prêt', tone: 'patina' },
      ],
      notes: [
        { text: 'en retard · mer. 2 déc.', tone: 'danger' },
        { text: 'Revue Atlas', tone: 'muted' },
      ],
    });
    const text = screen.getByText('Envoyer le CV');
    expect(text.className).toContain('line-through');
    expect(screen.getByText('taff').closest('.line-through')).toBeNull();
    expect(text.parentElement?.textContent).toBe('Envoyer le CV taff prêt');
    expect(screen.getByText('taff').className).not.toMatch(/\bml-/);
    expect(screen.getByText('prêt').closest('button')).not.toBeNull();
    expect(screen.getByText('en retard · mer. 2 déc.').className).toContain('text-danger');
    expect(screen.getByText('Revue Atlas').className).toContain('text-ink-muted');
  });

  it('opens the prepared step in a new tab from a link outside the text button, without checking or opening the todo', async () => {
    const onOpen = vi.fn();
    const onLongPress = vi.fn();
    const { onToggle } = renderRow({
      onOpen,
      onLongPress,
      readyRecap: 'Formulaire pré-rempli',
      readyLink: { href: 'https://example.com/formulaire', label: 'Ouvrir la démarche' },
    });
    const link = screen.getByRole('link', { name: 'Ouvrir la démarche' });
    expect(link.getAttribute('href')).toBe('https://example.com/formulaire');
    expect(link.getAttribute('target')).toBe('_blank');
    expect(link.getAttribute('rel')).toBe('noopener noreferrer');
    expect(link.closest('button')).toBeNull();
    expect(link.className).not.toContain('-ml-2.5');
    expect(screen.getByText('Formulaire pré-rempli').closest('button')).toBeNull();
    link.addEventListener('click', (event) => event.preventDefault());
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    fireEvent.pointerDown(link, { button: 0, clientX: 10, clientY: 10 });
    act(() => {
      vi.advanceTimersByTime(LONG_PRESS_MS);
    });
    vi.useRealTimers();
    await userEvent.click(link);
    expect(onToggle).not.toHaveBeenCalled();
    expect(onOpen).not.toHaveBeenCalled();
    expect(onLongPress).not.toHaveBeenCalled();
  });

  it('shows the link alone when the step has no recap', () => {
    renderRow({ readyLink: { href: 'https://example.com/salle', label: 'Ouvrir la démarche' } });
    const link = screen.getByRole('link', { name: 'Ouvrir la démarche' });
    expect(link.parentElement?.textContent).toBe('');
    expect(link.className).toContain('-ml-2.5');
  });

  it('keeps the colour of its row in the circle, which hides the line behind it, and in the gap of its ring', () => {
    renderRow({ emphasis: 'overdue' });
    const { className } = screen.getByRole('checkbox');
    expect(className).toContain('bg-surface in-[dialog]:not-checked:bg-surface-raised');
    expect(className).toContain('ring-offset-surface in-[dialog]:ring-offset-surface-raised');
  });

  it('takes the colour of the sheet that holds it, since it covers its swipe layers', () => {
    renderRow({});
    const surface = screen.getByText('Envoyer le CV').closest('[style]');
    expect(surface?.className).toContain('bg-surface in-[dialog]:bg-surface-raised');
  });
});
