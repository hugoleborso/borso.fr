// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Menu, type MenuItem } from './Menu';

function renderMenu(onSelect: () => void = vi.fn()): ReturnType<typeof userEvent.setup> {
  const renameAndDelete: readonly MenuItem[] = [
    { label: 'Rename', icon: 'edit', tone: 'default', onSelect },
    { label: 'Delete', icon: 'trash', tone: 'danger', onSelect: vi.fn() },
  ];
  render(<Menu label="Actions" items={renameAndDelete} />);
  return userEvent.setup();
}

function getShadow(): HTMLElement {
  const underlay = document.querySelector<HTMLElement>('[data-testid="underlay"]');
  if (underlay === null) throw new Error('The open menu covers no page');
  return underlay;
}

// @FollowsBlueprint test-component-render
describe('Menu', () => {
  afterEach(cleanup);

  it('names its button for a screen reader and for a hover tooltip', () => {
    renderMenu();
    const button = screen.getByRole('button', { name: 'Actions' });
    expect(button.getAttribute('title')).toBe('Actions');
    expect(button.getAttribute('aria-haspopup')).toBe('true');
  });

  it('opens its items over a shadow that dims the page', async () => {
    const user = renderMenu();
    await user.click(screen.getByRole('button', { name: 'Actions' }));
    expect(screen.getAllByRole('menuitem').map((item) => item.textContent)).toEqual([
      'Rename',
      'Delete',
    ]);
    expect(screen.getByRole('dialog', { name: 'Actions' }).className).toContain('before:bg-scrim');
  });

  it('scrolls its items inside the height the screen leaves it', async () => {
    const user = renderMenu();
    await user.click(screen.getByRole('button', { name: 'Actions' }));
    const list = screen.getByRole('menu');
    expect(list.classList.contains('max-h-[inherit]')).toBe(true);
    expect(list.classList.contains('overflow-y-auto')).toBe(true);
  });

  it('closes when the shadow around it is tapped, and runs no item', async () => {
    const onSelect = vi.fn();
    const user = renderMenu(onSelect);
    await user.click(screen.getByRole('button', { name: 'Actions' }));
    await user.click(getShadow());
    expect(screen.queryByRole('menu')).toBe(null);
    expect(onSelect).not.toHaveBeenCalled();
  });

  it('closes on Escape and gives focus back to its button', async () => {
    const user = renderMenu();
    await user.click(screen.getByRole('button', { name: 'Actions' }));
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('menu')).toBe(null);
    await waitFor(() => {
      expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Actions' }));
    });
  });

  it('closes when an item is chosen, then runs it', async () => {
    const onSelect = vi.fn();
    const user = renderMenu(onSelect);
    await user.click(screen.getByRole('button', { name: 'Actions' }));
    await user.click(screen.getByRole('menuitem', { name: 'Rename' }));
    expect(screen.queryByRole('menu')).toBe(null);
    expect(onSelect).toHaveBeenCalledOnce();
  });

  it('colours a destructive item as a danger', async () => {
    const user = renderMenu();
    await user.click(screen.getByRole('button', { name: 'Actions' }));
    expect(screen.getByRole('menuitem', { name: 'Delete' }).className).toContain('text-danger');
    expect(screen.getByRole('menuitem', { name: 'Rename' }).className).toContain('text-ink');
  });

  it('dims an item that cannot be chosen, and says under it where to go', async () => {
    const user = userEvent.setup();
    render(
      <Menu
        label="Actions"
        items={[
          { label: 'Playlist', icon: 'music', tone: 'default', hint: 'Band › Spotify' },
          { label: 'Update', icon: 'music', tone: 'default', hint: null },
        ]}
      />,
    );
    await user.click(screen.getByRole('button', { name: 'Actions' }));
    const hinted = screen.getByRole('menuitem', { name: 'Playlist' });
    expect(hinted.textContent).toBe('PlaylistBand › Spotify');
    expect(hinted.getAttribute('aria-disabled')).toBe('true');
    expect(hinted.className).toContain('text-ink-faint');
    expect(screen.getByRole('menuitem', { name: 'Update' }).textContent).toBe('Update');
    await user.click(hinted);
    expect(screen.queryByRole('menu')).not.toBe(null);
  });

  it('shows the logo of a brand in place of the icon when an item names one', async () => {
    const user = userEvent.setup();
    render(
      <Menu
        label="Actions"
        items={[
          {
            label: 'Playlist',
            icon: 'music',
            brand: 'spotify',
            tone: 'default',
            onSelect: vi.fn(),
          },
          { label: 'Rename', icon: 'edit', tone: 'default', onSelect: vi.fn() },
        ]}
      />,
    );
    await user.click(screen.getByRole('button', { name: 'Actions' }));
    const branded = screen.getByRole('menuitem', { name: 'Playlist' }).querySelector('svg');
    const plain = screen.getByRole('menuitem', { name: 'Rename' }).querySelector('svg');
    expect(branded?.getAttribute('fill')).toBe('#1ed760');
    expect(plain?.getAttribute('fill')).not.toBe('#1ed760');
  });
});
