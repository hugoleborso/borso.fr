import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { renderMemoryShape } from './memory-shape.core';

const OPERATIONS = z.discriminatedUnion('op', [
  z.object({
    op: z.literal('draft.upsert'),
    slug: z.string(),
    subject: z.string().nullish(),
    channel: z.enum(['mail', 'slack']).optional(),
    attributes: z.record(z.string(), z.union([z.string(), z.array(z.string())])).optional(),
  }),
  z.object({
    op: z.literal('focus.replace'),
    items: z.array(z.object({ rank: z.number().int(), why: z.string().optional() })),
    value: z.unknown(),
    due: z.union([z.enum(['jamais']), z.number().int()]),
    seen: z.string().default('inconnu'),
  }),
]);
const DRAFT_TABLE = {
  name: 'memory_draft',
  columns: [
    { name: 'slug', type: 'text', isNullable: false },
    { name: 'subject', type: 'text', isNullable: true },
    { name: 'version', type: 'integer', isNullable: false },
    { name: 'sent_at', type: 'timestamp', isNullable: true },
  ],
};

// @FollowsBlueprint test-pure-unit
describe('renderMemoryShape', () => {
  it('names every column, field, verb and key the memory accepts', () => {
    const shape = {
      tables: [DRAFT_TABLE],
      verbs: ['connait', 'dirige'],
      stateKeys: ['cursors', 'tasks'],
    };
    expect(renderMemoryShape(shape, OPERATIONS)).toBe(
      [
        '## Tables (`sql`)',
        '',
        '- memory_draft : slug, subject (null), version (integer), sent_at (timestamp, null)',
        '',
        '## Opérations (`ecrire`)',
        '',
        '- draft.upsert : slug, subject? (string | null), channel? (mail | slack), attributes? (object, each value string | array)',
        '- focus.replace : items (array, each with rank (integer), why?), value (any JSON), due (jamais | integer), seen?',
        '',
        '## Verbes (`relation.add`) : connait, dirige',
        '',
        '## Clés (`etat`) : cursors, tasks',
        '',
      ].join('\n'),
    );
  });
});
