import { describe, expect, it } from 'vitest';
import {
  composePageView,
  isDraftVisible,
  selectContentPage,
  selectRecord,
} from './memory-page.core';

const RECORD = { attributes: '{"type":"engagement"}', body: '# Devis' };
const DRAFT = { ...RECORD, removed: null };
const PROPOSAL = {
  ...RECORD,
  category: 'idee',
  status: 'proposee',
  title: 'Idée',
  priority: 'normale',
  createdOn: '2026-12-13',
  expiresOn: null,
};

describe('selectRecord', () => {
  it('prefers a commitment, then a proposal, then a draft', () => {
    expect(selectRecord(RECORD, PROPOSAL, DRAFT)?.type).toBe('commitment');
    expect(selectRecord(null, PROPOSAL, DRAFT)?.type).toBe('proposal');
    expect(selectRecord(null, null, DRAFT)?.type).toBe('draft');
    expect(selectRecord(null, null, null)).toBeNull();
  });

  it('renders a record from its attributes, and a proposal from its columns first', () => {
    expect(selectRecord(RECORD, null, null)?.markdown).toBe('---\ntype: engagement\n---\n# Devis');
    expect(selectRecord(null, null, DRAFT)?.markdown).toBe('---\ntype: engagement\n---\n# Devis');
    expect(selectRecord(null, { ...PROPOSAL, attributes: '{}' }, null)?.markdown).toBe(
      '---\ntype: proposition\ncategorie: idee\nstatut: proposee\ntitre: Idée\npriorite: normale\ncree: 2026-12-13\n---\n# Devis',
    );
  });

  it('reads a removed draft as absent', () => {
    expect(selectRecord(null, null, { ...RECORD, removed: true })).toBeNull();
  });
});

describe('isDraftVisible', () => {
  it('reads a draft flagged removed as hidden, and null or false as visible', () => {
    expect(isDraftVisible({ removed: true })).toBe(false);
    expect(isDraftVisible({ removed: false })).toBe(true);
    expect(isDraftVisible({ removed: null })).toBe(true);
  });
});

describe('selectContentPage', () => {
  it('prefers a source, then a journal entry, then a document', () => {
    const content = { content: 'x' };
    expect(selectContentPage(content, content, content)).toEqual({
      type: 'source',
      markdown: 'x',
      targets: [],
      summarizedOn: null,
    });
    expect(selectContentPage(null, content, content)).toEqual({
      type: 'journal',
      markdown: 'x',
      targets: [],
      summarizedOn: null,
    });
    expect(selectContentPage(null, null, content)).toEqual({
      type: 'document',
      markdown: 'x',
      targets: [],
      summarizedOn: null,
    });
    expect(selectContentPage(null, null, null)).toBeNull();
  });
});

describe('composePageView', () => {
  it('lists outgoing links and relations, and incoming relations and links, without the page itself', () => {
    const slug = 'second-brain/personnes/alice-martin';
    expect(
      composePageView(
        slug,
        {
          type: 'entity',
          markdown:
            'Voir [[second-brain/organisations/acme]] et [[second-brain/personnes/alice-martin]]',
          targets: ['second-brain/personnes/bruno-petit'],
          summarizedOn: '2026-10-20',
        },
        [
          { fromSlug: slug, toSlug: 'second-brain/personnes/bruno-petit' },
          { fromSlug: 'second-brain/organisations/acme', toSlug: slug },
          {
            fromSlug: 'second-brain/personnes/clara-roux',
            toSlug: 'second-brain/organisations/acme',
          },
        ],
        ['journal/2026-10-08', slug],
      ),
    ).toEqual({
      slug,
      type: 'entity',
      markdown:
        'Voir [[second-brain/organisations/acme]] et [[second-brain/personnes/alice-martin]]',
      outgoing: ['second-brain/organisations/acme', 'second-brain/personnes/bruno-petit'],
      incoming: ['journal/2026-10-08', 'second-brain/organisations/acme'],
    });
  });
});
