import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import '../../i18n/i18n.setup';
import {
  createIsolatedQueryClient,
  type FetchStub,
  flushUntil,
  jsonResponse,
  type MountedTree,
  mountWithClient,
  stubFetch,
} from '../../lib/queries/queries.test-utils';

const startPasskeyLogin = vi.fn<(options: unknown) => Promise<unknown>>();
const followLinkOnAttach = vi.fn<(link: HTMLAnchorElement | null) => void>();

vi.mock('../../lib/passkey.adapter', () => ({ startPasskeyLogin }));
vi.mock('../../lib/departure.adapter', () => ({ followLinkOnAttach }));

const { ConsentPanel } = await import('./ConsentPanel');

const SEARCH =
  '?response_type=code&client_id=client-1&redirect_uri=https%3A%2F%2Fclaude.ai%2Fcb&code_challenge=abc&code_challenge_method=S256&state=s-1';
const REFUSAL = 'https://claude.ai/cb?error=access_denied&state=s-1';
const REDIRECT_TO = 'https://claude.ai/cb?code=the-code&state=s-1';
const ASSERTION = { id: 'credential-1', rawId: 'credential-1' };
const approvalSchema = z.object({
  authorization: z.record(z.string(), z.string()),
  response: z.unknown(),
});

interface ServedConsent {
  readonly approvals: z.infer<typeof approvalSchema>[];
  readonly optionsCalls: () => number;
}

function serveConsent(
  answerApproval: () => Response,
  answerOptions: () => Response = () =>
    jsonResponse({
      clientName: 'Claude',
      options: { challenge: 'challenge-1' },
      refusalRedirect: REFUSAL,
    }),
): { stub: FetchStub; served: ServedConsent } {
  const approvals: z.infer<typeof approvalSchema>[] = [];
  let optionsCount = 0;
  const stub = stubFetch(async (request) => {
    const path = new URL(request.url).pathname;
    if (path === '/oauth/authorize/options') {
      optionsCount += 1;
      return answerOptions();
    }
    if (path === '/oauth/authorize/approval') {
      approvals.push(approvalSchema.parse(await request.json()));
      return answerApproval();
    }
    return jsonResponse({ error: 'Introuvable.' }, 404);
  });
  return { stub, served: { approvals, optionsCalls: () => optionsCount } };
}

function findButton(tree: MountedTree, text: string): HTMLButtonElement | undefined {
  return [...tree.container.querySelectorAll('button')].find(
    (button) => button.textContent === text,
  );
}

const cleanups: (() => void)[] = [];

function mount(stub: FetchStub): MountedTree {
  const tree = mountWithClient(createIsolatedQueryClient(), <ConsentPanel search={SEARCH} />);
  cleanups.push(tree.unmount, stub.restore);
  return tree;
}

beforeEach(() => {
  startPasskeyLogin.mockReset();
  followLinkOnAttach.mockReset();
});

afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup();
});

// @FollowsBlueprint test-component-render
describe('ConsentPanel', () => {
  it('names the client, says what it may do, and offers to allow or refuse', async () => {
    const tree = mount(serveConsent(() => jsonResponse({ redirectTo: REDIRECT_TO })).stub);

    await flushUntil(() => findButton(tree, 'Autoriser avec ma passkey') !== undefined);

    expect(tree.container.querySelector('h1')?.textContent).toBe('Autoriser un assistant');
    expect(tree.container.textContent).toContain("Claude demande l'accès à Talos.");
    expect(tree.container.textContent).toContain(
      'Il pourra lire et modifier la mémoire, et lancer des sessions Claude Code.',
    );
    const refuse = [...tree.container.querySelectorAll('a')].find(
      (link) => link.textContent === 'Refuser',
    );
    expect(refuse?.getAttribute('href')).toBe(REFUSAL);
  });

  it('approves with a fresh passkey assertion, then sends the browser back to the client', async () => {
    startPasskeyLogin.mockResolvedValue(ASSERTION);
    const consent = serveConsent(() => jsonResponse({ redirectTo: REDIRECT_TO }));
    const tree = mount(consent.stub);
    await flushUntil(() => findButton(tree, 'Autoriser avec ma passkey') !== undefined);

    act(() => {
      findButton(tree, 'Autoriser avec ma passkey')?.click();
    });
    await flushUntil(() => followLinkOnAttach.mock.calls.some(([link]) => link !== null));

    expect(startPasskeyLogin).toHaveBeenCalledWith({ challenge: 'challenge-1' });
    expect(consent.served.approvals).toEqual([
      {
        authorization: {
          response_type: 'code',
          client_id: 'client-1',
          redirect_uri: 'https://claude.ai/cb',
          code_challenge: 'abc',
          code_challenge_method: 'S256',
          state: 's-1',
        },
        response: ASSERTION,
      },
    ]);
    const departingLink = followLinkOnAttach.mock.calls.find(([link]) => link !== null)?.[0];
    expect(departingLink?.getAttribute('href')).toBe(REDIRECT_TO);
    expect(tree.container.textContent).toContain('Retour vers Claude');
  });

  it('shows a refused passkey as an alert and fetches a fresh challenge', async () => {
    startPasskeyLogin.mockResolvedValue(ASSERTION);
    const consent = serveConsent(() =>
      jsonResponse({ error: "La passkey n'a pas été reconnue." }, 401),
    );
    const tree = mount(consent.stub);
    await flushUntil(() => findButton(tree, 'Autoriser avec ma passkey') !== undefined);

    act(() => {
      findButton(tree, 'Autoriser avec ma passkey')?.click();
    });
    await flushUntil(() => tree.container.querySelector('[role="alert"]') !== null);

    expect(tree.container.querySelector('[role="alert"]')?.textContent).toBe('Passkey refusée');
    await flushUntil(() => consent.served.optionsCalls() === 2);
    expect(followLinkOnAttach).not.toHaveBeenCalledWith(expect.anything());
  });

  it('shows a cancelled passkey prompt as cancelled', async () => {
    startPasskeyLogin.mockRejectedValue(new Error('NotAllowedError'));
    const tree = mount(serveConsent(() => jsonResponse({ redirectTo: REDIRECT_TO })).stub);
    await flushUntil(() => findButton(tree, 'Autoriser avec ma passkey') !== undefined);

    act(() => {
      findButton(tree, 'Autoriser avec ma passkey')?.click();
    });
    await flushUntil(() => tree.container.querySelector('[role="alert"]') !== null);

    expect(tree.container.querySelector('[role="alert"]')?.textContent).toBe('Passkey annulée');
  });

  it('says the request is invalid when the server refuses it', async () => {
    const tree = mount(
      serveConsent(
        () => jsonResponse({ redirectTo: REDIRECT_TO }),
        () => jsonResponse({ error: "Demande d'autorisation invalide." }, 400),
      ).stub,
    );

    await flushUntil(() => tree.container.querySelector('[role="alert"]') !== null);

    expect(tree.container.querySelector('[role="alert"]')?.textContent).toBe(
      "Demande d'autorisation invalide",
    );
    expect(findButton(tree, 'Autoriser avec ma passkey')).toBeUndefined();
  });
});
