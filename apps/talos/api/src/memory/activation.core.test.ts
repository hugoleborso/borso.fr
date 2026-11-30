import { describe, expect, it } from 'vitest';
import { ACTIVATION_DOCUMENT_SLUGS, composeActivation, describeWho } from './activation.core';
import type { ContextEntity } from './memory-context.core';

function person(overrides: Partial<ContextEntity> & Pick<ContextEntity, 'slug'>): ContextEntity {
  return {
    kind: 'personne',
    title: overrides.slug,
    summary: null,
    closeness: 5,
    archived: false,
    ...overrides,
  };
}

// @FollowsBlueprint test-pure-unit
describe('composeActivation', () => {
  it('loads the voice rules alone', () => {
    expect(ACTIVATION_DOCUMENT_SLUGS).toEqual(['talos/vocal']);
  });

  it('keeps the documents found and names the missing ones', () => {
    const found = composeActivation([{ slug: 'talos/vocal', content: 'Réponds court.' }], [], []);
    const absent = composeActivation([{ slug: 'talos/vocal', content: null }], [], []);

    expect([found.documents, found.missing]).toEqual([
      [{ slug: 'talos/vocal', content: 'Réponds court.' }],
      [],
    ]);
    expect([absent.documents, absent.missing]).toEqual([[], ['talos/vocal']]);
  });

  it('lists the people at closeness 5 then 4 by name, one line each, and nobody else', () => {
    const entities = [
      person({ slug: 'second-brain/personnes/zoe', title: 'Zoé', closeness: 4, summary: 'Amie.' }),
      person({ slug: 'second-brain/personnes/bob', title: 'Bob', closeness: 5 }),
      person({ slug: 'second-brain/personnes/ana', title: 'Ana', closeness: 5, summary: 'Sœur.' }),
      person({ slug: 'second-brain/personnes/max', title: 'Max', closeness: 4 }),
      person({ slug: 'second-brain/personnes/leo', title: 'Léo', closeness: 3 }),
      person({ slug: 'second-brain/personnes/nul', title: 'Nul', closeness: null }),
      person({ slug: 'second-brain/personnes/old', title: 'Old', archived: true }),
      person({ slug: 'second-brain/organisations/pragma', title: 'Pragma', kind: 'organisation' }),
    ];

    expect(composeActivation([], entities, []).closePeople).toEqual([
      'Ana (p5, second-brain/personnes/ana) : Sœur',
      'Bob (p5, second-brain/personnes/bob)',
      'Max (p4, second-brain/personnes/max)',
      'Zoé (p4, second-brain/personnes/zoe) : Amie',
    ]);
  });

  it('lists every section, the house documents, each preference and the skills with the tool to call', () => {
    expect(composeActivation([], [], ['preferences/sport']).loadable).toEqual([
      { what: 'Focus', tool: 'get_startup_context', input: { section: 'focus' } },
      { what: 'Todo', tool: 'get_startup_context', input: { section: 'personal_todos' } },
      { what: 'Todo taff', tool: 'get_startup_context', input: { section: 'work_todos' } },
      {
        what: 'Engagements ouverts',
        tool: 'get_startup_context',
        input: { section: 'open_commitments' },
      },
      { what: 'Semaine', tool: 'get_startup_context', input: { section: 'week' } },
      { what: 'État des sources', tool: 'get_startup_context', input: { section: 'sources' } },
      {
        what: 'Derniers événements',
        tool: 'get_startup_context',
        input: { section: 'recent_events' },
      },
      { what: 'talos/claude-md', tool: 'read_document', input: { slug: 'talos/claude-md' } },
      { what: 'talos/regles', tool: 'read_document', input: { slug: 'talos/regles' } },
      { what: 'preferences/sport', tool: 'read_document', input: { slug: 'preferences/sport' } },
      { what: 'skills', tool: 'list_skills' },
    ]);
  });
});

describe('describeWho', () => {
  it('keeps the first sentence, without source references, with links shortened', () => {
    expect(
      describeWho(
        'Mère de Hugo, vit avec [[second-brain/personnes/gilles-borsoni]] (src: sources/a.md, sources/b.md). Elle tient tout.',
      ),
    ).toBe('Mère de Hugo, vit avec gilles-borsoni');
  });

  it('keeps a whole summary without a sentence end, and a bare link', () => {
    expect(describeWho('Ami de  [[lulu]]\net voisin')).toBe('Ami de lulu et voisin');
  });

  it('trims the spaces around the sentence', () => {
    expect(describeWho(' Amie. ')).toBe('Amie');
  });

  it('answers nothing for no summary', () => {
    expect(describeWho(null)).toBe('');
  });

  it('cuts a long sentence at 120 characters with an ellipsis', () => {
    expect(describeWho('a'.repeat(120))).toBe('a'.repeat(120));
    expect(describeWho('a'.repeat(121))).toBe(`${'a'.repeat(120)}…`);
  });
});
