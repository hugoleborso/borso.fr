// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import {
  type AroundEdge,
  type AroundGraph,
  countLinks,
  findExactTitle,
  groupByRole,
  isSuggestionPick,
  listLegendKinds,
  listNeighbours,
  listSearchTitles,
  matchSearch,
  type Neighbour,
  projectAround,
  readCentreId,
  selectCentre,
  selectCentreNoticeKey,
} from './around-layout.core';
import type { Translate } from './graph-dates.core';

const FRENCH = 'fr-FR';
const translate: Translate = (key, values = {}) =>
  [key.slice(key.lastIndexOf('.') + 1), ...Object.values(values)].join(':');

const OWNER = { id: 'moi', title: 'Moi', type: 'moi' };
const ALICE = { id: 'alice', title: 'Alice Martin (amie)', type: 'personne', proximity: 4 };
const ACME = { id: 'acme', title: 'Acme', type: 'organisation' };
const ATLAS = { id: 'atlas', title: 'Projet Atlas', type: 'projet', proximity: 5 };
const MAP = { id: 'carte', title: 'Carte des projets', type: 'carte' };

function link(source: string, target: string, relation: string, extra = {}): AroundEdge {
  return { source, target, relation, isClosed: false, ...extra };
}

const GRAPH: AroundGraph = {
  nodes: [OWNER, ALICE, ACME, ATLAS, MAP],
  edges: [
    link('moi', 'acme', 'travaille_chez', { since: '2019' }),
    link('alice', 'moi', 'ami_de'),
    link('moi', 'alice', 'ami_de', { since: '2010', until: '2015', isClosed: true }),
    link('moi', 'moi', 'ami_de'),
    link('alice', 'atlas', 'travaille_sur'),
    link('carte', 'atlas', 'comprend'),
    link('carte', 'acme', 'comprend'),
    link('moi', 'fantome', 'voisin_de'),
  ],
};
const DEGREES = countLinks(GRAPH.edges);

function neighbour(id: string, overrides: Partial<Neighbour> = {}): Neighbour {
  return {
    id,
    title: id,
    type: 'personne',
    role: 'ami·e',
    dateLine: '',
    isClosed: false,
    closeness: null,
    degree: 1,
    ...overrides,
  };
}

// @FollowsBlueprint test-pure-unit
describe('countLinks', () => {
  it('counts every end of every relation', () => {
    const degrees = countLinks(GRAPH.edges);
    expect(degrees.get('moi')).toBe(6);
    expect(degrees.get('atlas')).toBe(2);
    expect(degrees.get('fantome')).toBe(1);
  });
});

describe('selectCentre', () => {
  it('centres the page of the address, or says it is not in the graph', () => {
    expect(selectCentre(GRAPH, 'atlas', DEGREES)).toEqual({ kind: 'found', id: 'atlas' });
    expect(selectCentre(GRAPH, 'ailleurs', DEGREES)).toEqual({ kind: 'missing' });
  });

  it('centres the owner without an address, else the most linked page, else nothing', () => {
    expect(selectCentre(GRAPH, null, DEGREES)).toEqual({ kind: 'found', id: 'moi' });
    const withoutOwner = { ...GRAPH, nodes: [ACME, ALICE, ATLAS] };
    expect(selectCentre(withoutOwner, null, DEGREES)).toEqual({ kind: 'found', id: 'alice' });
    expect(selectCentre({ nodes: [], edges: [] }, null, DEGREES)).toEqual({ kind: 'empty' });
    const quietOwner = { ...GRAPH, nodes: [ALICE, OWNER] };
    expect(selectCentre(quietOwner, null, new Map([['alice', 9]]))).toEqual({
      kind: 'found',
      id: 'moi',
    });
  });
});

describe('projectAround', () => {
  it('centres the page and reads its neighbours, indexed by page', () => {
    const around = projectAround(GRAPH, 'atlas', translate, FRENCH);
    expect(around.centreId).toBe('atlas');
    expect(around.centre).toEqual({ kind: 'found', id: 'atlas' });
    expect(around.degrees.get('atlas')).toBe(2);
    expect(around.neighbours.map((neighbour) => neighbour.id)).toEqual(['alice', 'carte']);
    expect(around.neighbourById.get('carte')?.role).toBe('comprend');
  });
});

