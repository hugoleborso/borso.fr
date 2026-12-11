import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  type GoogleIdentityConfiguration,
  loadGoogleIdentity,
  mountGoogleSignInButton,
  selectButtonWidth,
} from './google-identity.adapter';

const GOOGLE_IDENTITY_SCRIPT_URL = 'https://accounts.google.com/gsi/client';

function listGoogleScripts(): HTMLScriptElement[] {
  return [...document.head.querySelectorAll('script')].filter(
    (script) => script.src === GOOGLE_IDENTITY_SCRIPT_URL,
  );
}

function installGoogleIdentity() {
  const googleIdentity = {
    initialize: vi.fn<(configuration: GoogleIdentityConfiguration) => void>(),
    renderButton: vi.fn(),
  };
  window.google = { accounts: { id: googleIdentity } };
  return googleIdentity;
}

function finishLoading(script: HTMLScriptElement | undefined, outcome: 'load' | 'error'): void {
  script?.dispatchEvent(new Event(outcome));
}

describe('google-identity.adapter', () => {
  afterEach(() => {
    delete window.google;
    for (const script of listGoogleScripts()) script.remove();
  });

  it('appends the Google script once and answers google.accounts.id when it loads', async () => {
    const first = loadGoogleIdentity();
    const second = loadGoogleIdentity();
    expect(listGoogleScripts().map((script) => script.async)).toEqual([true]);
    const googleIdentity = installGoogleIdentity();
    finishLoading(listGoogleScripts()[0], 'load');
    expect(await first).toBe(googleIdentity);
    expect(await second).toBe(googleIdentity);
  });

  it('answers the loaded library without a second script', async () => {
    const googleIdentity = installGoogleIdentity();
    expect(await loadGoogleIdentity()).toBe(googleIdentity);
    expect(listGoogleScripts()).toHaveLength(0);
  });

  it('rejects when the script fails, then tries again on the next call', async () => {
    const failing = loadGoogleIdentity();
    finishLoading(listGoogleScripts()[0], 'error');
    await expect(failing).rejects.toThrow(/failed to load/);
    for (const script of listGoogleScripts()) script.remove();
    const retry = loadGoogleIdentity();
    expect(listGoogleScripts()).toHaveLength(1);
    installGoogleIdentity();
    finishLoading(listGoogleScripts()[0], 'load');
    await expect(retry).resolves.toBeDefined();
  });

  it('rejects when the script loads without the Google identity API', async () => {
    const loading = loadGoogleIdentity();
    finishLoading(listGoogleScripts()[0], 'load');
    await expect(loading).rejects.toThrow(/without google.accounts.id/);
  });

  it('initialises the client and renders the button, handing each credential on', async () => {
    const googleIdentity = installGoogleIdentity();
    const onCredential = vi.fn();
    const container = document.createElement('div');
    await mountGoogleSignInButton(container, { clientId: 'client-1', locale: 'fr', onCredential });
    expect(googleIdentity.renderButton).toHaveBeenCalledWith(container, {
      type: 'standard',
      theme: 'outline',
      size: 'large',
      text: 'continue_with',
      shape: 'pill',
      logo_alignment: 'left',
      locale: 'fr',
      width: 200,
    });
    expect(googleIdentity.initialize).toHaveBeenCalledWith(
      expect.objectContaining({ client_id: 'client-1', ux_mode: 'popup' }),
    );
    for (const [configuration] of googleIdentity.initialize.mock.calls) {
      configuration.callback({ credential: 'signed-jwt' });
    }
    expect(onCredential).toHaveBeenCalledWith('signed-jwt');
  });

  it('keeps the button between the widths Google accepts', () => {
    expect(selectButtonWidth(0)).toBe(200);
    expect(selectButtonWidth(327)).toBe(327);
    expect(selectButtonWidth(900)).toBe(400);
  });
});
