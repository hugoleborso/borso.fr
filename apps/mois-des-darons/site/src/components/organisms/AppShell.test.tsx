import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '../../i18n/i18n.setup';
import { usePlace } from '../../lib/navigation.store';
import { measureClassLength } from '../../styles/css-length.test-utils';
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

  it('writes each name of the bar inside its button on the smallest phone', () => {
    const phone = { width: 320, height: 568 };
    const widestNameInEms = 5.6;
    render(<ShellProbe phase="running" />);
    const names = screen.getAllByRole('button');
    const text = measureClassLength(
      screen.getByRole('button', { name: 'Classement' }),
      'max-[22.5rem]:text',
      phone,
    );
    expect(text).toBeGreaterThanOrEqual(11);
    expect(widestNameInEms * text).toBeLessThanOrEqual(phone.width / names.length);
  });
});
