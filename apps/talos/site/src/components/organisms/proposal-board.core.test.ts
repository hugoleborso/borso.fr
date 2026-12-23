import { describe, expect, it } from 'vitest';
import {
  findProposal,
  selectProposalStatus,
  buildDecisionPayload,
  selectSheetDecisions,
  partitionProposals,
  selectCategoryLabelKey,
  selectPriorityLabelKey,
  selectPriorityTone,
  selectStatusLabelKey,
  selectStatusTone,
  type ProposalShape,
  PROPOSAL_SHEET_ACTION,
  PROPOSAL_SHEET_OPEN_ACTION,
  selectProposalCardIntent,
  selectProposalLabelKey,
  selectReasonText,
} from './proposal-board.core';

describe('the swipe card of a pending proposal', () => {
  it('accepts on a tap without options, and opens the full card with them', () => {
    expect(selectProposalCardIntent([])).toEqual({
      hasChoices: false,
      nameKey: 'proposals.board.accept-name',
    });
    expect(selectProposalCardIntent(['mardi', 'jeudi'])).toEqual({
      hasChoices: true,
      nameKey: 'proposals.board.open-name',
    });
  });

  it('labels a learning proposal « Apprentissage » whatever its category, and any other by its category', () => {
    expect(selectProposalLabelKey('2026-12-07-appris-relances', 'construction')).toBe(
      'proposals.board.learning',
    );
    expect(selectProposalLabelKey('2026-12-07-relances', 'construction')).toBe(
      'proposals.category.build',
    );
    expect(selectProposalLabelKey('note-2026-12-07-appris-x', 'action')).toBe(
      'proposals.category.action',
    );
  });

  it('reads the reason as one plain line, without links, wikilinks or marks', () => {
    expect(
      selectReasonText(
        '## Contexte\n\n**Alice Martin** relance [[second-brain/projets/atlas|Atlas]] et [[second-brain/acme]].\n- voir [le fil](https://example.com) `vite`\n> cité',
        undefined,
      ),
    ).toBe('Contexte Alice Martin relance Atlas et Acme. voir le fil vite cité');
    expect(selectReasonText('  Une raison.\n', undefined)).toBe('Une raison.');
    expect(selectReasonText('Avec [[a/berenice]].', { 'a/berenice': 'Bérénice' })).toBe(
      'Avec Bérénice.',
    );
  });

  it('offers « Ouvrir » in the long-press sheet', () => {
    expect(PROPOSAL_SHEET_OPEN_ACTION).toEqual({
      labelKey: 'proposals.open',
      icon: 'open',
    });
  });
});

function proposal(
  slug: string,
  status: string,
  priority: string,
  createdOn: string,
): ProposalShape {
  return { slug, status, priority, category: 'action', createdOn };
}

function expiring(slug: string, status: string, expiresOn: string): ProposalShape {
  return { ...proposal(slug, status, 'normale', '2026-10-01'), expiresOn };
}

const TODAY = '2026-10-05';

describe('partitionProposals', () => {
  const proposals = [
    proposal('low', 'proposee', 'basse', '2026-10-05'),
    proposal('done', 'faite', 'haute', '2026-10-01'),
    proposal('high-old', 'proposee', 'haute', '2026-10-01'),
    proposal('refused', 'refusee', 'basse', '2026-10-03'),
    proposal('high-new', 'proposee', 'haute', '2026-10-04'),
    proposal('odd', 'proposee', 'urgente', '2026-10-02'),
    proposal('normal', 'proposee', 'normale', '2026-10-03'),
  ];

  it('orders the pending proposals by priority, then newest first', () => {
    expect(partitionProposals(proposals, TODAY).pending.map((item) => item.slug)).toEqual([
      'high-new',
      'high-old',
      'normal',
      'odd',
      'low',
    ]);
  });

  it('puts every decided proposal in the history, newest first', () => {
    expect(partitionProposals(proposals, TODAY).settled.map((item) => item.slug)).toEqual([
      'refused',
      'done',
    ]);
  });

  it('leaves learnings to their own screen', () => {
    const learning = {
      ...proposal('learning', 'proposee', 'haute', '2026-10-05'),
      category: 'apprentissage',
    };
    const decidedLearning = { ...learning, slug: 'decided-learning', status: 'acceptee' };
    const parts = partitionProposals([learning, decidedLearning], TODAY);
    expect([...parts.pending, ...parts.settled]).toEqual([]);
  });
});

function partitionExpiring() {
  return partitionProposals(
    [
      expiring('last-day', 'proposee', TODAY),
      {
        ...expiring('gone-old', 'proposee', '2026-10-02'),
        createdOn: '2026-09-20',
      },
      expiring('gone', 'proposee', '2026-10-04'),
      expiring('decided-late', 'acceptee', '2026-10-01'),
    ],
    TODAY,
  );
}

