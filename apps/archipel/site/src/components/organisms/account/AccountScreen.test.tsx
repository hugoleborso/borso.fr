// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import i18next from 'i18next';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import '@site/i18n/i18n.setup';
import englishAccount from '@site/i18n/en/account.json';
import frenchAccount from '@site/i18n/fr/account.json';
import { RAISED_BUTTON_CLASS_BY_TONE } from '@site/components/atoms/raised-button.variants';
import { accountKeys, type PlayerView } from '@site/lib/account/account.queries';
import { AccountScreen } from './AccountScreen';

vi.mock('@simplewebauthn/browser', () => ({
  startAuthentication: vi.fn(async () => await Promise.resolve({ id: 'credential' })),
  startRegistration: vi.fn(),
}));

interface Reply {
  readonly status: number;
  readonly body: unknown;
}

type Routes = Record<string, Reply | readonly Reply[]>;

interface SentRequest {
  readonly route: string;
  readonly body: unknown;
}

const PAGE_ORIGIN = 'http://localhost';

const STRANGER: Routes = {
  'GET /api/me': { status: 200, body: { player: null } },
  'GET /api/accounts/config': { status: 200, body: { googleClientId: null } },
};

const KEPT_PLAYER: PlayerView = {
  id: 'p-1',
  nickname: 'Ada',
  colour: null,
  isGuest: false,
  email: 'ada@example.org',
  signInMethods: ['password'],
};

const GUEST_PLAYER = {
  ...KEPT_PLAYER,
  nickname: 'Théo',
  isGuest: true,
  email: null,
  signInMethods: [],
};

const translate = i18next.getFixedT('fr', 'account');

function serve(routes: Routes): SentRequest[] {
  const sent: SentRequest[] = [];
  const served = new Map<string, number>();
  vi.stubGlobal('fetch', async (input: RequestInfo | URL, init?: RequestInit) => {
    const address = new URL(input instanceof Request ? input.url : String(input), PAGE_ORIGIN);
    const route = `${init?.method ?? 'GET'} ${address.pathname}`;
    const text = typeof init?.body === 'string' ? init.body : '';
    sent.push({ route, body: text === '' ? null : JSON.parse(text) });
    const planned = routes[route];
    const count = served.get(route) ?? 0;
    served.set(route, count + 1);
    const replies = Array.isArray(planned) ? planned : [planned];
    const reply = replies[Math.min(count, replies.length - 1)] ?? {
      status: 404,
      body: { error: 'not-found' },
    };
    return new Response(reply.body === null ? null : JSON.stringify(reply.body), {
      status: reply.status,
      headers: { 'content-type': 'application/json' },
    });
  });
  return sent;
}

function showAccount(search = '', cachedPlayer?: PlayerView) {
  const onBack = vi.fn();
  const onLeaveLink = vi.fn();
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  if (cachedPlayer !== undefined) queryClient.setQueryData(accountKeys.me(), cachedPlayer);
  render(
    <QueryClientProvider client={queryClient}>
      <AccountScreen search={search} onBack={onBack} onLeaveLink={onLeaveLink} />
    </QueryClientProvider>,
  );
  return { onBack, onLeaveLink, user: userEvent.setup() };
}

function readPasswordLabels(field: HTMLElement): readonly { text: string; buttons: number }[] {
  const labels = field instanceof HTMLInputElement ? [...(field.labels ?? [])] : [];
  return labels.map((label) => ({
    text: label.textContent,
    buttons: label.querySelectorAll('button').length,
  }));
}

function findRequest(sent: readonly SentRequest[], route: string): SentRequest | undefined {
  return sent.find((request) => request.route === route);
}

