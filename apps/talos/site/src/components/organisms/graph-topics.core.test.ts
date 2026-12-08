import { describe, expect, it } from 'vitest';
import { joinTopicLine, listTopicPeople, summarizePeople } from './graph-topics.core';

const ATLAS = 'second-brain/projets/atlas';

// @FollowsBlueprint test-pure-unit
describe('listTopicPeople', () => {
  it('lists the people linked to the topic page, either way, without their parenthesis', () => {
    expect(
      listTopicPeople(
        {
          nodes: [
            { id: 'alice', title: 'Alice Martin (Acme)', type: 'personne' },
            { id: 'bruno', title: 'Bruno Durand', type: 'personne' },
            { id: 'acme', title: 'Acme', type: 'organisation' },
            { id: 'zoe', title: 'Zoé', type: 'personne' },
            { id: ATLAS, title: 'Atlas', type: 'projet' },
          ],
          edges: [
            { source: 'alice', target: ATLAS },
            { source: ATLAS, target: 'bruno' },
            { source: 'acme', target: ATLAS },
            { source: 'zoe', target: 'acme' },
          ],
        },
        ATLAS,
      ),
    ).toEqual(['Alice Martin', 'Bruno Durand']);
  });
});

describe('joinTopicLine', () => {
  it('puts the weather in words before the people, when the topic has a weather', () => {
    expect(joinTopicLine('à pousser', 'Alice Martin')).toBe('à pousser · Alice Martin');
    expect(joinTopicLine(null, 'aucune personne liée')).toBe('aucune personne liée');
  });

  it('leaves the people out while the graph is not read, and the line out when nothing is left', () => {
    expect(joinTopicLine('à pousser', null)).toBe('à pousser');
    expect(joinTopicLine(null, null)).toBeUndefined();
  });
});

describe('summarizePeople', () => {
  it('names three people then counts the rest, or says nobody is linked', () => {
    expect(summarizePeople([])).toEqual({ key: 'graph.topics.no-people', values: {} });
    expect(summarizePeople(['A', 'B', 'C'])).toEqual({
      key: 'graph.topics.people',
      values: { names: 'A, B, C' },
    });
    expect(summarizePeople(['A', 'B', 'C', 'D', 'E'])).toEqual({
      key: 'graph.topics.people-more',
      values: { names: 'A, B, C', extra: '2' },
    });
  });
});