describe('the centre readers', () => {
  it('reads the centred page, and the notice an absent centre shows', () => {
    expect(readCentreId({ kind: 'found', id: 'moi' })).toBe('moi');
    expect(readCentreId({ kind: 'empty' })).toBeNull();
    expect(selectCentreNoticeKey({ kind: 'found', id: 'moi' })).toBeNull();
    expect(selectCentreNoticeKey({ kind: 'empty' })).toBe('graph.around.empty');
    expect(selectCentreNoticeKey({ kind: 'missing' })).toBe('graph.around.missing');
  });

  it('finds no neighbour and no kind without a centre', () => {
    expect(listNeighbours(GRAPH, null, DEGREES, translate, FRENCH)).toEqual([]);
    expect(listLegendKinds(GRAPH.nodes, null, new Set())).toEqual([]);
  });
});

describe('the search', () => {
  it('suggests the titles most linked first, maps excepted', () => {
    expect(
      listSearchTitles(
        [
          { id: 'seul', title: 'Zoé', type: 'personne' },
          ...GRAPH.nodes,
          { id: 'seule', title: 'Yann', type: 'personne' },
        ],
        DEGREES,
      ),
    ).toEqual(['Moi', 'Alice Martin (amie)', 'Acme', 'Projet Atlas', 'Zoé', 'Yann']);
  });

  it('picks the folded exact title, else the most linked title holding the text, else nothing', () => {
    expect(findExactTitle(GRAPH.nodes, ' ACMÉ ')).toBe('acme');
    expect(findExactTitle(GRAPH.nodes, 'acm')).toBeNull();
    expect(matchSearch(GRAPH.nodes, 'projet atlas', DEGREES)).toBe('atlas');
    expect(matchSearch(GRAPH.nodes, ' atlas ', DEGREES)).toBe('atlas');
    expect(matchSearch(GRAPH.nodes, 'a', DEGREES)).toBe('alice');
    expect(matchSearch([ACME, ALICE], 'a', DEGREES)).toBe('alice');
    expect(matchSearch(GRAPH.nodes, 'zèbre', DEGREES)).toBeNull();
    expect(matchSearch(GRAPH.nodes, '   ', DEGREES)).toBeNull();
  });
});

describe('isSuggestionPick', () => {
  it('reads a pick from the suggestions, never a typed letter', () => {
    expect(isSuggestionPick(new Event('input'))).toBe(true);
    expect(isSuggestionPick(new InputEvent('input', { inputType: 'insertReplacementText' }))).toBe(
      true,
    );
    expect(isSuggestionPick(new InputEvent('input', { inputType: 'insertText' }))).toBe(false);
  });
});

describe('listNeighbours', () => {
  it('reads each other end once, both directions, with its roles, first date line, closeness and links', () => {
    expect(listNeighbours(GRAPH, 'moi', DEGREES, translate, FRENCH)).toEqual([
      {
        id: 'acme',
        title: 'Acme',
        type: 'organisation',
        role: 'travaille_chez',
        dateLine: 'since:2019:',
        isClosed: false,
        closeness: null,
        degree: 2,
      },
      {
        id: 'alice',
        title: 'Alice Martin (amie)',
        type: 'personne',
        role: 'ami_de',
        dateLine: 'span:2010:2015',
        isClosed: false,
        closeness: 4,
        degree: 3,
      },
      {
        id: 'fantome',
        title: 'fantome',
        type: 'inconnu',
        role: 'voisin de',
        dateLine: '',
        isClosed: false,
        closeness: null,
        degree: 1,
      },
    ]);
  });

  it('joins the distinct roles, and counts a neighbour closed only when every relation is', () => {
    const closed = listNeighbours(
      {
        nodes: [OWNER, ACME],
        edges: [
          link('moi', 'acme', 'travaille_chez', { until: '2020', isClosed: true }),
          link('acme', 'moi', 'recrute_pour', { until: '2021', isClosed: true }),
        ],
      },
      'moi',
      new Map(),
      translate,
      FRENCH,
    );
    expect(closed.map(({ role, isClosed, degree }) => ({ role, isClosed, degree }))).toEqual([
      { role: 'travaille_chez, recrute_pour', isClosed: true, degree: 0 },
    ]);
  });
});

describe('groupByRole', () => {
  it('groups the neighbours by role, the largest group first', () => {
    const groups = groupByRole([
      neighbour('a', { role: 'collègue' }),
      neighbour('b', { role: 'ami·e' }),
      neighbour('c', { role: 'ami·e' }),
    ]);
    expect(
      groups.map((group) => [group.role, group.neighbours.map((member) => member.id)]),
    ).toEqual([
      ['ami·e', ['b', 'c']],
      ['collègue', ['a']],
    ]);
  });
});

describe('listLegendKinds', () => {
  it('lists the kinds of the centre and its shown neighbours once each', () => {
    expect(listLegendKinds(GRAPH.nodes, 'moi', new Set(['alice', 'acme', 'carte']))).toEqual([
      'moi',
      'personne',
      'organisation',
      'carte',
    ]);
  });
});
