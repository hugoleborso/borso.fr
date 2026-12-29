// @vitest-environment jsdom
import { fireEvent } from '@testing-library/react';
import { act } from 'react';
import { MemoryRouter } from 'react-router-dom';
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
import { ActionSheet } from './ActionSheet';
import { PendingLearningsLink } from './PendingLearningsLink';
import { ProposalBoard } from './ProposalBoard';

// @FollowsBlueprint test-jsdom-gap-stub
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.open = false;
  };
});

interface StoredLearning {
  slug: string;
  category: string;
  status: string;
  title: string;
  priority: string;
  createdOn: string;
  expiresOn: string;
  why: string;
  draft: string;
  options: string[];
  decisions: string[];
  learning: { destination: string; branch: string; commit: string; diff: string };
}

function buildLearning(slug: string, status: string, title: string): StoredLearning {
  return {
    slug,
    category: 'apprentissage',
    status,
    title,
    priority: 'normale',
    createdOn: slug.slice(0, 10),
    expiresOn: '2026-01-01',
    why: '« la date de reprise est **encore** fausse »',
    draft: '',
    options: [],
    decisions: [],
    learning: {
      destination: 'controle',
      branch: 'apprendre/reprise',
      commit: '139ae83',
      diff: '--- a/scripts/reprise.py\n+++ b/scripts/reprise.py\n@@ -1 +1 @@\n-debut = 2025\n+debut = calculer_debut()',
    },
  };
}

const DECISION_PATH = /^\/api\/proposals\/([a-z0-9-]+)\/decision$/;
const decisionBodySchema = z.object({ decision: z.string(), comment: z.string().optional() });
const sentDecisions: { slug: string; decision: string; comment?: string }[] = [];

function serveLearnings(learnings: StoredLearning[], held?: Promise<unknown>): FetchStub {
  return stubFetch(async (request) => {
    const path = new URL(request.url).pathname;
    if (path === '/api/today') {
      return jsonResponse({
        pendingProposalCount: 0,
        pendingLearningCount: learnings.filter((learning) => learning.status === 'proposee').length,
        commitmentCounts: { owed: 0, awaited: 0 },
        readyDraftCount: 0,
        lastRuns: null,
      });
    }
    if (request.method === 'POST') await held;
    if (path === '/api/proposals') return jsonResponse(learnings);
    if (path === '/api/drafts') return jsonResponse({ items: [] });
    if (path === '/api/routine/runs') return jsonResponse([]);
    const slug = DECISION_PATH.exec(path)?.[1] ?? '';
    const learning = learnings.find((candidate) => candidate.slug === slug);
    if (learning === undefined) return jsonResponse({ error: 'Proposition introuvable.' }, 404);
    if (request.method === 'DELETE') {
      learning.status = 'proposee';
      return jsonResponse(learning);
    }
    const body = decisionBodySchema.parse(await request.json());
    sentDecisions.push({ slug, ...body });
    learning.status = body.decision;
    return jsonResponse(learning);
  });
}

function mountBoard(queryClient = createIsolatedQueryClient()): MountedTree {
  return mountWithClient(
    queryClient,
    <MemoryRouter initialEntries={['/learnings']}>
      <PendingLearningsLink />
      <ProposalBoard initialView="learnings" />
      <ActionSheet />
    </MemoryRouter>,
  );
}

function findButton(root: ParentNode, name: string): HTMLButtonElement | undefined {
  return [...root.querySelectorAll('button')].find(
    (button) => (button.getAttribute('aria-label') ?? button.textContent) === name,
  );
}

function click(button: HTMLButtonElement | undefined): void {
  act(() => {
    button?.click();
  });
}

function openedSheet(): HTMLDialogElement | null {
  return [...document.querySelectorAll('dialog')].at(-1) ?? null;
}

