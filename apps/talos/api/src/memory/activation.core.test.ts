import { describe, expect, it } from 'vitest';
import { ACTIVATION_DOCUMENT_SLUGS, composeActivation } from './activation.core';

// @FollowsBlueprint test-pure-unit
describe('composeActivation', () => {
  it('reads the voice rules, the house rules and the writing preferences in that order', () => {
    expect(ACTIVATION_DOCUMENT_SLUGS).toEqual([
      'talos/vocal',
      'talos/claude-md',
      'talos/regles',
      'preferences/redaction',
    ]);
  });

  it('keeps the documents found in order, names the missing ones, and ends with the context', () => {
    expect(
      composeActivation(
        [
          { slug: 'talos/vocal', content: 'Réponds court.' },
          { slug: 'talos/claude-md', content: null },
          { slug: 'talos/regles', content: '' },
          { slug: 'preferences/redaction', content: null },
        ],
        '# Contexte',
      ),
    ).toEqual({
      documents: [
        { slug: 'talos/vocal', content: 'Réponds court.' },
        { slug: 'talos/regles', content: '' },
      ],
      missing: ['talos/claude-md', 'preferences/redaction'],
      context: '# Contexte',
    });
  });
});
