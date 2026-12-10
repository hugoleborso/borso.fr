import { describe, expect, it } from 'vitest';
import type { Translate } from './graph-dates.core';
import { selectRoleText, selectVerbPhrase } from './graph-roles.core';

const translate: Translate = (key) => `<${key}>`;

// @FollowsBlueprint test-pure-unit
describe('selectRoleText', () => {
  it('reads the neighbour as the target when the centre is the source, and as the source otherwise', () => {
    expect(selectRoleText('travaille_chez', true, translate)).toBe(
      '<graph.role.target.travaille_chez>',
    );
    expect(selectRoleText('travaille_chez', false, translate)).toBe(
      '<graph.role.source.travaille_chez>',
    );
  });

  it('spells an unknown verb with spaces for its underscores', () => {
    expect(selectRoleText('voisin_de_palier', true, translate)).toBe('voisin de palier');
  });
});

describe('selectVerbPhrase', () => {
  it('words a known verb for « Semaine », and spells an unknown one', () => {
    expect(selectVerbPhrase('cofondateur_potentiel', translate)).toBe(
      '<graph.verb.cofondateur_potentiel>',
    );
    expect(selectVerbPhrase('joue_avec', translate)).toBe('joue avec');
  });
});
