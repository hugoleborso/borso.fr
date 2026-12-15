/**
 * @DependsOnExternal google-identity
 */

interface GoogleCredentialResponse {
  readonly credential: string;
}

export interface GoogleIdentityConfiguration {
  readonly client_id: string;
  readonly callback: (response: GoogleCredentialResponse) => void;
  readonly ux_mode: 'popup';
}

interface GoogleButtonOptions {
  readonly type: 'standard';
  readonly theme: 'outline';
  readonly size: 'large';
  readonly text: 'continue_with';
  readonly shape: 'rectangular';
  readonly logo_alignment: 'left';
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

const GOOGLE_IDENTITY_SCRIPT_URL = 'https://accounts.google.com/gsi/client';
const NARROWEST_BUTTON_PIXELS = 200;
const WIDEST_BUTTON_PIXELS = 400;

export interface GoogleSignInButtonMount {
  readonly clientId: string;
  readonly locale: string;
  readonly onCredential: (credential: string) => void;
}

const pendingScriptByUrl = new Map<string, Promise<GoogleAccountsId>>();

function readLoadedGoogleIdentity(): GoogleAccountsId | null {
  return globalThis.window.google?.accounts.id ?? null;
}

function appendGoogleIdentityScript(): Promise<GoogleAccountsId> {
  return new Promise((resolve, reject) => {
    const script = globalThis.document.createElement('script');
    script.src = GOOGLE_IDENTITY_SCRIPT_URL;
    script.async = true;
    script.addEventListener('load', () => {
      const loaded = readLoadedGoogleIdentity();
      if (loaded === null) {
        reject(new Error('Google Identity Services loaded without google.accounts.id'));
        return;
      }
      resolve(loaded);
    });
    script.addEventListener('error', () => {
      reject(
        new Error(`Google Identity Services failed to load from ${GOOGLE_IDENTITY_SCRIPT_URL}`),
      );
    });
    globalThis.document.head.append(script);
  });
}

// @FollowsBlueprint adapter-external-service
export function loadGoogleIdentity(): Promise<GoogleAccountsId> {
  const loaded = readLoadedGoogleIdentity();
  if (loaded !== null) return Promise.resolve(loaded);
  const pending = pendingScriptByUrl.get(GOOGLE_IDENTITY_SCRIPT_URL);
  if (pending !== undefined) return pending;
  const loading = appendGoogleIdentityScript().finally(() => {
    pendingScriptByUrl.delete(GOOGLE_IDENTITY_SCRIPT_URL);
  });
  pendingScriptByUrl.set(GOOGLE_IDENTITY_SCRIPT_URL, loading);
  return loading;
}

export function selectButtonWidth(containerWidth: number): number {
  return Math.min(WIDEST_BUTTON_PIXELS, Math.max(NARROWEST_BUTTON_PIXELS, containerWidth));
}

interface CredentialTarget {
  handle: (credential: string) => void;
}

interface InitializedGoogleIdentity {
  readonly googleIdentity: GoogleAccountsId;
  readonly credentialTarget: CredentialTarget;
}

const initializedIdentityByClientId = new Map<string, Promise<InitializedGoogleIdentity>>();

function initializeGoogleIdentity(
  clientId: string,
  onCredential: (credential: string) => void,
): Promise<InitializedGoogleIdentity> {
  const initialized = initializedIdentityByClientId.get(clientId);
  if (initialized !== undefined) return initialized;
  const initializing = loadGoogleIdentity().then((googleIdentity) => {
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
  initializedIdentityByClientId.set(clientId, initializing);
  initializing.catch(() => {
    initializedIdentityByClientId.delete(clientId);
  });
  return initializing;
}

export async function mountGoogleSignInButton(
  container: HTMLElement,
  mount: GoogleSignInButtonMount,
  signal: AbortSignal,
): Promise<void> {
  const { googleIdentity, credentialTarget } = await initializeGoogleIdentity(
    mount.clientId,
    mount.onCredential,
  );
  if (signal.aborted) return;
  credentialTarget.handle = mount.onCredential;
  googleIdentity.renderButton(container, {
    type: 'standard',
    theme: 'outline',
    size: 'large',
    text: 'continue_with',
    shape: 'rectangular',
    logo_alignment: 'left',
    locale: mount.locale,
    width: selectButtonWidth(container.clientWidth),
  });
}
