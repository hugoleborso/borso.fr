import { describe, expect, it } from 'vitest';
import {
  composeContext,
  type ContextInput,
  contextRowsSchema,
  listIndexLines,
} from './memory-context.core';

const NOW = new Date('2026-10-16T06:00:00Z');
const ENTITY = { kind: 'personne', summary: null, closeness: null, archived: false };
const INPUT: ContextInput = {
  preferences: [{ slug: 'preferences/redaction', content: 'Court.\n' }],
  focus: [
    { title: 'Atelier Acme', why: 'date proche', horizon: '2026-10-20' },
    { title: 'Voyage', why: null, horizon: null },
    { title: '', why: null, horizon: null },
  ],
  todos: [
    {
      list: 'personal',
      text: 'Envoyer le devis',
      done: false,
      removed: false,
      dueDate: '2026-10-18',
    },
    { list: 'personal', text: 'Fait', done: true, removed: false, dueDate: null },
    { list: 'personal', text: 'Retirée', done: false, removed: true, dueDate: null },
    { list: 'work', text: 'Relire la PR', done: false, removed: false, dueDate: null },
  ],
  commitments: [
    {
      slug: 'engagements/devis-acme',
      status: 'ouvert',
      action: 'Envoyer le devis',
      due: '2026-10-18',
    },
    { slug: 'engagements/sans-date', status: 'ouvert', action: null, due: null },
    { slug: 'engagements/clos', status: 'fait', action: 'x', due: null },
  ],
  cursors: { gmail: '2026-10-15' },
  lastScan: undefined,
  events: [
    {
      occurredAt: NOW,
      actor: 'routine:nuit',
      operation: 'state.set',
      objectId: 'cursors',
      summary: 'scan',
    },
  ],
  entities: [
    {
      ...ENTITY,
      slug: 'second-brain/organisations/acme',
      kind: 'organisation',
      title: 'Acme',
      summary: 'Client',
      closeness: 3,
    },
    {
      ...ENTITY,
      slug: 'second-brain/personnes/alice',
      title: 'Alice',
      summary: 'a'.repeat(100),
      closeness: 2,
    },
    { ...ENTITY, slug: 'second-brain/personnes/bruno', title: 'Bruno', closeness: 5 },
    { ...ENTITY, slug: 'second-brain/personnes/clara', title: 'Clara' },
    { ...ENTITY, slug: 'second-brain/personnes/vieux', title: 'Vieux', archived: true },
  ],
};

describe('listIndexLines', () => {
  it('sorts by kind then closeness, skips archived pages and truncates summaries to 80 characters', () => {
    expect(listIndexLines(INPUT.entities)).toEqual([
      '- [[second-brain/organisations/acme]] (p3) — Acme : Client',
      '- [[second-brain/personnes/bruno]] (p5) — Bruno : ',
      `- [[second-brain/personnes/alice]] (p2) — Alice : ${'a'.repeat(80)}…`,
      '- [[second-brain/personnes/clara]] (p?) — Clara : ',
    ]);
  });
});

function buildPerson(title: string, closeness: number | null) {
  return { ...ENTITY, slug: `second-brain/personnes/${title}`, title, closeness };
}

describe('listIndexLines, a closeness of 0', () => {
  it('sorts a 0 above a page with no closeness and below a 1', () => {
    expect(
      listIndexLines([buildPerson('aucune', null), buildPerson('zero', 0), buildPerson('une', 1)]),
    ).toStrictEqual([
      '- [[second-brain/personnes/une]] (p1) — une : ',
      '- [[second-brain/personnes/zero]] (p0) — zero : ',
      '- [[second-brain/personnes/aucune]] (p?) — aucune : ',
    ]);
  });
});

