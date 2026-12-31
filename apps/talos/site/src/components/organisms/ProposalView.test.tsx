// @vitest-environment jsdom
import { act } from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import '../../i18n/i18n.setup';
import { App } from '../../App';
import {
  createIsolatedQueryClient,
  type FetchStub,
  flushUntil,
  jsonResponse,
  type MountedTree,
  mountWithClient,
  stubFetch,
} from '../../lib/queries/queries.test-utils';
import { proposalKeys } from '../../lib/queries/proposals.queries';
import { dismissToast } from '../../lib/toast.hook';

// @FollowsBlueprint test-jsdom-gap-stub
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.open = false;
  };
});

const DONE_SLUG = '2026-11-11-faits';
const LEARNED_SLUG = '2026-11-11-appris-relances-le-lundi';
const DONE_DRAFT = '- Envoyer le devis à Acme\n- Rappeler le plombier\n- Réserver la salle';
const LEARNED_DRAFT = '```diff\n- Relancer le vendredi\n+ Relancer le lundi matin\n```';

const DECIDED_SLUG = '2026-11-09-salle';
const EXPIRED_SLUG = '2026-11-01-vieille';
const CHOICE_SLUG = '2026-11-11-course';

function buildProposal(slug: string, title: string, draft: string, options: string[] = []) {
  return {
    slug,
    category: 'action',
    status: 'proposee',
    title,
    priority: 'normale',
    createdOn: '2026-11-11',
    why: 'Trois engagements semblent tenus :\n\n- le devis est parti\n- le plombier a rappelé',
    draft,
    options,
    decisions: [],
  };
}

const DECISION_PATH = /^\/api\/proposals\/([a-z0-9-]+)\/decision$/;
const decisionBodySchema = z.object({ decision: z.string() });

function serveApp(): FetchStub {
  const proposals = [
    buildProposal(DONE_SLUG, 'Déjà faits ?', DONE_DRAFT),
    buildProposal(LEARNED_SLUG, 'Relancer le lundi', LEARNED_DRAFT),
    {
      ...buildProposal(DECIDED_SLUG, 'Réserver la salle', 'Un message.'),
      status: 'refusee',
      decisions: ['2026-11-10 09:30 : refusée — pas cette semaine'],
    },
    { ...buildProposal(EXPIRED_SLUG, 'Vieille idée', 'Un message.'), expiresOn: '2026-11-02' },
    {
      ...buildProposal(CHOICE_SLUG, 'Caler la course', 'Une heure de course.', [
        'mardi',
        'jeudi',
        'pas cette semaine',
      ]),
    },
  ];
  return stubFetch(async (request) => {
    const path = new URL(request.url).pathname;
    if (path === '/api/session') return jsonResponse({ signedIn: true, registered: true });
    if (path === '/api/proposals') return jsonResponse(proposals);
    const slug = DECISION_PATH.exec(path)?.[1];
    const proposal = proposals.find((candidate) => candidate.slug === slug);
    if (proposal === undefined) return jsonResponse({ error: 'non' }, 500);
    proposal.status = decisionBodySchema.parse(await request.json()).decision;
    return jsonResponse(proposal);
  });
}

function findButton(tree: MountedTree, text: string): HTMLButtonElement | undefined {
  return [...tree.container.querySelectorAll('button')].find(
    (button) => button.textContent === text,
  );
}

function openLink(path: string, queryClient = createIsolatedQueryClient()): MountedTree {
  window.history.replaceState(null, '', path);
  return mountWithClient(queryClient, <App />);
}

function readViewer(): string | undefined {
  return document.querySelector('dialog[open]')?.textContent;
}

