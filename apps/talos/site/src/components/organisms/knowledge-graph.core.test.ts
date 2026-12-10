import { describe, expect, it } from 'vitest';
import {
  selectLinkColorVariable,
  selectNodeColorToken,
  selectNodeColorVariable,
  selectNodeTypeLabelKey,
} from './knowledge-graph.core';

// @FollowsBlueprint test-pure-unit
describe('the node presentation', () => {
  it('colours every known type with its token and falls back for an unknown one', () => {
    expect(selectNodeColorToken('moi')).toBe('node-person');
    expect(selectNodeColorToken('personne')).toBe('node-person');
    expect(selectNodeColorToken('organisation')).toBe('node-organization');
    expect(selectNodeColorToken('projet')).toBe('node-project');
    expect(selectNodeColorToken('domaine')).toBe('node-domain');
    expect(selectNodeColorToken('concept')).toBe('node-concept');
    expect(selectNodeColorToken('engagement')).toBe('node-commitment');
    expect(selectNodeColorToken('objectif')).toBe('node-objective');
    expect(selectNodeColorToken('objectifs')).toBe('ink-faint');
    expect(selectNodeColorToken('reunion')).toBe('node-meeting');
    expect(selectNodeColorToken('carte')).toBe('ink-faint');
    expect(selectNodeColorVariable('projet')).toBe('--color-node-project');
  });

  it('names every known type in the singular and falls back for an unknown one', () => {
    expect(selectNodeTypeLabelKey('moi')).toBe('graph.type.moi');
    expect(selectNodeTypeLabelKey('personne')).toBe('graph.type.person');
    expect(selectNodeTypeLabelKey('organisation')).toBe('graph.type.organisation');
    expect(selectNodeTypeLabelKey('projet')).toBe('graph.type.project');
    expect(selectNodeTypeLabelKey('domaine')).toBe('graph.type.domain');
    expect(selectNodeTypeLabelKey('concept')).toBe('graph.type.concept');
    expect(selectNodeTypeLabelKey('engagement')).toBe('graph.type.commitment');
    expect(selectNodeTypeLabelKey('objectif')).toBe('graph.type.objective');
    expect(selectNodeTypeLabelKey('carte')).toBe('graph.type.map');
    expect(selectNodeTypeLabelKey('reunion')).toBe('graph.type.meeting');
    expect(selectNodeTypeLabelKey('autre')).toBe('graph.type.other');
  });

  it('draws an ongoing link in ink and a closed one faint', () => {
    expect(selectLinkColorVariable(false)).toBe('--color-ink');
    expect(selectLinkColorVariable(true)).toBe('--color-ink-faint');
  });
});
