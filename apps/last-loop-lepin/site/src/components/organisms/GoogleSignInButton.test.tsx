// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { i18next } from '../../i18n/i18n';
import type { GoogleIdentityConfiguration } from '@borso/shared/account-handling/google-identity';
import { GoogleSignInButton } from './GoogleSignInButton';

function installGoogleIdentity() {
  const googleIdentity = {
    initialize: vi.fn<(configuration: GoogleIdentityConfiguration) => void>(),
    renderButton: vi.fn((parent: HTMLElement) => {
      parent.replaceChildren('Google iframe');
    }),
  };
  window.google = { accounts: { id: googleIdentity } };
  return googleIdentity;
}

// @FollowsBlueprint test-component-render
describe('GoogleSignInButton', () => {
  afterEach(() => {
    cleanup();
    delete window.google;
  });

  it('shows its own label, initialises Google once and shows no error once the button renders, even mounted twice by StrictMode', async () => {
    const googleIdentity = installGoogleIdentity();
    render(
      <StrictMode>
        <GoogleSignInButton clientId="strict-mode-client" onCredential={vi.fn()} />
      </StrictMode>,
    );
    await waitFor(() => {
      expect(screen.getByText('Google iframe')).toBeDefined();
    });
    await Promise.resolve();
    expect(googleIdentity.initialize).toHaveBeenCalledTimes(1);
    expect(screen.getByText(i18next.t('account.continue-with-google'))).toBeDefined();
    expect(screen.queryByText(i18next.t('account.google-unavailable'))).toBeNull();
  });
});