// @FollowsBlueprint test-component-render
describe('AccountScreen', () => {
  beforeAll(async () => {
    i18next.addResourceBundle('fr', 'account', frenchAccount);
    await i18next.changeLanguage('fr');
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    delete window.google;
  });

  it('signs a stranger in with e-mail and password, then shows the profile', async () => {
    const sent = serve({
      ...STRANGER,
      'POST /api/accounts/sign-in/password': { status: 200, body: { player: KEPT_PLAYER } },
    });
    const { user } = showAccount();
    await user.type(await screen.findByLabelText(translate('signIn.email')), 'ada@example.org');
    await user.type(screen.getByLabelText(translate('signIn.password')), 'correct horse');
    await user.click(screen.getByRole('button', { name: translate('signIn.submit') }));
    expect(await screen.findByRole('button', { name: translate('profile.signOut') })).toBeDefined();
    expect(findRequest(sent, 'POST /api/accounts/sign-in/password')?.body).toEqual({
      email: 'ada@example.org',
      password: 'correct horse',
    });
    expect(screen.queryByRole('button', { name: translate('signIn.passkey') })).toBeNull();
  });

  it('says why a wrong password was refused', async () => {
    serve({
      ...STRANGER,
      'POST /api/accounts/sign-in/password': { status: 401, body: { error: 'sign-in-refused' } },
    });
    const { user } = showAccount();
    await user.type(await screen.findByLabelText(translate('signIn.email')), 'ada@example.org');
    await user.type(screen.getByLabelText(translate('signIn.password')), 'wrong');
    await user.click(screen.getByRole('button', { name: translate('signIn.submit') }));
    expect((await screen.findByRole('alert')).textContent).toBe(
      translate('refusal.sign-in-refused'),
    );
  });

  it('shows and hides the password', async () => {
    serve(STRANGER);
    const { user } = showAccount();
    const field = await screen.findByLabelText(translate('signIn.password'));
    expect(field.getAttribute('type')).toBe('password');
    await user.click(screen.getByRole('button', { name: translate('signIn.showPassword') }));
    expect(field.getAttribute('type')).toBe('text');
  });

  it('signs a guest up and says the account was made, and a sign-in after a passkey sign-in that follows a sign-out', async () => {
    vi.stubGlobal('PublicKeyCredential', function PublicKeyCredential() {
      return null;
    });
    const sent = serve({
      ...STRANGER,
      'GET /api/me': { status: 200, body: { player: GUEST_PLAYER } },
      'POST /api/accounts/sign-up': {
        status: 201,
        body: { player: KEPT_PLAYER },
      },
      'POST /api/accounts/sign-out': { status: 200, body: { player: null } },
      'POST /api/accounts/sign-in/passkey/options': {
        status: 200,
        body: { options: { challenge: 'challenge' } },
      },
      'POST /api/accounts/sign-in/passkey': { status: 200, body: { player: KEPT_PLAYER } },
    });
    const { user } = showAccount();
    await user.click(await screen.findByRole('button', { name: translate('signIn.toSignUp') }));
    await user.type(screen.getByLabelText(translate('signIn.email')), 'ada@example.org');
    await user.type(screen.getByLabelText(translate('signIn.password')), 'long enough password');
    await user.click(screen.getByRole('button', { name: translate('signUp.submit') }));
    expect(await screen.findByText(translate('signUp.done'))).toBeDefined();
    expect(screen.getAllByRole('status')).toHaveLength(1);
    expect(findRequest(sent, 'POST /api/accounts/sign-up')?.body).toEqual({
      email: 'ada@example.org',
      password: 'long enough password',
      nickname: 'Théo',
    });
    await user.click(screen.getByRole('button', { name: translate('profile.signOut') }));
    await user.click(await screen.findByRole('button', { name: translate('signIn.passkey') }));
    expect(await screen.findByText(translate('signIn.done'))).toBeDefined();
    expect(screen.queryByText(translate('signUp.done'))).toBeNull();
  });

  it('sends a reset link from the forgotten password panel and comes back', async () => {
    serve({
      ...STRANGER,
      'POST /api/accounts/password-reset/request': { status: 204, body: null },
    });
    const { user } = showAccount();
    await user.click(await screen.findByRole('button', { name: translate('signIn.forgot') }));
    await user.type(screen.getByLabelText(translate('signIn.email')), 'nobody@example.org');
    await user.click(screen.getByRole('button', { name: translate('forgot.submit') }));
    expect(await screen.findByText(translate('forgot.sent'))).toBeDefined();
    await user.click(screen.getByRole('button', { name: translate('forgot.backToSignIn') }));
    expect(screen.getByRole('button', { name: translate('signIn.submit') })).toBeDefined();
  });

  it('shows the forgotten password as its own screen titled as its artboard, and its back arrow returns to the sign-in', async () => {
    serve({ ...STRANGER, 'GET /api/me': { status: 200, body: { player: GUEST_PLAYER } } });
    const { user, onBack } = showAccount();
    await user.click(await screen.findByRole('button', { name: translate('signIn.forgot') }));
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(translate('forgot.title'));
    expect(screen.queryAllByRole('heading', { level: 2 })).toHaveLength(0);
    expect(screen.queryByText(translate('guest.label'))).toBeNull();
    await user.click(screen.getByRole('button', { name: translate('forgot.backToSignIn') }));
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(translate('title'));
    expect(screen.getByText(translate('guest.label'))).toBeDefined();
    expect(onBack).not.toHaveBeenCalled();
  });

  it('draws the primary action as the raised yellow button and the links in their own ink', async () => {
    serve(STRANGER);
    showAccount();
    const submit = await screen.findByRole('button', { name: translate('signIn.submit') });
    expect(submit.className).toContain('face-main');
    expect(submit.className).toContain('h-14');
    expect(submit.className).not.toContain('bg-sea');
    const forgot = screen.getByRole('button', { name: translate('signIn.forgot') });
    expect(forgot.className).toContain('text-link');
    const toSignUp = screen.getByRole('button', { name: translate('signIn.toSignUp') });
    expect(toSignUp.className).toContain('text-link');
  });

  it('puts the artboard icon before « Se connecter » and draws « Clé d’accès » as an ivory pill of the height, the width and the centre of Google’s', async () => {
    vi.stubGlobal('PublicKeyCredential', function PublicKeyCredential() {
      return null;
    });
    serve(STRANGER);
    showAccount();
    const submit = await screen.findByRole('button', { name: translate('signIn.submit') });
    expect(submit.className).toContain(RAISED_BUTTON_CLASS_BY_TONE.go);
    expect(submit.firstElementChild?.getAttribute('class')).toContain('lucide-log-in');
    const passkey = screen.getByRole('button', { name: translate('signIn.passkey') });
    expect(passkey.className).toContain(RAISED_BUTTON_CLASS_BY_TONE.paper);
    expect(passkey.className.split(' ')).toEqual(
      expect.arrayContaining(['h-10', 'w-full', 'max-w-100', 'mx-auto', 'rounded-full']),
    );
    expect(passkey.firstElementChild?.getAttribute('class')).toContain('lucide-fingerprint');
  });

  it('puts the send icon before « Envoyer le lien » and the sent notice under it, in the green panel of its artboard', async () => {
    serve({
      ...STRANGER,
      'POST /api/accounts/password-reset/request': { status: 204, body: null },
    });
    const { user } = showAccount();
    await user.click(await screen.findByRole('button', { name: translate('signIn.forgot') }));
    await user.type(screen.getByLabelText(translate('signIn.email')), 'nobody@example.org');
    const submit = screen.getByRole('button', { name: translate('forgot.submit') });
    expect(submit.firstElementChild?.getAttribute('class')).toContain('lucide-send');
    await user.click(submit);
    const notice = await screen.findByRole('status');
    expect(notice.textContent).toBe(translate('forgot.sent'));
    expect(submit.compareDocumentPosition(notice) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(notice.className.split(' ')).toEqual(
      expect.arrayContaining(['bg-done-raised', 'rounded-panel']),
    );
    expect(notice.firstElementChild?.getAttribute('class')).toContain('lucide-mail-check');
  });

  it('names the password field « Mot de passe » alone, its label holding no show button, on the sign-in and the sign-up', async () => {
    serve(STRANGER);
    const { user } = showAccount();
    expect(readPasswordLabels(await screen.findByLabelText(translate('signIn.password')))).toEqual([
      { text: translate('signIn.password'), buttons: 0 },
    ]);
    await user.click(screen.getByRole('button', { name: translate('signIn.toSignUp') }));
    expect(readPasswordLabels(screen.getByLabelText(translate('signIn.password')))).toEqual([
      { text: translate('signIn.password'), buttons: 0 },
    ]);
    expect(screen.getByRole('button', { name: translate('signIn.showPassword') })).toBeDefined();
  });

  it('names the password field "Password" alone in English', async () => {
    i18next.addResourceBundle('en', 'account', englishAccount);
    await i18next.changeLanguage('en');
    try {
      serve(STRANGER);
      showAccount();
      expect(readPasswordLabels(await screen.findByLabelText('Password'))).toEqual([
        { text: 'Password', buttons: 0 },
      ]);
    } finally {
      await i18next.changeLanguage('fr');
    }
  });

  it('chooses a new password from a reset link, then leaves the link', async () => {
    const sent = serve({
      ...STRANGER,
      'POST /api/accounts/password-reset': { status: 200, body: { isReset: true } },
    });
    const { user, onLeaveLink } = showAccount('?reset=reset-token');
    await user.type(
      await screen.findByLabelText(translate('signIn.password')),
      'a brand new password',
    );
    await user.click(screen.getByRole('button', { name: translate('newPassword.submit') }));
    await user.click(
      await screen.findByRole('button', { name: translate('newPassword.toSignIn') }),
    );
    expect(onLeaveLink).toHaveBeenCalledOnce();
    expect(findRequest(sent, 'POST /api/accounts/password-reset')?.body).toEqual({
      token: 'reset-token',
      password: 'a brand new password',
    });
  });

  it('says a reset link has expired', async () => {
    serve({
      ...STRANGER,
      'POST /api/accounts/password-reset': { status: 400, body: { error: 'link-expired' } },
    });
    const { user } = showAccount('?reset=old');
    await user.type(
      await screen.findByLabelText(translate('signIn.password')),
      'a brand new password',
    );
    await user.click(screen.getByRole('button', { name: translate('newPassword.submit') }));
    expect((await screen.findByRole('alert')).textContent).toBe(translate('refusal.link-expired'));
  });

  it('opens the usual account screen from a confirmation link sent before confirmations ended', async () => {
    serve(STRANGER);
    showAccount('?verify=old');
    expect(await screen.findByRole('button', { name: translate('signIn.submit') })).toBeDefined();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('saves a nickname and a colour, shows the address alone and signs out', async () => {
    const sent = serve({
      ...STRANGER,
      'GET /api/me': { status: 200, body: { player: KEPT_PLAYER } },
      'PATCH /api/me': { status: 200, body: { player: { ...KEPT_PLAYER, colour: 'blue' } } },
      'POST /api/accounts/sign-out': { status: 200, body: { player: null } },
    });
    const { user } = showAccount();
    await user.click(await screen.findByLabelText(translate('colours.blue')));
    await user.click(screen.getByRole('button', { name: translate('profile.save') }));
    expect(await screen.findByText(translate('profile.saved'))).toBeDefined();
    expect(findRequest(sent, 'PATCH /api/me')?.body).toEqual({ nickname: 'Ada', colour: 'blue' });
    expect(screen.getByText('ada@example.org')).toBeDefined();
    await user.click(screen.getByRole('button', { name: translate('profile.signOut') }));
    expect(await screen.findByRole('button', { name: translate('signIn.submit') })).toBeDefined();
  });

  it('shows only the latest result on the profile, refusals included', async () => {
    serve({
      ...STRANGER,
      'GET /api/me': { status: 200, body: { player: KEPT_PLAYER } },
      'PATCH /api/me': [
        { status: 200, body: { player: KEPT_PLAYER } },
        { status: 400, body: { error: 'invalid-input' } },
      ],
    });
    const { user } = showAccount();
    const readNotices = () =>
      [...screen.queryAllByRole('status'), ...screen.queryAllByRole('alert')].map(
        (notice) => notice.textContent,
      );
    const save = await screen.findByRole('button', { name: translate('profile.save') });
    expect(readNotices()).toStrictEqual([]);
    await user.click(save);
    await waitFor(() => {
      expect(readNotices()).toStrictEqual([translate('profile.saved')]);
    });
    await user.click(save);
    await waitFor(() => {
      expect(readNotices()).toStrictEqual([translate('refusal.invalid-input')]);
    });
  });

  it.each([
    ['PATCH /api/me', 'profile.save'],
    ['POST /api/accounts/passkeys/options', 'profile.addPasskey'],
    ['POST /api/accounts/sign-out', 'profile.signOut'],
  ] as const)(
    'takes the refusal of %s away while it is tried again',
    async (refusedRoute, action) => {
      vi.stubGlobal('PublicKeyCredential', function PublicKeyCredential() {
        return undefined;
      });
      serve({
        ...STRANGER,
        'GET /api/me': { status: 200, body: { player: KEPT_PLAYER } },
        [refusedRoute]: { status: 400, body: { error: 'invalid-input' } },
      });
      const { user } = showAccount();
      await user.click(await screen.findByRole('button', { name: translate(action) }));
      expect((await screen.findByRole('alert')).textContent).toBe(
        translate('refusal.invalid-input'),
      );
      vi.stubGlobal('fetch', async () => new Promise<Response>(() => undefined));
      await user.click(screen.getByRole('button', { name: translate(action) }));
      expect(screen.queryByRole('alert')).toBeNull();
    },
  );

  it('shows only the latest refusal of the sign-up, whichever way was tried', async () => {
    vi.stubGlobal('PublicKeyCredential', function PublicKeyCredential() {
      return null;
    });
    serve({
      ...STRANGER,
      'GET /api/me': { status: 200, body: { player: GUEST_PLAYER } },
      'POST /api/accounts/sign-in/passkey/options': { status: 429, body: { error: 'too-many' } },
      'POST /api/accounts/sign-up': { status: 409, body: { error: 'email-taken' } },
    });
    const { user } = showAccount();
    await user.click(await screen.findByRole('button', { name: translate('signIn.toSignUp') }));
    await user.click(screen.getByRole('button', { name: translate('signIn.passkey') }));
    const first = (await screen.findByRole('alert')).textContent;
    await user.type(screen.getByLabelText(translate('signIn.email')), 'ada@example.org');
    await user.type(screen.getByLabelText(translate('signIn.password')), 'long enough password');
    await user.click(screen.getByRole('button', { name: translate('signUp.submit') }));
    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).not.toBe(first);
    });
    await user.click(screen.getByRole('button', { name: translate('signIn.passkey') }));
    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toBe(first);
    });
  });

  it('replaces the notice of a Google button that did not load by the refusal of the way tried after it', async () => {
    vi.stubGlobal('PublicKeyCredential', function PublicKeyCredential() {
      return null;
    });
    const initialize = vi.fn(() => {
      throw new Error('blocked');
    });
    window.google = { accounts: { id: { initialize, renderButton: vi.fn() } } };
    serve({
      ...STRANGER,
      'GET /api/accounts/config': { status: 200, body: { googleClientId: 'archipel-client' } },
      'POST /api/accounts/sign-in/password': { status: 400, body: { error: 'invalid-input' } },
      'POST /api/accounts/sign-in/passkey/options': {
        status: 429,
        body: { error: 'too-many-attempts' },
      },
    });
    const { user } = showAccount();
    expect((await screen.findByRole('alert')).textContent).toBe(
      translate('signIn.googleUnavailable'),
    );
    await user.type(screen.getByLabelText(translate('signIn.email')), 'ada@example.org');
    await user.type(screen.getByLabelText(translate('signIn.password')), 'long enough password');
    await user.click(screen.getByRole('button', { name: translate('signIn.submit') }));
    await waitFor(() => {
      expect(screen.getAllByRole('alert').map((notice) => notice.textContent)).toStrictEqual([
        translate('refusal.invalid-input'),
      ]);
    });
    await user.click(screen.getByRole('button', { name: translate('signIn.passkey') }));
    await waitFor(() => {
      expect(screen.getAllByRole('alert').map((notice) => notice.textContent)).toStrictEqual([
        translate('refusal.too-many-attempts'),
      ]);
    });
  });

  it('shows the refusal of the passkey after a refusal of Google, and the other way round', async () => {
    vi.stubGlobal('PublicKeyCredential', function PublicKeyCredential() {
      return null;
    });
    const initialize = vi.fn();
    window.google = { accounts: { id: { initialize, renderButton: vi.fn() } } };
    serve({
      ...STRANGER,
      'GET /api/accounts/config': { status: 200, body: { googleClientId: 'refusing-client' } },
      'POST /api/accounts/sign-in/google': { status: 400, body: { error: 'invalid-input' } },
      'POST /api/accounts/sign-in/passkey/options': {
        status: 429,
        body: { error: 'too-many-attempts' },
      },
    });
    const { user } = showAccount();
    const readRefusals = () => screen.queryAllByRole('alert').map((notice) => notice.textContent);
    const tryGoogle = () => {
      act(() => {
        initialize.mock.calls[0]?.[0].callback({ credential: 'google-id-token' });
      });
    };
    await waitFor(() => {
      expect(initialize).toHaveBeenCalled();
    });
    tryGoogle();
    await waitFor(() => {
      expect(readRefusals()).toStrictEqual([translate('refusal.invalid-input')]);
    });
    await user.click(screen.getByRole('button', { name: translate('signIn.passkey') }));
    await waitFor(() => {
      expect(readRefusals()).toStrictEqual([translate('refusal.too-many-attempts')]);
    });
    const answerAtOnce = globalThis.fetch;
    let release: () => void = vi.fn();
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    vi.stubGlobal('fetch', async (input: string, init?: RequestInit) => {
      await held;
      return await answerAtOnce(input, init);
    });
    tryGoogle();
    await waitFor(() => {
      expect(readRefusals()).toStrictEqual([]);
    });
    release();
    await waitFor(() => {
      expect(readRefusals()).toStrictEqual([translate('refusal.invalid-input')]);
    });
  });

  it('shows only the latest refusal of the sign-in, whichever way was tried', async () => {
    vi.stubGlobal('PublicKeyCredential', function PublicKeyCredential() {
      return null;
    });
    serve({
      ...STRANGER,
      'POST /api/accounts/sign-in/password': { status: 400, body: { error: 'invalid-input' } },
      'POST /api/accounts/sign-in/passkey/options': {
        status: 429,
        body: { error: 'too-many-attempts' },
      },
    });
    const { user } = showAccount();
    await user.type(await screen.findByLabelText(translate('signIn.email')), 'ada@example.org');
    await user.type(screen.getByLabelText(translate('signIn.password')), 'long enough password');
    await user.click(screen.getByRole('button', { name: translate('signIn.submit') }));
    const first = (await screen.findByRole('alert')).textContent;
    await user.click(screen.getByRole('button', { name: translate('signIn.passkey') }));
    await waitFor(() => {
      expect(screen.getAllByRole('alert').map((notice) => notice.textContent)).toStrictEqual([
        translate('refusal.too-many-attempts'),
      ]);
    });
    expect(first).not.toBe(translate('refusal.too-many-attempts'));
  });

  it('draws the six colours on one row of discs, their names kept for a screen reader', async () => {
    serve({ ...STRANGER, 'GET /api/me': { status: 200, body: { player: KEPT_PLAYER } } });
    showAccount();
    const blue = await screen.findByRole('radio', { name: translate('colours.blue') });
    expect(blue.closest('.grid')?.className.split(' ')).toContain('grid-cols-6');
    expect(screen.getAllByRole('radio')).toHaveLength(6);
    expect(screen.getByText(translate('colours.blue')).className).toBe('sr-only');
  });

  it('opens the sign-up on its fields, with no second title and no « ou » line, which the sign-in keeps', async () => {
    serve({ ...STRANGER, 'GET /api/me': { status: 200, body: { player: GUEST_PLAYER } } });
    const { user } = showAccount();
    const toSignUp = await screen.findByRole('button', { name: translate('signIn.toSignUp') });
    expect(screen.getByText(translate('signIn.or'))).toBeDefined();
    await user.click(toSignUp);
    expect(screen.getByRole('button', { name: translate('signUp.submit') })).toBeDefined();
    expect(screen.queryByText(translate('signIn.or'))).toBeNull();
    expect(screen.queryAllByRole('heading', { level: 2 })).toHaveLength(0);
  });

  it('stays signed out when an account read begun before the sign-out answers after it', async () => {
    serve({ 'POST /api/accounts/sign-out': { status: 200, body: { player: null } }, ...STRANGER });
    const answerAtOnce = globalThis.fetch;
    let answerLate: (response: Response) => void = vi.fn();
    const lateRead = new Promise<Response>((resolve) => {
      answerLate = resolve;
    });
    vi.stubGlobal('fetch', async (input: string, init?: RequestInit) =>
      input.endsWith('/api/me') ? await lateRead : await answerAtOnce(input, init),
    );
    const { user } = showAccount('', KEPT_PLAYER);
    await user.click(screen.getByRole('button', { name: translate('profile.signOut') }));
    expect(await screen.findByRole('button', { name: translate('signIn.submit') })).toBeDefined();

    await act(async () => {
      answerLate(Response.json({ player: KEPT_PLAYER }));
      await new Promise((resolve) => {
        setTimeout(resolve, 0);
      });
    });

    expect(screen.queryByRole('button', { name: translate('profile.signOut') })).toBeNull();
  });

  it('offers to add a passkey when the browser can make one', async () => {
    vi.stubGlobal('PublicKeyCredential', function PublicKeyCredential() {
      return null;
    });
    serve({
      ...STRANGER,
      'GET /api/me': { status: 200, body: { player: KEPT_PLAYER } },
      'POST /api/accounts/passkeys/options': { status: 200, body: { options: {} } },
    });
    const { user } = showAccount();
    await user.click(await screen.findByRole('button', { name: translate('profile.addPasskey') }));
    expect((await screen.findByRole('alert')).textContent).toBe(translate('refusal.unexpected'));
  });

  it('says when the account cannot be read and reads it again', async () => {
    serve({
      ...STRANGER,
      'GET /api/me': [
        { status: 500, body: { error: 'unexpected-failure' } },
        { status: 200, body: { player: null } },
      ],
    });
    const { user } = showAccount();
    expect(await screen.findByText(translate('unreachable'))).toBeDefined();
    await user.click(screen.getByRole('button', { name: translate('retry') }));
    expect(await screen.findByRole('button', { name: translate('signIn.submit') })).toBeDefined();
  });

  it('renders Google’s white pill in the language of the app when a client is configured and hands its credential on', async () => {
    const renderButton = vi.fn();
    const initialize = vi.fn();
    window.google = { accounts: { id: { initialize, renderButton } } };
    const sent = serve({
      ...STRANGER,
      'GET /api/accounts/config': { status: 200, body: { googleClientId: 'archipel-client' } },
      'POST /api/accounts/sign-in/google': { status: 200, body: { player: KEPT_PLAYER } },
    });
    showAccount();
    await waitFor(() => {
      expect(renderButton).toHaveBeenCalledOnce();
    });
    expect(renderButton.mock.calls[0]?.[1]).toEqual(
      expect.objectContaining({
        theme: 'outline',
        shape: 'pill',
        logo_alignment: 'center',
        locale: 'fr',
      }),
    );
    initialize.mock.calls[0]?.[0].callback({ credential: 'google-id-token' });
    expect(await screen.findByRole('button', { name: translate('profile.signOut') })).toBeDefined();
    expect(findRequest(sent, 'POST /api/accounts/sign-in/google')?.body).toEqual({
      idToken: 'google-id-token',
    });
  });

  it('goes back when the back arrow is tapped', async () => {
    serve(STRANGER);
    const { user, onBack } = showAccount();
    await user.click(screen.getByRole('button', { name: translate('back') }));
    expect(onBack).toHaveBeenCalledOnce();
  });
});
