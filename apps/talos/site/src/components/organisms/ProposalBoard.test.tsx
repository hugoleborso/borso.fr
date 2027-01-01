// @vitest-environment jsdom
import { fireEvent } from '@testing-library/react';
import { act } from 'react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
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
import { proposalKeys } from '../../lib/queries/proposals.queries';
import { dismissToast } from '../../lib/toast.hook';
import { ProposalBoard } from './ProposalBoard';
import { ToastViewport } from './ToastViewport';

// @FollowsBlueprint test-jsdom-gap-stub
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.open = false;
  };
});

interface StoredProposal {
  slug: string;
  category: string;
  status: string;
  title: string;
  priority: string;
  createdOn: string;
  why: string;
  draft: string;
  options: string[];
  decisions: string[];
  expiresOn?: string;
}

interface StoredDraft {
  slug: string;
  channel: string;
  recipients: { name: string }[];
  subject?: string;
  status: string;
  createdOn: string;
  body: string;
}

function buildProposal(slug: string, status: string, title: string): StoredProposal {
  return {
    slug,
    category: 'action',
    status,
    title,
    priority: 'normale',
    createdOn: '2026-10-04',
    why: 'Parce que **Alice Martin** attend.',
    draft: 'Un message.',
    options: [],
    decisions: [],
  };
}

function buildDraft(slug: string, status: string, createdOn: string): StoredDraft {
  return {
    slug,
    channel: 'gmail',
    recipients: [{ name: 'Alice Martin' }],
    subject: `Objet ${slug}`,
    status,
    createdOn,
    body: 'Bonjour Alice,\n\nVoici le point Atlas.',
  };
}

const DECISION_PATH = /^\/api\/proposals\/([a-z0-9-]+)\/decision$/;
const DRAFT_PATH = /^\/api\/drafts\/([a-z0-9-]+)$/;
const decisionBodySchema = z.object({ decision: z.string(), option: z.string().optional() });

interface Board {
  readonly proposals: StoredProposal[];
  readonly drafts: StoredDraft[];
  readonly failing?: ReadonlySet<string>;
  readonly held?: ReadonlyMap<string, Promise<undefined>>;
}

const sentDecisions: z.infer<typeof decisionBodySchema>[] = [];

function serveBoard(board: Board): FetchStub {
  return stubFetch(async (request) => {
    const path = new URL(request.url).pathname;
    await board.held?.get(`${request.method} ${path}`);
    if (board.failing?.has(`${request.method} ${path}`) === true) {
      return jsonResponse({ error: 'Panne.' }, 500);
    }
    if (path === '/api/proposals') return jsonResponse(board.proposals);
    if (path === '/api/drafts') return jsonResponse({ items: board.drafts });
    const draftSlug = DRAFT_PATH.exec(path)?.[1];
    if (draftSlug !== undefined && request.method === 'DELETE') {
      const index = board.drafts.findIndex((draft) => draft.slug === draftSlug);
      board.drafts.splice(index, 1);
      return jsonResponse({ ok: true });
    }
    const slug = DECISION_PATH.exec(path)?.[1];
    const proposal = board.proposals.find((candidate) => candidate.slug === slug);
    if (proposal === undefined) return jsonResponse({ error: 'Proposition introuvable.' }, 404);
    if (request.method === 'DELETE') {
      proposal.status = 'proposee';
      return jsonResponse(proposal);
    }
    const body = decisionBodySchema.parse(await request.json());
    sentDecisions.push(body);
    proposal.status = body.decision;
    return jsonResponse(proposal);
  });
}

interface HeldResponse {
  readonly promise: Promise<undefined>;
  readonly release: () => void;
}

function holdResponse(): HeldResponse {
  const releasers: (() => void)[] = [];
  const promise = new Promise<undefined>((resolve) => {
    releasers.push(() => {
      resolve(undefined);
    });
  });
  return {
    promise,
    release: () => {
      for (const release of releasers) release();
    },
  };
}

