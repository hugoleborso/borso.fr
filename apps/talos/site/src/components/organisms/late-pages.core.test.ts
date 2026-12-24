import { describe, expect, it } from 'vitest';
import { isPageLate, orderLatePages, selectSummaryLineKey } from './late-pages.core';

const PAGES = [
  { slug: 'second-brain/personnes/alice-martin', lateness: 12 },
  { slug: 'second-brain/projets/serre', lateness: 48 },
  { slug: 'second-brain/projets/potager', lateness: 30 },
];

describe('orderLatePages', () => {
  it('puts the most late page first, without touching its input', () => {
    expect(orderLatePages(PAGES).map((page) => page.slug)).toStrictEqual([
      'second-brain/projets/serre',
      'second-brain/projets/potager',
      'second-brain/personnes/alice-martin',
    ]);
    expect(PAGES[0]?.lateness).toBe(12);
  });
});

describe('isPageLate', () => {
  it('says whether the page is among the late pages of the state', () => {
    expect(isPageLate(PAGES, 'second-brain/projets/serre')).toBe(true);
    expect(isPageLate(PAGES, 'second-brain/projets/compost')).toBe(false);
    expect(isPageLate([], 'second-brain/projets/serre')).toBe(false);
    expect(isPageLate(undefined, 'second-brain/projets/serre')).toBe(false);
  });
});

describe('selectSummaryLineKey', () => {
  const DAY = '2026-10-20';

  it('says the day of the summary when no chip carries it', () => {
    expect(selectSummaryLineKey(DAY, false, [['type', 'domaine']])).toBe('brain.page.summarized');
    expect(selectSummaryLineKey(DAY, true, [])).toBe('brain.page.summarized-late');
    expect(selectSummaryLineKey(DAY, false, [['resume_le', '2026-10-19']])).toBe(
      'brain.page.summarized',
    );
    expect(selectSummaryLineKey(DAY, false, [['cree_le', DAY]])).toBe('brain.page.summarized');
  });

  it('leaves the day to the chip that carries it, and still says that the summary is late', () => {
    const chips = [
      ['type', 'domaine'],
      ['resume_le', DAY],
    ] as const;
    expect(selectSummaryLineKey(DAY, false, chips)).toBeNull();
    expect(selectSummaryLineKey(DAY, true, chips)).toBe('brain.page.late');
  });
});
