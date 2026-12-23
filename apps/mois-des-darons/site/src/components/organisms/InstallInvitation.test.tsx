import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import '../../i18n/i18n.setup';
import { InstallInvitation } from './InstallInvitation';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

// @FollowsBlueprint test-component-render
describe('InstallInvitation', () => {
  it('stays out of the way of any other browser', () => {
    render(<InstallInvitation />);
    expect(screen.queryByRole('complementary')).toBeNull();
  });

  it('invites an iPhone until it is dismissed, and remembers it', async () => {
    vi.stubGlobal('navigator', { userAgent: 'iPhone', maxTouchPoints: 5 });
    render(<InstallInvitation />);
    expect(screen.getByText("Sur l'écran d'accueil")).toBeTruthy();
    screen.getByRole('button', { name: 'Fermer' }).click();
    await vi.waitFor(() => {
      expect(screen.queryByRole('complementary')).toBeNull();
    });
    expect(window.localStorage.getItem('mois-des-darons.install-dismissal')).toBe(
      '{"isDismissed":true}',
    );
  });
});
