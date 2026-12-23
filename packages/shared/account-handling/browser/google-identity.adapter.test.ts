import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  type GoogleIdentityConfiguration,
  loadGoogleIdentity,
  mountGoogleSignInButton,
} from './google-identity.adapter';

const GOOGLE_IDENTITY_SCRIPT_URL = 'https://accounts.google.com/gsi/client';

function listGoogleScripts(): HTMLScriptElement[] {
  return [...document.head.querySelectorAll('script')].filter((script) =>
    script.src.startsWith(GOOGLE_IDENTITY_SCRIPT_URL),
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

function liveSignal(): AbortSignal {
  return new AbortController().signal;
}

function mountInLanguage(
  clientId: string,
  language: string,
  onCredential: (credential: string) => void,
): Promise<void> {
  return mountGoogleSignInButton(
    document.createElement('div'),
    { clientId, locale: language, onCredential, scriptLanguage: language },
    liveSignal(),
  );
}

// @FollowsBlueprint test-node-adapter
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
    await mountGoogleSignInButton(
      container,
      { clientId: 'client-1', locale: 'fr', onCredential },
      liveSignal(),
    );
    expect(googleIdentity.renderButton).toHaveBeenCalledWith(container, {
      type: 'standard',
      theme: 'outline',
      size: 'large',
      text: 'continue_with',
      shape: 'rectangular',
      logo_alignment: 'left',
      locale: 'fr',
      width: 400,
    });
    expect(googleIdentity.initialize).toHaveBeenCalledWith(
      expect.objectContaining({ client_id: 'client-1', ux_mode: 'popup' }),
    );
    for (const [configuration] of googleIdentity.initialize.mock.calls) {
      configuration.callback({ credential: 'signed-jwt' });
    }
    expect(onCredential).toHaveBeenCalledWith('signed-jwt');
  });

  it('initialises a client once per page, and hands a credential to the latest button', async () => {
    const googleIdentity = installGoogleIdentity();
    const first = vi.fn();
    const latest = vi.fn();
    const container = document.createElement('div');
    await Promise.all([
      mountGoogleSignInButton(
        container,
        { clientId: 'client-2', locale: 'fr', onCredential: first },
        liveSignal(),
      ),
      mountGoogleSignInButton(
        container,
        { clientId: 'client-2', locale: 'fr', onCredential: first },
        liveSignal(),
      ),
    ]);
    await mountGoogleSignInButton(
      container,
      { clientId: 'client-2', locale: 'en', onCredential: latest },
      liveSignal(),
    );
    expect(googleIdentity.initialize).toHaveBeenCalledTimes(1);
    expect(googleIdentity.renderButton).toHaveBeenCalledTimes(3);
    expect(googleIdentity.renderButton).toHaveBeenLastCalledWith(
      container,
      expect.objectContaining({ theme: 'outline', locale: 'en' }),
    );
    googleIdentity.initialize.mock.calls[0]?.[0].callback({ credential: 'signed-jwt' });
    expect(latest).toHaveBeenCalledWith('signed-jwt');
    expect(first).not.toHaveBeenCalled();
  });

  it('renders no button and keeps the live handler for a mount abandoned before the library answered', async () => {
    const googleIdentity = installGoogleIdentity();
    const live = vi.fn();
    const abandonedHandler = vi.fn();
    const container = document.createElement('div');
    await mountGoogleSignInButton(
      container,
      { clientId: 'client-3', locale: 'fr', onCredential: live },
      liveSignal(),
    );
    const abandoned = new AbortController();
    const mounting = mountGoogleSignInButton(
      container,
      { clientId: 'client-3', locale: 'fr', onCredential: abandonedHandler },
      abandoned.signal,
    );
    abandoned.abort();
    await mounting;
    expect(googleIdentity.renderButton).toHaveBeenCalledTimes(1);
    googleIdentity.initialize.mock.calls[0]?.[0].callback({ credential: 'signed-jwt' });
    expect(live).toHaveBeenCalledWith('signed-jwt');
    expect(abandonedHandler).not.toHaveBeenCalled();
  });

  it('hands a credential that arrives before any live mount to the handler that initialised the client', async () => {
    const googleIdentity = installGoogleIdentity();
    const firstHandler = vi.fn();
    const abandoned = new AbortController();
    const mounting = mountGoogleSignInButton(
      document.createElement('div'),
      { clientId: 'client-5', locale: 'fr', onCredential: firstHandler },
      abandoned.signal,
    );
    abandoned.abort();
    await mounting;
    googleIdentity.initialize.mock.calls[0]?.[0].callback({ credential: 'signed-jwt' });
    expect(firstHandler).toHaveBeenCalledWith('signed-jwt');
    expect(googleIdentity.renderButton).not.toHaveBeenCalled();
  });

  it('renders the button at the width the app asks, never wider than Google allows', async () => {
    const googleIdentity = installGoogleIdentity();
    const container = document.createElement('div');
    await mountGoogleSignInButton(
      container,
      {
        clientId: 'client-6',
        locale: 'fr',
        onCredential: vi.fn(),
        width: 295,
      },
      liveSignal(),
    );
    await mountGoogleSignInButton(
      container,
      { clientId: 'client-6', locale: 'fr', onCredential: vi.fn(), width: 900 },
      liveSignal(),
    );
    expect(googleIdentity.renderButton).toHaveBeenNthCalledWith(
      1,
      container,
      expect.objectContaining({ width: 295 }),
    );
    expect(googleIdentity.renderButton).toHaveBeenNthCalledWith(
      2,
      container,
      expect.objectContaining({ width: 400 }),
    );
  });

  it('renders the pill with a centred logo from a script in the language the app asks', async () => {
    const container = document.createElement('div');
    const mounting = mountGoogleSignInButton(
      container,
      {
        clientId: 'client-7',
        locale: 'fr',
        onCredential: vi.fn(),
        shape: 'pill',
        logoAlignment: 'center',
        scriptLanguage: 'fr',
      },
      liveSignal(),
    );
    expect(listGoogleScripts().map(({ src }) => src)).toStrictEqual([
      `${GOOGLE_IDENTITY_SCRIPT_URL}?hl=fr`,
    ]);
    const googleIdentity = installGoogleIdentity();
    finishLoading(listGoogleScripts()[0], 'load');
    await mounting;
    expect(googleIdentity.renderButton).toHaveBeenCalledWith(
      container,
      expect.objectContaining({ shape: 'pill', logo_alignment: 'center', locale: 'fr' }),
    );
  });

  it('loads the script and initialises the client again only when the language changes', async () => {
    const onCredential = vi.fn();
    const mountIn = (language: string) => mountInLanguage('client-8', language, onCredential);
    const english = mountIn('en-GB');
    const googleIdentity = installGoogleIdentity();
    finishLoading(listGoogleScripts().at(-1), 'load');
    await english;
    await mountIn('en-GB');
    expect(listGoogleScripts()).toHaveLength(1);
    expect(googleIdentity.initialize).toHaveBeenCalledTimes(1);
    const french = mountIn('fr');
    finishLoading(listGoogleScripts().at(-1), 'load');
    await french;
    expect(listGoogleScripts().map(({ src }) => src)).toStrictEqual([
      `${GOOGLE_IDENTITY_SCRIPT_URL}?hl=en-GB`,
      `${GOOGLE_IDENTITY_SCRIPT_URL}?hl=fr`,
    ]);
    expect(googleIdentity.initialize).toHaveBeenCalledTimes(2);
    googleIdentity.initialize.mock.calls[1]?.[0].callback({ credential: 'signed-jwt' });
    expect(onCredential).toHaveBeenCalledWith('signed-jwt');
  });

  it('keeps the language asked last when the script of the one before fails late', async () => {
    const italian = mountInLanguage('client-9', 'it', vi.fn());
    const spanish = mountInLanguage('client-9', 'es', vi.fn());
    const googleIdentity = installGoogleIdentity();
    const [italianScript, spanishScript] = listGoogleScripts();
    finishLoading(spanishScript, 'load');
    await spanish;
    finishLoading(italianScript, 'error');
    await expect(italian).rejects.toThrow(
      'failed to load from https://accounts.google.com/gsi/client?hl=it',
    );
    await mountInLanguage('client-9', 'es', vi.fn());
    expect(googleIdentity.initialize).toHaveBeenCalledTimes(1);
    expect(listGoogleScripts()).toHaveLength(2);
  });

  it('never initialises the client for a mount whose language was replaced before its script loaded', async () => {
    const replaced = vi.fn();
    const live = vi.fn();
    const german = mountInLanguage('client-10', 'de', replaced);
    const dutch = mountInLanguage('client-10', 'nl', live);
    const googleIdentity = installGoogleIdentity();
    const [germanScript, dutchScript] = listGoogleScripts();
    finishLoading(dutchScript, 'load');
    await dutch;
    finishLoading(germanScript, 'load');
    await german;
    expect(googleIdentity.initialize).toHaveBeenCalledTimes(1);
    expect(googleIdentity.renderButton).toHaveBeenCalledTimes(1);
    googleIdentity.initialize.mock.calls[0]?.[0].callback({ credential: 'signed-jwt' });
    expect(live).toHaveBeenCalledWith('signed-jwt');
    expect(replaced).not.toHaveBeenCalled();
  });

  it('initialises again on the next mount after the library failed to load', async () => {
    const failing = mountGoogleSignInButton(
      document.createElement('div'),
      { clientId: 'client-4', locale: 'fr', onCredential: vi.fn() },
      liveSignal(),
    );
    finishLoading(listGoogleScripts()[0], 'error');
    await expect(failing).rejects.toThrow(/failed to load/);
    const googleIdentity = installGoogleIdentity();
    await mountGoogleSignInButton(
      document.createElement('div'),
      { clientId: 'client-4', locale: 'fr', onCredential: vi.fn() },
      liveSignal(),
    );
    expect(googleIdentity.initialize).toHaveBeenCalledTimes(1);
    expect(googleIdentity.renderButton).toHaveBeenCalledTimes(1);
  });
});
