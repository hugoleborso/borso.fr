import { describe, expect, it } from 'vitest';
import { selectRefusedCreationId, type SentCreation } from './repeated-creation.core';

function sent(status: SentCreation['status'], variables: unknown): SentCreation {
  return { status, variables };
}

// @FollowsBlueprint test-pure-unit
describe('selectRefusedCreationId', () => {
  it('gives back the id of the same creation when it was refused', () => {
    const refused = sent('error', { id: 'a', title: 'Naima', artist: undefined });
    expect(selectRefusedCreationId([refused], { title: 'Naima', artist: undefined })).toBe('a');
  });

  it.each([
    ['another creation', [sent('error', { id: 'a', title: 'Dreams' })]],
    ['a creation that went through', [sent('success', { id: 'a', title: 'Naima' })]],
    ['a creation on its way', [sent('pending', { id: 'a', title: 'Naima' })]],
    ['a change with no id', [sent('error', { title: 'Naima' }), sent('error', undefined)]],
    [
      'a refusal the next try made up for',
      [sent('error', { id: 'a', title: 'Naima' }), sent('success', { id: 'a', title: 'Naima' })],
    ],
  ])('knows none for %s', (_case, creations) => {
    expect(selectRefusedCreationId(creations, { title: 'Naima' })).toBeNull();
  });
});
