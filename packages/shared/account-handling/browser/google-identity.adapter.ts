/**
 * @DependsOnExternal google-identity
 */

import { canReuseLoadedScript, composeGoogleScriptUrl } from './google-script.core';

interface GoogleCredentialResponse {
  readonly credential: string;
}

export interface GoogleIdentityConfiguration {
  readonly client_id: string;
  readonly callback: (response: GoogleCredentialResponse) => void;
  readonly ux_mode: 'popup';
}

export type GoogleButtonShape = 'rectangular' | 'pill';
export type GoogleLogoAlignment = 'left' | 'center';

interface GoogleButtonOptions {
  readonly type: 'standard';
  readonly theme: 'outline';
  readonly size: 'large';
  readonly text: 'continue_with';
  readonly shape: GoogleButtonShape;
  readonly logo_alignment: GoogleLogoAlignment;
  readonly locale: string;
  readonly width: number;
}

interface GoogleAccountsId {
  readonly initialize: (configuration: GoogleIdentityConfiguration) => void;
  readonly renderButton: (parent: HTMLElement, options: GoogleButtonOptions) => void;
}

declare global {
  interface Window {
    google?: { readonly accounts: { readonly id: GoogleAccountsId } };
  }
}

const WIDEST_BUTTON_PIXELS = 400;

export interface GoogleSignInButtonMount {
  readonly clientId: string;
  readonly locale: string;
  readonly onCredential: (credential: string) => void;
  readonly shape?: GoogleButtonShape;
  readonly logoAlignment?: GoogleLogoAlignment;
  readonly scriptLanguage?: string;
  readonly width?: number;
}

const pendingScriptByUrl = new Map<string, Promise<GoogleAccountsId>>();
const loadedScript: { url: string | null } = { url: null };

function readLoadedGoogleIdentity(): GoogleAccountsId | null {
  return globalThis.window.google?.accounts.id ?? null;
}

function appendGoogleIdentityScript(scriptUrl: string): Promise<GoogleAccountsId> {
  return new Promise((resolve, reject) => {
    const script = globalThis.document.createElement('script');
    script.src = scriptUrl;
    script.async = true;
    script.addEventListener('load', () => {
      const loaded = readLoadedGoogleIdentity();
      if (loaded === null) {
        reject(new Error('Google Identity Services loaded without google.accounts.id'));
        return;
      }
      loadedScript.url = scriptUrl;
      resolve(loaded);
    });
    script.addEventListener('error', () => {
      reject(new Error(`Google Identity Services failed to load from ${scriptUrl}`));
    });
    globalThis.document.head.append(script);
  });
}

// @FollowsBlueprint adapter-external-service
export function loadGoogleIdentity(language?: string): Promise<GoogleAccountsId> {
  const scriptUrl = composeGoogleScriptUrl(language);
  const loaded = readLoadedGoogleIdentity();
  const isReusable = canReuseLoadedScript(scriptUrl, loadedScript.url);
  if (loaded !== null && isReusable) return Promise.resolve(loaded);
  const pending = pendingScriptByUrl.get(scriptUrl);
  if (pending !== undefined) return pending;
  const loading = appendGoogleIdentityScript(scriptUrl).finally(() => {
    pendingScriptByUrl.delete(scriptUrl);
  });
  pendingScriptByUrl.set(scriptUrl, loading);
  return loading;
}

interface CredentialTarget {
  handle: (credential: string) => void;
}

interface InitializedGoogleIdentity {
  readonly googleIdentity: GoogleAccountsId;
  readonly credentialTarget: CredentialTarget;
}

interface InitializedClient {
  readonly scriptUrl: string;
  readonly identity: Promise<InitializedGoogleIdentity | null>;
}

const initializedClientById = new Map<string, InitializedClient>();

function initializeGoogleIdentity(
  clientId: string,
  onCredential: (credential: string) => void,
  scriptLanguage: string | undefined,
): Promise<InitializedGoogleIdentity | null> {
  const scriptUrl = composeGoogleScriptUrl(scriptLanguage);
  const initialized = initializedClientById.get(clientId);
  if (initialized?.scriptUrl === scriptUrl) return initialized.identity;
  const isStillTheClient = () => initializedClientById.get(clientId) === client;
  const initializing = loadGoogleIdentity(scriptLanguage).then((googleIdentity) => {
    if (!isStillTheClient()) return null;
    const credentialTarget: CredentialTarget = { handle: onCredential };
    googleIdentity.initialize({
      client_id: clientId,
      callback: (response) => {
        credentialTarget.handle(response.credential);
      },
      ux_mode: 'popup',
    });
    return { googleIdentity, credentialTarget };
  });
  const client: InitializedClient = { scriptUrl, identity: initializing };
  initializedClientById.set(clientId, client);
  initializing.catch(() => {
    const isUnreplaced = isStillTheClient();
    if (isUnreplaced) initializedClientById.delete(clientId);
  });
  return initializing;
}

export async function mountGoogleSignInButton(
  container: HTMLElement,
  mount: GoogleSignInButtonMount,
  signal: AbortSignal,
): Promise<void> {
  const initialized = await initializeGoogleIdentity(
    mount.clientId,
    mount.onCredential,
    mount.scriptLanguage,
  );
  if (initialized === null || signal.aborted) return;
  const { googleIdentity, credentialTarget } = initialized;
  credentialTarget.handle = mount.onCredential;
  googleIdentity.renderButton(container, {
    type: 'standard',
    theme: 'outline',
    size: 'large',
    text: 'continue_with',
    shape: mount.shape ?? 'rectangular',
    logo_alignment: mount.logoAlignment ?? 'left',
    locale: mount.locale,
    width: Math.min(mount.width ?? WIDEST_BUTTON_PIXELS, WIDEST_BUTTON_PIXELS),
  });
}
