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
import { dismissToast } from '../../lib/toast.hook';
import { LearningBoard } from './LearningBoard';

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
      diff: '-debut = 2025\n+debut = calculer_debut()',
    },
  };
}

const DECISION_PATH = /^\/api\/proposals\/([a-z0-9-]+)\/decision$/;
const decisionBodySchema = z.object({ decision: z.string(), comment: z.string().optional() });
const sentDecisions: { slug: string; decision: string; comment?: string }[] = [];

function serveLearnings(learnings: StoredLearning[]): FetchStub {
  return stubFetch(async (request) => {
    const path = new URL(request.url).pathname;
    if (path === '/api/proposals') return jsonResponse(learnings);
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

function mountBoard(): MountedTree {
  return mountWithClient(
    createIsolatedQueryClient(),
    <MemoryRouter initialEntries={['/learnings']}>
      <LearningBoard />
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
  return document.querySelector('dialog');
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
    await flushUntil(() => tree.container.textContent.includes('À trancher · 2'));
    expect(tree.container.textContent).toContain('Tranchés · 1');
    const rows = [...tree.container.querySelectorAll('[data-learning-list] li')];
    expect(rows.map((row) => row.textContent)).toEqual([
      expect.stringContaining('Le scan calcule la reprise'),
      expect.stringContaining('Ancien correctif'),
    ]);
    expect(rows[0]?.textContent).toContain('Contrôle');
    expect(rows[0]?.textContent).toContain('« la date de reprise est encore fausse »');
    expect(tree.container.textContent).not.toContain('Une proposition');
    tree.unmount();
  });

  it('opens the diff and the branch on a tap, and accepts the learning with a comment', async () => {
    fetchStub = serveLearnings([
      buildLearning('2026-12-13-appris-reprise', 'proposee', 'Le scan calcule la reprise'),
    ]);
    const tree = mountBoard();
    await flushUntil(() => tree.container.textContent.includes('À trancher · 1'));
    click(findButton(tree.container, "Ouvrir l'apprentissage : Le scan calcule la reprise"));
    const sheet = openedSheet();
    expect(sheet?.querySelector('[data-learning-diff]')?.textContent).toBe(
      '-debut = 2025\n+debut = calculer_debut()',
    );
    expect(sheet?.textContent).toContain('apprendre/reprise · 139ae83');
    click(findButton(sheet ?? document, 'Commenter'));
    const comment = sheet?.querySelector('textarea');
    if (comment === null || comment === undefined) throw new Error('no comment field');
    fireEvent.change(comment, { target: { value: 'garde le test' } });
    click(findButton(sheet ?? document, 'Accepter'));
    await flushUntil(() => sentDecisions.length === 1);
    expect(sentDecisions).toEqual([
      { slug: '2026-12-13-appris-reprise', decision: 'acceptee', comment: 'garde le test' },
    ]);
    await flushUntil(() => tree.container.textContent.includes('À trancher · 0'));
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
    await flushUntil(() => tree.container.textContent.includes('Tranchés · 1'));
    click(findButton(tree.container, 'Tranchés · 1'));
    expect(tree.container.querySelector('[data-learning-list] li')?.textContent).toContain(
      'Refusée',
    );
    click(findButton(tree.container, "Ouvrir l'apprentissage : Correctif tranché"));
    expect(openedSheet()?.textContent).toContain('2026-12-12 09:00 : refusée');
    click(findButton(openedSheet() ?? document, 'Revenir sur ma décision'));
    await flushUntil(() => tree.container.textContent.includes('À trancher · 1'));
    tree.unmount();
  });
});
