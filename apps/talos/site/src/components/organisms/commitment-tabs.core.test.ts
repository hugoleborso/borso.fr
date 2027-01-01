import { describe, expect, it } from 'vitest';
import { describeCommitmentTabs } from './commitment-tabs.core';

const TITLE_ALONE = { markdown: '# Envoyer le devis\n\n', frontMatter: {} };
const WITH_TEXT = { ...TITLE_ALONE, markdown: '# Envoyer le devis\n\nAvant vendredi.' };

// @FollowsBlueprint test-pure-unit
describe('describeCommitmentTabs', () => {
  it('drops the text of a page that only repeats the title written above it', () => {
    expect(describeCommitmentTabs(TITLE_ALONE, undefined, true).isTextShown).toBe(false);
    expect(describeCommitmentTabs(TITLE_ALONE, undefined, false).isTextShown).toBe(true);
    expect(describeCommitmentTabs(WITH_TEXT, undefined, true).isTextShown).toBe(true);
  });

  it('keeps the place of the text until the page is read, with the source known already', () => {
    expect(describeCommitmentTabs(undefined, 'Appel de lundi', true)).toEqual({
      isTextShown: true,
      sources: ['Appel de lundi'],
    });
  });

  it('adds the sources of the page to its own', () => {
    const page = { ...WITH_TEXT, frontMatter: { sources: '[Appel de lundi, Mail de mardi]' } };
    expect(describeCommitmentTabs(page, 'Appel de lundi', true).sources).toEqual([
      'Appel de lundi',
      'Mail de mardi',
    ]);
  });
});
