import { describe, expect, it } from 'vitest';
import { projectStoredGraph, type StoredGraphSource } from './graph.core';

const CREATED_AT = new Date('2026-10-16T09:00:00Z');
const CREATED_ON = '2026-10-16';
const LATE_EVENING_UTC = new Date('2026-12-06T23:30:00Z');
const NEXT_PARIS_DAY = '2026-12-07';

const SOURCE: StoredGraphSource = {
  entities: [
    {
      slug: 'second-brain/hugo',
      title: 'Hugo',
      body: '',
      kind: 'moi',
      closeness: 5,
      archived: false,
      createdAt: CREATED_AT,
    },
    {
      slug: 'second-brain/personnes/alice-martin',
      title: 'Alice',
      body: '# Alice Martin\n',
      kind: 'personne',
      closeness: 7,
      archived: false,
      createdAt: CREATED_AT,
    },
    {
      slug: 'second-brain/organisations/acme',
      title: 'Acme',
      body: '',
      kind: 'organisation',
      closeness: null,
      archived: false,
      createdAt: CREATED_AT,
    },
    {
      slug: 'second-brain/personnes/ancien-contact',
      title: 'Ancien contact',
      body: '',
      kind: 'personne',
      closeness: 2,
      archived: true,
      createdAt: CREATED_AT,
    },
  ],
  commitments: [
    {
      slug: 'engagements/2026-10-05-devis-acme',
      action: 'Envoyer le devis',
      body: '# Devis Acme\n',
      createdAt: LATE_EVENING_UTC,
    },
    {
      slug: 'engagements/2026-10-06-relance',
      action: 'Relancer Alice',
      body: '',
      createdAt: CREATED_AT,
    },
    {
      slug: 'engagements/2026-10-07-sans-titre',
      action: null,
      body: '',
      createdAt: CREATED_AT,
    },
  ],
  relations: [
    {
      fromSlug: 'second-brain/personnes/alice-martin',
      verb: 'travaille_chez',
      toSlug: 'second-brain/organisations/acme',
      since: '2026-09',
      until: null,
      seen: '2026-10-02',
      createdAt: LATE_EVENING_UTC,
    },
    {
      fromSlug: 'second-brain/hugo',
      verb: 'ami_de',
      toSlug: 'second-brain/personnes/alice-martin',
      since: '2027-01-01',
      until: '2027-06-01',
      seen: null,
      createdAt: CREATED_AT,
    },
    {
      fromSlug: 'second-brain/organisations/acme',
      verb: 'client',
      toSlug: 'second-brain/hugo',
      since: null,
      until: null,
      seen: null,
      createdAt: CREATED_AT,
    },
  ],
};

function buildPerson(slug: string, closeness: number | null) {
  return {
    slug,
    title: slug,
    body: '',
    kind: 'personne',
    closeness,
    archived: false,
    createdAt: CREATED_AT,
  };
}

describe('projectStoredGraph', () => {
  it('turns live entities and commitments into nodes and keeps a valid closeness only', () => {
    expect(projectStoredGraph(SOURCE, null).nodes).toStrictEqual([
      {
        id: 'second-brain/hugo',
        title: 'Hugo',
        type: 'moi',
        proximity: 5,
        createdOn: CREATED_ON,
      },
      {
        id: 'second-brain/personnes/alice-martin',
        title: 'Alice Martin',
        type: 'personne',
        createdOn: CREATED_ON,
      },
      {
        id: 'second-brain/organisations/acme',
        title: 'Acme',
        type: 'organisation',
        createdOn: CREATED_ON,
      },
      {
        id: 'engagements/2026-10-05-devis-acme',
        title: 'Devis Acme',
        type: 'engagement',
        createdOn: NEXT_PARIS_DAY,
      },
      {
        id: 'engagements/2026-10-06-relance',
        title: 'Relancer Alice',
        type: 'engagement',
        createdOn: CREATED_ON,
      },
      {
        id: 'engagements/2026-10-07-sans-titre',
        title: '2026-10-07-sans-titre',
        type: 'engagement',
        createdOn: CREATED_ON,
      },
    ]);
  });

  it('carries a proximity of 0 for a person scored 0, and none for an entity with none or out of the scale', () => {
    const entities = [
      buildPerson('zero', 0),
      buildPerson('none', null),
      buildPerson('six', 6),
      buildPerson('low', -1),
    ];
    expect(
      projectStoredGraph({ entities, commitments: [], relations: [] }, null).nodes,
    ).toStrictEqual([
      { id: 'zero', title: 'zero', type: 'personne', proximity: 0, createdOn: CREATED_ON },
      { id: 'none', title: 'none', type: 'personne', createdOn: CREATED_ON },
      { id: 'six', title: 'six', type: 'personne', createdOn: CREATED_ON },
      { id: 'low', title: 'low', type: 'personne', createdOn: CREATED_ON },
    ]);
  });

  it('dates a node and an edge created at 23:30 UTC on the next Paris day', () => {
    const graph = projectStoredGraph(SOURCE, null);
    expect(
      graph.nodes.find((node) => node.id === 'engagements/2026-10-05-devis-acme')?.createdOn,
    ).toBe(NEXT_PARIS_DAY);
    expect(graph.edges[0]?.createdOn).toBe(NEXT_PARIS_DAY);
  });

  it('dates no node made up for the unknown end of a relation', () => {
    const relation = { ...SOURCE.relations[0]!, toSlug: 'second-brain/organisations/inconnue' };
    const graph = projectStoredGraph(
      { entities: [], commitments: [], relations: [relation] },
      null,
    );
    expect(graph.nodes.map((node) => node.createdOn)).toEqual([undefined, undefined]);
  });

  it('reads the relations with the date rule of the git graph', () => {
    expect(projectStoredGraph(SOURCE, '2026-10-16').edges.slice(0, 1)).toEqual([
      {
        source: 'second-brain/personnes/alice-martin',
        target: 'second-brain/organisations/acme',
        relation: 'travaille_chez',
        since: '2026-09',
        seen: '2026-10-02',
        createdOn: NEXT_PARIS_DAY,
        isClosed: false,
      },
    ]);
  });

  it('keeps an undated relation at any date', () => {
    expect(
      projectStoredGraph(SOURCE, '2026-10-16').edges.find((edge) => edge.relation === 'client'),
    ).toEqual({
      source: 'second-brain/organisations/acme',
      target: 'second-brain/hugo',
      relation: 'client',
      createdOn: CREATED_ON,
      isClosed: false,
    });
  });

  it('marks a relation with an end as closed when no date is asked', () => {
    const closed = projectStoredGraph(SOURCE, null).edges.find(
      (edge) => edge.relation === 'ami_de',
    );
    expect(closed).toEqual({
      source: 'second-brain/hugo',
      target: 'second-brain/personnes/alice-martin',
      relation: 'ami_de',
      since: '2027-01-01',
      until: '2027-06-01',
      createdOn: CREATED_ON,
      isClosed: true,
    });
  });
});