describe('« Apprentissages »', () => {
  let fetchStub: FetchStub | null = null;

  afterEach(() => {
    act(() => {
      dismissToast();
    });
    fetchStub?.restore();
    sentDecisions.splice(0);
  });

  it('lists the learnings to decide newest first, past their expiry, with destination, fix and plain words', async () => {
    fetchStub = serveLearnings([
      buildLearning('2026-12-10-appris-ancien', 'proposee', 'Ancien correctif'),
      buildLearning('2026-12-13-appris-reprise', 'proposee', 'Le scan calcule la reprise'),
      buildLearning('2026-12-11-appris-tranche', 'acceptee', 'Correctif tranché'),
      { ...buildLearning('2026-12-12-autre', 'proposee', 'Une proposition'), category: 'action' },
    ]);
    const tree = mountBoard();
    await flushUntil(() => tree.container.textContent.includes('Apprentissages\n2'));
    expect(findButton(tree.container, '1 tranché')?.textContent).toBe('1');
    const rows = [...tree.container.querySelectorAll('[data-proposal-list] > ul > li')];
    expect(rows.map((row) => row.textContent)).toEqual([
      expect.stringContaining('Le scan calcule la reprise'),
      expect.stringContaining('Ancien correctif'),
    ]);
    expect(rows[0]?.textContent).toContain('Contrôle');
    expect(rows[0]?.textContent).toContain('« la date de reprise est encore fausse »');
    expect(rows[0]?.textContent).toContain('→ Ajoute un contrôle à scripts/reprise.py');
    expect(tree.container.textContent).not.toContain('Une proposition');
    tree.unmount();
  });

  it('opens the diff and the branch on a tap, and accepts the learning with a comment', async () => {
    fetchStub = serveLearnings([
      buildLearning('2026-12-13-appris-reprise', 'proposee', 'Le scan calcule la reprise'),
    ]);
    const tree = mountBoard();
    await flushUntil(() => tree.container.textContent.includes('Apprentissages\n1'));
    click(findButton(tree.container, "Ouvrir l'apprentissage : Le scan calcule la reprise"));
    const sheet = openedSheet();
    expect(sheet?.textContent).toContain('Accepter fusionne la branche dans main.');
    expect(sheet?.textContent).toContain('Refuser supprime la branche.');
    expect(sheet?.textContent).toContain('« la date de reprise est encore fausse »');
    expect(sheet?.querySelector('[data-learning-diff]')).toBeNull();
    expect(sheet?.querySelector('.h-\\[85dvh\\]')).not.toBeNull();
    click(findButton(sheet ?? document, 'Diff'));
    const diff = sheet?.querySelector('[data-learning-diff]');
    expect(diff?.textContent).toContain('scripts/reprise.py');
    expect(diff?.querySelector('.diff-code-delete')?.textContent).toBe('debut = 2025');
    expect(diff?.querySelector('.diff-code-insert')?.textContent).toBe('debut = calculer_debut()');
    expect(sheet?.textContent).toContain('apprendre/reprise · 139ae83');
    click(findButton(sheet ?? document, 'Commenter'));
    expect(sheet?.querySelector('[data-learning-diff]')).toBeNull();
    const comment = sheet?.querySelector('textarea');
    if (comment === null || comment === undefined) throw new Error('no comment field');
    fireEvent.change(comment, { target: { value: 'garde le test' } });
    click(findButton(sheet ?? document, 'Accepter'));
    await flushUntil(() => sentDecisions.length === 1);
    expect(sentDecisions).toEqual([
      { slug: '2026-12-13-appris-reprise', decision: 'acceptee', comment: 'garde le test' },
    ]);
    await flushUntil(() => tree.container.textContent.includes('Apprentissages\n0'));
    expect(openedSheet()).toBeNull();
    expect(tree.container.textContent).toContain('Rien à trancher.');
    tree.unmount();
  });

  it('shows a decided learning with its status, and cancels its decision from the sheet', async () => {
    fetchStub = serveLearnings([
      {
        ...buildLearning('2026-12-11-appris-tranche', 'refusee', 'Correctif tranché'),
        decisions: ['2026-12-12 09:00 : refusée'],
      },
    ]);
    const tree = mountBoard();
    await flushUntil(() => findButton(tree.container, '1 tranché') !== undefined);
    click(findButton(tree.container, '1 tranché'));
    expect(openedSheet()?.querySelector('li')?.textContent).toContain('Refusée');
    const decidedRow = findButton(tree.container, "Ouvrir l'apprentissage : Correctif tranché");
    if (decidedRow === undefined) throw new Error('no decided row');
    fireEvent.pointerDown(decidedRow, { button: 0, clientX: 10, clientY: 10 });
    await flushUntil(() => document.querySelectorAll('dialog').length === 2);
    fireEvent.pointerUp(decidedRow);
    fireEvent.click(decidedRow);
    expect(
      [...(openedSheet()?.querySelectorAll('a, button') ?? [])].map(
        (control) => control.textContent,
      ),
    ).toEqual(expect.arrayContaining(['Discuter', 'Ouvrir']));
    click(findButton(document, 'Ouvrir'));
    expect(openedSheet()?.textContent).toContain('2026-12-12 09:00 : refusée');
    expect(openedSheet()?.textContent).toContain('Refusée');
    expect(openedSheet()?.textContent).not.toContain('Accepter fusionne');
    click(findButton(openedSheet() ?? document, 'Revenir sur ma décision'));
    await flushUntil(() => tree.container.textContent.includes('Apprentissages\n1'));
    expect(openedSheet()).toBeNull();
    expect(findButton(tree.container, '1 tranché')).toBeUndefined();
    tree.unmount();
  });

  it('offers « Discuter », accept and refuse on a long press, and refuses from the sheet', async () => {
    fetchStub = serveLearnings([
      buildLearning('2026-12-13-appris-reprise', 'proposee', 'Le scan calcule la reprise'),
    ]);
    const tree = mountBoard();
    await flushUntil(() => tree.container.textContent.includes('Apprentissages\n1'));
    const row = findButton(tree.container, "Ouvrir l'apprentissage : Le scan calcule la reprise");
    if (row === undefined) throw new Error('no row');
    fireEvent.pointerDown(row, { button: 0, clientX: 10, clientY: 10 });
    await flushUntil(() => document.querySelector('dialog') !== null);
    fireEvent.pointerUp(row);
    fireEvent.click(row);
    const labels = [...document.querySelectorAll('dialog a, dialog button')].map(
      (control) => control.textContent,
    );
    expect(labels).toEqual(expect.arrayContaining(['Discuter', 'Accepter', 'Refuser', 'Ouvrir']));
    expect(document.querySelectorAll('dialog')).toHaveLength(1);
    click(findButton(document, 'Refuser'));
    await flushUntil(() => sentDecisions.length === 1);
    expect(sentDecisions).toEqual([{ slug: '2026-12-13-appris-reprise', decision: 'refusee' }]);
    tree.unmount();
  });

  it('holds the sheet of the learning being decided, and leaves the sheet of another one free', async () => {
    const releasers: ((value: undefined) => void)[] = [];
    const held = new Promise((resolve) => {
      releasers.push(resolve);
    });
    fetchStub = serveLearnings(
      [
        buildLearning('2026-12-13-appris-reprise', 'proposee', 'Le scan calcule la reprise'),
        buildLearning('2026-12-12-appris-lieu', 'proposee', 'Lire le lieu'),
      ],
      held,
    );
    const queryClient = createIsolatedQueryClient();
    const tree = mountBoard(queryClient);
    const openSheetOf = (title: string): HTMLDialogElement | null => {
      click(findButton(tree.container, `Ouvrir l'apprentissage : ${title}`));
      return openedSheet();
    };
    await flushUntil(() => tree.container.textContent.includes('Apprentissages\n2'));
    click(findButton(openSheetOf('Le scan calcule la reprise') ?? document, 'Accepter'));
    await flushUntil(() => tree.container.textContent.includes('Apprentissages\n1'));
    const isAcceptHeld = (title: string) =>
      findButton(openSheetOf(title) ?? document, 'Accepter')?.disabled;
    expect(isAcceptHeld('Lire le lieu')).toBe(false);
    await act(async () => {
      await queryClient.invalidateQueries({ queryKey: proposalKeys.list() });
    });
    await flushUntil(() => tree.container.textContent.includes('Apprentissages\n2'));
    expect(isAcceptHeld('Le scan calcule la reprise')).toBe(true);
    for (const release of releasers) release(undefined);
    await flushUntil(() => sentDecisions.length === 1);
    tree.unmount();
  });

  it('lowers the count of « Jour » as soon as a learning is decided, before the answer', async () => {
    const releasers: ((value: undefined) => void)[] = [];
    const held = new Promise((resolve) => {
      releasers.push(resolve);
    });
    fetchStub = serveLearnings(
      [
        buildLearning('2026-12-13-appris-reprise', 'proposee', 'Le scan calcule la reprise'),
        buildLearning('2026-12-12-appris-lieu', 'proposee', 'Lire le lieu'),
      ],
      held,
    );
    const tree = mountBoard();
    await flushUntil(() => tree.container.textContent.includes('2 apprentissages à trancher'));
    click(findButton(tree.container, "Ouvrir l'apprentissage : Le scan calcule la reprise"));
    click(findButton(openedSheet() ?? document, 'Accepter'));
    await flushUntil(() => tree.container.textContent.includes('1 apprentissage à trancher'));
    expect(sentDecisions).toEqual([]);
    for (const release of releasers) release(undefined);
    await flushUntil(() => sentDecisions.length === 1);
    tree.unmount();
  });
});
