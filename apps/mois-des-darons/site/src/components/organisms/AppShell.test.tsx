import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '../../i18n/i18n.setup';
import { usePlace } from '../../lib/navigation.store';
import { AppShell } from './AppShell';

function ShellProbe({ phase }: { readonly phase: 'running' | 'over' }) {
  return (
    <AppShell screen={usePlace().screen} phase={phase}>
      <p>Contenu</p>
    </AppShell>
  );
}

beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn());
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

// @FollowsBlueprint test-component-render
describe('AppShell', () => {
  it('opens a place from the bar and lights its button', async () => {
    render(<ShellProbe phase="running" />);
    expect(screen.getByRole('button', { name: 'Classement' }).getAttribute('aria-current')).toBe(
      'page',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Tâches' }));
    expect(screen.getByRole('button', { name: 'Tâches' }).getAttribute('aria-current')).toBe(
      'page',
    );
    expect(window.location.search).toBe('?ecran=taches');
  });

  it('offers the declaration during the month, and no more once it is over', () => {
    const { rerender } = render(<ShellProbe phase="running" />);
    expect(screen.getByRole('button', { name: "C'est fait" })).toBeTruthy();
    rerender(<ShellProbe phase="over" />);
    expect(screen.queryByRole('button', { name: "C'est fait" })).toBeNull();
    expect(screen.getByRole('button', { name: 'Palmarès' })).toBeTruthy();
  });
});