function findButton(tree: MountedTree, name: string): HTMLButtonElement | undefined {
  return [...tree.container.querySelectorAll('button')].find(
    (button) => (button.getAttribute('aria-label') ?? button.textContent) === name,
  );
}

function ShownPath(): React.JSX.Element {
  return <output data-path="">{useLocation().pathname}</output>;
}

function mountBoard(queryClient = createIsolatedQueryClient()): MountedTree {
  return mountWithClient(
    queryClient,
    <MemoryRouter initialEntries={['/proposals']}>
      <Routes>
        <Route path="/proposals" element={<ProposalBoard />} />
        <Route path="*" element={null} />
      </Routes>
      <ShownPath />
      <ToastViewport />
    </MemoryRouter>,
  );
}

function readPath(tree: MountedTree): string {
  return tree.container.querySelector('[data-path]')?.textContent ?? '';
}

function swipeLeft(card: HTMLElement, distance: number): void {
  fireEvent.pointerDown(card, { button: 0, clientX: 300, clientY: 100 });
  fireEvent.pointerMove(card, { clientX: 300 - distance, clientY: 100 });
  fireEvent.pointerUp(card);
  fireEvent.click(card);
}

describe('« Talos propose », the proposals', () => {
  let fetchStub: FetchStub | null = null;

  afterEach(() => {
    act(() => {
      dismissToast();
    });
    fetchStub?.restore();
    sentDecisions.splice(0);
  });

  it('counts both lists in the toggle, and shows each card with its label line and its plain reason', async () => {
    fetchStub = serveBoard({
      proposals: [
        buildProposal('2026-10-04-cv', 'proposee', 'Envoyer le CV'),
        {
          ...buildProposal('2026-10-04-appris-relances', 'proposee', 'Relancer plus tôt'),
          category: 'construction',
        },
      ],
      drafts: [buildDraft('relance-atlas', 'pret', '2026-10-03')],
    });
    const tree = mountBoard();
    await flushUntil(() => tree.container.textContent.includes('Propositions\n2'));
    expect(tree.container.textContent).toContain('Brouillons\n1');
    expect(tree.container.textContent).toContain('Talos propose');
    expect(tree.container.textContent).toContain('Apprentissage');
    expect(tree.container.textContent).toContain('Parce que Alice Martin attend.');
    expect(tree.container.textContent).toContain('Tap : accepter · glisser à gauche : refuser');
    tree.unmount();
  });

  it('accepts a card without options on a tap, takes it off the list, and undoes it from the toast', async () => {
    fetchStub = serveBoard({
      proposals: [buildProposal('2026-10-04-cv', 'proposee', 'Envoyer le CV')],
      drafts: [],
    });
    const tree = mountBoard();
    await flushUntil(() => findButton(tree, 'Accepter : Envoyer le CV') !== undefined);
    act(() => {
      findButton(tree, 'Accepter : Envoyer le CV')?.click();
    });
    await flushUntil(() => tree.container.textContent.includes('Acceptée : Envoyer le CV'));
    expect(sentDecisions).toEqual([{ decision: 'acceptee' }]);
    expect(findButton(tree, 'Accepter : Envoyer le CV')).toBeUndefined();
    expect(tree.container.textContent).toContain('Propositions\n0');
    expect(tree.container.querySelector('[data-proposal-list] p')?.textContent).toBe(
      'Rien à décider',
    );
    act(() => {
      findButton(tree, 'Annuler')?.click();
    });
    await flushUntil(() => findButton(tree, 'Accepter : Envoyer le CV') !== undefined);
    expect(fetchStub.calls.map((request) => request.method)).toContain('DELETE');
    tree.unmount();
  });

  it("accepts a second card tapped while the first card's decision is still writing", async () => {
    const firstDecision = holdResponse();
    fetchStub = serveBoard({
      proposals: [
        buildProposal('2026-10-04-cv', 'proposee', 'Envoyer le CV'),
        buildProposal('2026-10-04-salle', 'proposee', 'Réserver la salle'),
      ],
      drafts: [],
      held: new Map([['POST /api/proposals/2026-10-04-cv/decision', firstDecision.promise]]),
    });
    const tree = mountBoard();
    await flushUntil(() => findButton(tree, 'Accepter : Réserver la salle') !== undefined);
    act(() => {
      findButton(tree, 'Accepter : Envoyer le CV')?.click();
    });
    await flushUntil(() => findButton(tree, 'Accepter : Envoyer le CV') === undefined);
    act(() => {
      findButton(tree, 'Accepter : Réserver la salle')?.click();
    });
    firstDecision.release();
    await flushUntil(() => sentDecisions.length === 2);
    const decisionPaths = fetchStub.calls
      .filter((request) => request.method === 'POST')
      .map((request) => new URL(request.url).pathname);
    expect(decisionPaths).toEqual([
      '/api/proposals/2026-10-04-cv/decision',
      '/api/proposals/2026-10-04-salle/decision',
    ]);
    tree.unmount();
  });

  it('holds each card until its own decision is answered, whatever was decided after it', async () => {
    const answers = holdResponse();
    fetchStub = serveBoard({
      proposals: [
        buildProposal('2026-10-04-cv', 'proposee', 'Envoyer le CV'),
        buildProposal('2026-10-04-salle', 'proposee', 'Réserver la salle'),
        buildProposal('2026-10-04-train', 'proposee', 'Prendre le train'),
      ],
      drafts: [],
      held: new Map([['POST /api/proposals/2026-10-04-cv/decision', answers.promise]]),
    });
    const queryClient = createIsolatedQueryClient();
    const tree = mountBoard(queryClient);
    const titles = ['Envoyer le CV', 'Réserver la salle', 'Prendre le train'];
    const readHeld = () =>
      titles.map((title) => findButton(tree, `Accepter : ${title}`)?.getAttribute('aria-disabled'));
    await flushUntil(() => readHeld().every((held) => held === 'false'));
    for (const title of titles.slice(0, 2)) {
      act(() => {
        findButton(tree, `Accepter : ${title}`)?.click();
      });
      await flushUntil(() => findButton(tree, `Accepter : ${title}`) === undefined);
    }
    await act(async () => {
      await queryClient.invalidateQueries({ queryKey: proposalKeys.list() });
    });
    await flushUntil(() => readHeld().every((held) => held !== undefined));
    expect(readHeld()).toEqual(['true', 'true', 'false']);
    answers.release();
    await flushUntil(() => sentDecisions.length === 2);
    tree.unmount();
  });

  it('opens the full card of a proposal with options on a tap, deciding nothing', async () => {
    fetchStub = serveBoard({
      proposals: [
        {
          ...buildProposal('2026-10-04-course', 'proposee', 'Caler la course'),
          options: ['mardi', 'jeudi', 'pas cette semaine'],
        },
      ],
      drafts: [],
    });
    const tree = mountBoard();
    await flushUntil(() => findButton(tree, 'Ouvrir : Caler la course') !== undefined);
    expect(tree.container.textContent).toContain('Action · 3 choix');
    act(() => {
      findButton(tree, 'Ouvrir : Caler la course')?.click();
    });
    await flushUntil(() => readPath(tree) === '/proposals/2026-10-04-course');
    expect(sentDecisions).toEqual([]);
    tree.unmount();
  });

  it('refuses a card swiped left past the threshold, and decides nothing on a shorter swipe', async () => {
    fetchStub = serveBoard({
      proposals: [
        {
          ...buildProposal('2026-10-04-course', 'proposee', 'Caler la course'),
          options: ['mardi', 'jeudi'],
        },
      ],
      drafts: [],
    });
    const tree = mountBoard();
    await flushUntil(() => findButton(tree, 'Ouvrir : Caler la course') !== undefined);
    const card = findButton(tree, 'Ouvrir : Caler la course');
    if (card === undefined) throw new Error('no card');
    swipeLeft(card, 40);
    expect(readPath(tree)).toBe('/proposals');
    swipeLeft(card, 100);
    await flushUntil(() => tree.container.textContent.includes('Refusée : Caler la course'));
    expect(sentDecisions).toEqual([{ decision: 'refusee' }]);
    tree.unmount();
  });

  it('opens expired and decided proposals in one history sheet, and reopens a decided one from it', async () => {
    fetchStub = serveBoard({
      proposals: [
        buildProposal('2026-10-03-salle', 'refusee', 'Réserver la salle'),
        {
          ...buildProposal('2026-09-01-vieux', 'proposee', 'Vieux sujet'),
          expiresOn: '2026-09-02',
        },
      ],
      drafts: [],
    });
    const tree = mountBoard();
    await flushUntil(() => findButton(tree, 'Historique (2)') !== undefined);
    expect(tree.container.textContent).not.toContain('Vieux sujet');
    act(() => {
      findButton(tree, 'Historique (2)')?.click();
    });
    const rows = [...tree.container.querySelectorAll('dialog li')].map((row) => row.textContent);
    expect(rows).toEqual([
      expect.stringMatching(/Réserver la salle.*Refusée|Refusée.*Réserver la salle/),
      expect.stringMatching(/Vieux sujet.*Expirée|Expirée.*Vieux sujet/),
    ]);
    act(() => {
      findButton(tree, 'Revenir sur ma décision')?.click();
    });
    await flushUntil(() => findButton(tree, 'Accepter : Réserver la salle') !== undefined);
    expect(tree.container.querySelector('dialog')).toBeNull();
    expect(findButton(tree, 'Historique (1)')).toBeDefined();
    tree.unmount();
  });

  it.each([
    ['taken back', proposalKeys.cancellation()],
    ['recorded', proposalKeys.decision()],
  ])('holds in the history the decision being %s alone', async (_, mutationKey) => {
    fetchStub = serveBoard({
      proposals: [
        buildProposal('2026-10-03-salle', 'refusee', 'Réserver la salle'),
        buildProposal('2026-10-04-train', 'refusee', 'Prendre le train'),
      ],
      drafts: [],
    });
    const queryClient = createIsolatedQueryClient();
    const write = queryClient
      .getMutationCache()
      .build<unknown, Error, { readonly slug: string }, unknown>(queryClient, {
        mutationKey,
        mutationFn: async () => await new Promise(() => undefined),
      });
    void write.execute({ slug: '2026-10-03-salle' });
    const tree = mountBoard(queryClient);
    await flushUntil(() => findButton(tree, 'Historique (2)') !== undefined);
    act(() => {
      findButton(tree, 'Historique (2)')?.click();
    });
    const heldTitles = [...tree.container.querySelectorAll('dialog li')]
      .filter((row) => row.querySelector('button:disabled') !== null)
      .map((row) => row.textContent);
    expect(heldTitles).toEqual([expect.stringContaining('Réserver la salle')]);
    tree.unmount();
  });

  it('keeps the drafts count when the proposals cannot be read', async () => {
    fetchStub = serveBoard({
      proposals: [],
      drafts: [buildDraft('relance-atlas', 'pret', '2026-10-03')],
      failing: new Set(['GET /api/proposals']),
    });
    const tree = mountBoard();
    await flushUntil(() => tree.container.textContent.includes('Réessayer'));
    await flushUntil(() => tree.container.textContent.includes('Brouillons\n1'));
    expect(tree.container.textContent).not.toContain('Propositions ·');
    tree.unmount();
  });
});