describe('partitionProposals with expiry dates', () => {
  it('keeps a proposal open on its last day, by the same rule as the counter', () => {
    expect(partitionExpiring().pending.map((item) => item.slug)).toEqual(['last-day']);
  });

  it('puts the undecided proposals past their date in one history with the decided ones, newest first', () => {
    expect(partitionExpiring().settled.map((item) => item.slug)).toEqual([
      'gone',
      'decided-late',
      'gone-old',
    ]);
  });
});

describe('the proposal labels', () => {
  it('paints the priorities', () => {
    expect(selectPriorityTone('haute')).toBe('bronze');
    expect(selectPriorityTone('normale')).toBe('neutral');
    expect(selectPriorityTone('basse')).toBe('outline');
    expect(selectPriorityTone('inconnue')).toBe('neutral');
  });

  it('names the priorities, falling back to normal', () => {
    expect(selectPriorityLabelKey('haute')).toBe('proposals.priority.high');
    expect(selectPriorityLabelKey('normale')).toBe('proposals.priority.normal');
    expect(selectPriorityLabelKey('basse')).toBe('proposals.priority.low');
    expect(selectPriorityLabelKey('inconnue')).toBe('proposals.priority.normal');
  });

  it('names the categories, falling back to other', () => {
    expect(selectCategoryLabelKey('action')).toBe('proposals.category.action');
    expect(selectCategoryLabelKey('initiative')).toBe('proposals.category.initiative');
    expect(selectCategoryLabelKey('idee')).toBe('proposals.category.idea');
    expect(selectCategoryLabelKey('logistique')).toBe('proposals.category.logistics');
    expect(selectCategoryLabelKey('construction')).toBe('proposals.category.build');
    expect(selectCategoryLabelKey('autre')).toBe('proposals.category.other');
  });

  it('names and paints the statuses', () => {
    expect(selectStatusLabelKey('proposee')).toBe('proposals.status.pending');
    expect(selectStatusLabelKey('acceptee')).toBe('proposals.status.accepted');
    expect(selectStatusLabelKey('refusee')).toBe('proposals.status.refused');
    expect(selectStatusLabelKey('faite')).toBe('proposals.status.completed');
    expect(selectStatusLabelKey('expiree')).toBe('proposals.status.expired');
    expect(selectStatusLabelKey('bizarre')).toBe('proposals.status.pending');
    expect(selectStatusTone('acceptee')).toBe('success');
    expect(selectStatusTone('faite')).toBe('success');
    expect(selectStatusTone('refusee')).toBe('neutral');
    expect(selectStatusTone('expiree')).toBe('outline');
    expect(selectStatusTone('proposee')).toBe('bronze');
  });
});

describe('buildDecisionPayload', () => {
  it('sends a trimmed comment', () => {
    expect(buildDecisionPayload({ decision: 'acceptee' }, '  vas-y ')).toEqual({
      decision: 'acceptee',
      comment: 'vas-y',
    });
  });

  it('omits a blank comment', () => {
    expect(buildDecisionPayload({ decision: 'refusee' }, '   ')).toEqual({
      decision: 'refusee',
    });
  });

  it('carries the chosen option with the comment', () => {
    expect(buildDecisionPayload({ decision: 'acceptee', option: 'jeudi' }, ' le soir ')).toEqual({
      decision: 'acceptee',
      option: 'jeudi',
      comment: 'le soir',
    });
  });
});

describe('selectSheetDecisions', () => {
  it('offers to accept or refuse a proposal without options', () => {
    expect(selectSheetDecisions([])).toEqual(['acceptee', 'refusee']);
  });

  it('offers only the refusal when the choice needs the card', () => {
    expect(selectSheetDecisions(['mardi', 'jeudi'])).toEqual(['refusee']);
  });
});

describe('PROPOSAL_SHEET_ACTION', () => {
  it('offers to accept or refuse from the long-press sheet', () => {
    expect(PROPOSAL_SHEET_ACTION.acceptee.labelKey).toBe('proposals.accept');
    expect(PROPOSAL_SHEET_ACTION.refusee.labelKey).toBe('proposals.refuse');
  });
});

describe('the direct link to a proposal', () => {
  it('finds the proposal a link names, or nothing', () => {
    const proposals = [{ slug: '2026-11-11-faits' }, { slug: '2026-11-11-appris-relances' }];
    expect(findProposal(proposals, '2026-11-11-appris-relances')).toBe(proposals[1]);
    expect(findProposal(proposals, '2026-11-10-faits')).toBeNull();
  });

  it('reads a pending proposal past its expiry as expired, and any other by its status', () => {
    expect(
      selectProposalStatus(
        { category: 'action', status: 'proposee', expiresOn: '2026-11-10' },
        '2026-11-11',
      ),
    ).toBe('expiree');
    expect(
      selectProposalStatus(
        { category: 'action', status: 'proposee', expiresOn: '2026-11-11' },
        '2026-11-11',
      ),
    ).toBe('proposee');
    expect(
      selectProposalStatus(
        { category: 'action', status: 'acceptee', expiresOn: '2026-11-10' },
        '2026-11-11',
      ),
    ).toBe('acceptee');
  });
});