describe('composeContext on a small memory', () => {
  it('writes the exact document', () => {
    const small: ContextInput = {
      preferences: [{ slug: 'preferences/ton', content: '\nDirect.\n' }],
      focus: [{ title: '', why: null, horizon: null }],
      todos: [],
      commitments: [],
      cursors: null,
      lastScan: { par: 'nuit' },
      events: [],
      entities: [
        {
          slug: 'second-brain/x',
          kind: 'concept',
          title: 'X',
          summary: ` ${'y'.repeat(78)}\nz `,
          closeness: 1,
          archived: false,
        },
      ],
    };
    expect(composeContext(small, NOW, 80_000)).toBe(
      [
        '# Contexte Talos (2026-10-16T06:00:00.000Z)',
        '',
        '## Préférences',
        '',
        '### preferences/ton\n\nDirect.\n',
        '',
        '## Focus',
        '',
        '',
        '## Todo',
        '',
        '',
        '## Todo taff',
        '',
        '',
        '## Engagements ouverts',
        '',
        '',
        '## État',
        '',
        '- curseurs : null',
        '- dernier scan : {"par":"nuit"}',
        '',
        '## Derniers événements',
        '',
        '',
        '## Index',
        '',
        `- [[second-brain/x]] (p1) — X : ${'y'.repeat(78)} z`,
      ].join('\n'),
    );
  });

  it('keeps an index line that fits the budget to the byte', () => {
    const full = composeContext(INPUT, NOW, 80_000);
    expect(composeContext(INPUT, NOW, new TextEncoder().encode(full).length)).toBe(full);
  });
});

describe('composeContext', () => {
  it('writes every section in order', () => {
    const markdown = composeContext(INPUT, NOW, 80_000);
    expect(markdown).toContain('# Contexte Talos (2026-10-16T06:00:00.000Z)');
    expect(markdown.indexOf('## Préférences')).toBeLessThan(markdown.indexOf('## Focus'));
    expect(markdown).toContain('### preferences/redaction\n\nCourt.');
    expect(markdown).toContain(
      '- **Atelier Acme** — date proche | horizon: 2026-10-20\n- **Voyage**\n',
    );
    expect(markdown).toContain(
      '## Todo\n\n- Envoyer le devis (échéance 2026-10-18)\n\n## Todo taff\n\n- Relire la PR\n',
    );
    expect(markdown).toContain(
      '- [[engagements/devis-acme]] — Envoyer le devis (échéance 2026-10-18)\n- [[engagements/sans-date]] — \n\n',
    );
    expect(markdown).toContain('- curseurs : {"gmail":"2026-10-15"}\n- dernier scan : null');
    expect(markdown).toContain('- 2026-10-16T06:00:00.000Z routine:nuit state.set cursors — scan');
    expect(markdown.endsWith('- [[second-brain/personnes/clara]] (p?) — Clara : ')).toBe(true);
  });

  it('cuts whole index lines last to fit the budget and says how many', () => {
    const full = composeContext(INPUT, NOW, 80_000);
    const markdown = composeContext(INPUT, NOW, full.length - 20);
    expect(markdown).toContain('- [[second-brain/personnes/alice]]');
    expect(markdown).not.toContain('Clara');
    expect(markdown.endsWith('… 1 entrées coupées pour tenir le budget')).toBe(true);
  });
});

describe('contextRowsSchema', () => {
  const ROWS = {
    preferences: [{ slug: 'preferences/redaction', content: 'Court.' }],
    focus: [
      { title: 'Atelier Acme', why: 'date proche', horizon: '2026-10-20' },
      { title: 'Voyage', why: null, horizon: null },
    ],
    todos: [
      { list: 'work', text: 'Relire', done: false, removed: true, dueDate: '2026-10-18' },
      { list: 'work', text: 'Payer', done: true, removed: false, dueDate: null },
    ],
    commitments: [
      { slug: 'engagements/devis', status: 'ouvert', action: 'Envoyer', due: '2026-10-20' },
      { slug: 'engagements/visite', status: 'ouvert', action: null, due: null },
    ],
    states: [{ key: 'cursors', value: '{}' }],
    entities: [
      { ...ENTITY, slug: 'a', title: 'Alice Martin', summary: 'Amie', closeness: 4 },
      { ...ENTITY, slug: 'b', title: 'Acme' },
    ],
  };
  const EVENT = { actor: 'pwa', operation: 'todo.add', objectId: 't1', summary: 'Ajout' };

  it('reads the rows the database answers as JSON, instants as dates', () => {
    const events = [{ ...EVENT, occurredAt: '2026-10-16T06:00:00.123+00:00' }];
    expect(contextRowsSchema.parse({ ...ROWS, events })).toEqual({
      ...ROWS,
      events: [{ ...EVENT, occurredAt: new Date('2026-10-16T06:00:00.123Z') }],
    });
  });

  it('refuses an answer that misses one of its lists', () => {
    expect(contextRowsSchema.safeParse(ROWS).success).toBe(false);
  });
});