describe('the direct link to a proposal card', () => {
  let fetchStub: FetchStub | null = null;

  afterEach(() => {
    act(() => {
      dismissToast();
    });
    fetchStub?.restore();
    vi.restoreAllMocks();
    window.history.replaceState(null, '', '/');
  });

  it('opens the one card with its decision buttons, and one tap decides it', async () => {
    fetchStub = serveApp();
    const tree = openLink(`/proposals/${DONE_SLUG}`);
    await flushUntil(() => findButton(tree, 'Accepter') !== undefined);
    expect(window.location.pathname).toBe(`/proposals/${DONE_SLUG}`);
    expect([...tree.container.querySelectorAll('h2')].map((title) => title.textContent)).toEqual([
      'Déjà faits ?',
    ]);
    expect(findButton(tree, 'Refuser')).toBeDefined();
    expect(tree.container.querySelector('button[aria-label="Commenter"]')).not.toBeNull();
    expect(findButton(tree, 'Refuser')?.closest('[data-bottom-buttons]')).not.toBeNull();
    act(() => {
      findButton(tree, 'Accepter')?.click();
    });
    await flushUntil(() => findButton(tree, 'Revenir sur ma décision') !== undefined);
    expect(findButton(tree, 'Accepter')).toBeUndefined();
    expect(
      fetchStub.calls.map((request) => `${request.method} ${new URL(request.url).pathname}`),
    ).toContain(`POST /api/proposals/${DONE_SLUG}/decision`);
    tree.unmount();
  });

  it('opens a card that offers choices with one button per option, and no Accept', async () => {
    fetchStub = serveApp();
    const tree = openLink(`/proposals/${CHOICE_SLUG}`);
    await flushUntil(() => findButton(tree, 'Choix') !== undefined);
    act(() => {
      findButton(tree, 'Choix')?.click();
    });
    expect(findButton(tree, 'mardi')).toBeDefined();
    expect(findButton(tree, 'jeudi')).toBeDefined();
    expect(findButton(tree, 'pas cette semaine')).toBeDefined();
    expect(findButton(tree, 'Refuser')).toBeDefined();
    expect(findButton(tree, 'Accepter')).toBeUndefined();
    tree.unmount();
  });

  it('shows the commitments of a grouped proposal one per line, and its reason as a list', async () => {
    fetchStub = serveApp();
    const tree = openLink(`/proposals/${DONE_SLUG}`);
    await flushUntil(() => findButton(tree, 'Brouillon') !== undefined);
    expect(
      [...tree.container.querySelectorAll('li')].map((item) => item.textContent.trim()),
    ).toEqual(expect.arrayContaining(['le devis est parti', 'le plombier a rappelé']));
    expect(tree.container.querySelector('pre')).toBeNull();
    act(() => {
      findButton(tree, 'Brouillon')?.click();
    });
    expect(tree.container.querySelector('pre')?.textContent).toBe(DONE_DRAFT);
    tree.unmount();
  });

  it('opens a reason and a draft longer than the screen in the viewer on a tap', async () => {
    vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(500);
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(200);
    fetchStub = serveApp();
    const tree = openLink(`/proposals/${DONE_SLUG}`);
    await flushUntil(() => findButton(tree, 'Brouillon') !== undefined);
    act(() => {
      tree.container.querySelector('li')?.click();
    });
    expect(readViewer()).toContain('le plombier a rappelé');
    act(() => {
      document.querySelector<HTMLButtonElement>('dialog [aria-label="Fermer"]')?.click();
    });
    act(() => {
      findButton(tree, 'Brouillon')?.click();
    });
    act(() => {
      tree.container.querySelector('pre')?.click();
    });
    expect(readViewer()).toContain(DONE_DRAFT);
    tree.unmount();
  });

  it('shows the diff of a lesson to validate in a preformatted block, line by line', async () => {
    fetchStub = serveApp();
    const tree = openLink(`/proposals/${LEARNED_SLUG}`);
    await flushUntil(() => findButton(tree, 'Brouillon') !== undefined);
    act(() => {
      findButton(tree, 'Brouillon')?.click();
    });
    expect(tree.container.querySelector('pre')?.textContent.split('\n')).toEqual(
      expect.arrayContaining(['- Relancer le vendredi', '+ Relancer le lundi matin']),
    );
    tree.unmount();
  });

  it('shows the status and the decision lines of a decided proposal, with the way back', async () => {
    fetchStub = serveApp();
    const tree = openLink(`/proposals/${DECIDED_SLUG}`);
    await flushUntil(() => findButton(tree, 'Revenir sur ma décision') !== undefined);
    const row = tree.container.querySelector('li');
    expect(row?.textContent).toContain('Réserver la salle');
    expect(row?.textContent).toContain('Refusée');
    expect(row?.textContent).toContain('2026-11-10 09:30 : refusée — pas cette semaine');
    expect(findButton(tree, 'Accepter')).toBeUndefined();
    tree.unmount();
  });

  it('shows an expired proposal as expired, with nothing left to decide or take back', async () => {
    fetchStub = serveApp();
    const tree = openLink(`/proposals/${EXPIRED_SLUG}`);
    await flushUntil(() => tree.container.textContent.includes('Vieille idée'));
    expect(tree.container.textContent).toContain('Expirée');
    expect(findButton(tree, 'Accepter')).toBeUndefined();
    expect(findButton(tree, 'Refuser')).toBeUndefined();
    expect(findButton(tree, 'Revenir sur ma décision')).toBeUndefined();
    tree.unmount();
  });

  it.each([
    [DONE_SLUG, true],
    [LEARNED_SLUG, false],
  ])('opened again on %s while one is being decided, holds its buttons: %s', async (slug, held) => {
    fetchStub = serveApp();
    const queryClient = createIsolatedQueryClient();
    const decision = queryClient
      .getMutationCache()
      .build<unknown, Error, { readonly slug: string }, unknown>(queryClient, {
        mutationKey: proposalKeys.decision(),
        mutationFn: async () => await new Promise(() => undefined),
      });
    void decision.execute({ slug: DONE_SLUG });
    const tree = openLink(`/proposals/${slug}`, queryClient);
    await flushUntil(() => findButton(tree, 'Accepter') !== undefined);
    expect(findButton(tree, 'Accepter')?.disabled).toBe(held);
    tree.unmount();
  });

  it('says so when the link names no proposal', async () => {
    fetchStub = serveApp();
    const tree = openLink('/proposals/2026-01-01-inconnue');
    await flushUntil(() => tree.container.textContent.includes('Proposition introuvable'));
    expect(findButton(tree, 'Accepter')).toBeUndefined();
    tree.unmount();
  });
});