describe('« Talos propose », the ready drafts', () => {
  let fetchStub: FetchStub | null = null;

  afterEach(() => {
    act(() => {
      dismissToast();
    });
    fetchStub?.restore();
  });

  async function openDrafts(board: Board): Promise<MountedTree> {
    fetchStub = serveBoard(board);
    const tree = mountBoard();
    await flushUntil(() => findButton(tree, 'Brouillons\n2') !== undefined);
    act(() => {
      findButton(tree, 'Brouillons\n2')?.click();
    });
    await flushUntil(() => tree.container.textContent.includes('Objet neuf'));
    return tree;
  }

  it('lists the ready drafts newest first, each opening its draft, and deletes one after its confirmation only', async () => {
    const tree = await openDrafts({
      proposals: [],
      drafts: [
        buildDraft('ancien', 'pret', '2026-10-01'),
        buildDraft('neuf', 'pret', '2026-10-05'),
        buildDraft('parti', 'envoye', '2026-10-06'),
      ],
    });
    const subjects = [...tree.container.querySelectorAll('li p.text-ink')].map(
      (line) => line.textContent,
    );
    expect(subjects).toEqual(['Objet neuf', 'Objet ancien']);
    expect(tree.container.textContent).toContain('Gmail · Alice Martin');
    expect(tree.container.querySelector('a[href="/drafts/neuf"]')).not.toBeNull();
    const firstDelete = (): HTMLButtonElement | undefined => findButton(tree, 'Supprimer');
    act(() => {
      firstDelete()?.click();
    });
    expect(tree.container.textContent).toContain(
      'Supprimer ici ? Le brouillon Gmail ou Slack reste.',
    );
    act(() => {
      findButton(tree, 'Annuler')?.click();
    });
    expect(tree.container.textContent).not.toContain('Supprimer ici ?');
    act(() => {
      firstDelete()?.click();
    });
    act(() => {
      findButton(tree, 'Supprimer')?.click();
    });
    await flushUntil(() => tree.container.textContent.includes('Brouillon supprimé'));
    expect(tree.container.textContent).not.toContain('Objet neuf');
    expect(tree.container.textContent).toContain('Brouillons\n1');
    const deletions = fetchStub?.calls.filter((request) => request.method === 'DELETE') ?? [];
    expect(deletions.map((request) => new URL(request.url).pathname)).toEqual(['/api/drafts/neuf']);
    expect(findButton(tree, 'Annuler')).toBeUndefined();
    tree.unmount();
  });

  it('offers no history over the drafts, even with a decided proposal', async () => {
    const tree = await openDrafts({
      proposals: [buildProposal('2026-10-03-salle', 'refusee', 'Réserver la salle')],
      drafts: [
        buildDraft('ancien', 'pret', '2026-10-01'),
        buildDraft('neuf', 'pret', '2026-10-05'),
      ],
    });
    await flushUntil(() => findButton(tree, 'Propositions\n0') !== undefined);
    expect(findButton(tree, 'Historique (1)')).toBeUndefined();
    act(() => {
      findButton(tree, 'Propositions\n0')?.click();
    });
    expect(findButton(tree, 'Historique (1)')).toBeDefined();
    tree.unmount();
  });

  it('brings the draft back and says the error when the deletion fails', async () => {
    const tree = await openDrafts({
      proposals: [],
      drafts: [
        buildDraft('ancien', 'pret', '2026-10-01'),
        buildDraft('neuf', 'pret', '2026-10-05'),
      ],
      failing: new Set(['DELETE /api/drafts/neuf']),
    });
    act(() => {
      findButton(tree, 'Supprimer')?.click();
    });
    act(() => {
      findButton(tree, 'Supprimer')?.click();
    });
    await flushUntil(() => tree.container.textContent.includes('Panne.'));
    expect(tree.container.textContent).toContain('Objet neuf');
    expect(tree.container.textContent).toContain('Brouillons\n2');
    tree.unmount();
  });

  it('says so when no draft is ready', async () => {
    fetchStub = serveBoard({
      proposals: [],
      drafts: [buildDraft('parti', 'envoye', '2026-10-06')],
    });
    const tree = mountBoard();
    await flushUntil(() => findButton(tree, 'Brouillons\n0') !== undefined);
    act(() => {
      findButton(tree, 'Brouillons\n0')?.click();
    });
    expect(tree.container.textContent).toContain('Aucun brouillon prêt');
    tree.unmount();
  });
});
