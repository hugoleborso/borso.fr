import { getTableColumns, getTableName } from 'drizzle-orm';
import type { PgColumn, PgTable } from 'drizzle-orm/pg-core';
import { describe, expect, it } from 'vitest';
import type { z } from 'zod';
import {
  type ChangeOperation,
  type ChangeRequest,
  changeOperationSchema,
  changeRequestSchema,
  MAXIMUM_OPERATIONS_PER_CALL,
} from './memory-changes.schema';
import {
  memoryAliasTable,
  memoryCitationTable,
  memoryEntityTable,
  memoryFactTable,
  memoryRelationTable,
  memorySourceTable,
  memoryVerbTable,
} from './memory.schema';
import {
  memoryCommitmentTable,
  memoryDocumentTable,
  memoryDraftTable,
  memoryFocusItemTable,
  memoryJournalEntryTable,
  memoryProposalTable,
  memoryStateTable,
  memoryTodoTable,
} from './memory-records.schema';

type OperationFamily = ChangeOperation['op'] extends infer Name
  ? Name extends `${infer Family}.${string}`
    ? Family
    : never
  : never;

const TABLE_OF_OPERATION: Record<OperationFamily, PgTable> = {
  entity: memoryEntityTable,
  alias: memoryAliasTable,
  fact: memoryFactTable,
  relation: memoryRelationTable,
  verb: memoryVerbTable,
  source: memorySourceTable,
  citation: memoryCitationTable,
  commitment: memoryCommitmentTable,
  todo: memoryTodoTable,
  focus: memoryFocusItemTable,
  proposal: memoryProposalTable,
  draft: memoryDraftTable,
  journal: memoryJournalEntryTable,
  document: memoryDocumentTable,
  state: memoryStateTable,
};
const TABLES_BY_FAMILY = new Map<string | undefined, PgTable>(Object.entries(TABLE_OF_OPERATION));

function listOptionalFieldsOfNullableColumns() {
  return changeOperationSchema.options.flatMap(({ shape }) => {
    const operation = shape.op.value;
    const table = TABLES_BY_FAMILY.get(operation.split('.')[0]);
    if (table === undefined) throw new Error(`${operation} names no table`);
    const columns: Record<string, PgColumn> = getTableColumns(table);
    const fields = 'items' in shape ? shape.items.element.shape : shape;
    return Object.entries<z.ZodType>(fields).flatMap(([field, schema]) => {
      const column = columns[field];
      if (column === undefined || column.notNull || !schema.safeParse(undefined).success) return [];
      return [
        { name: `${operation} ${field}`, schema, column: `${getTableName(table)}.${column.name}` },
      ];
    });
  });
}

describe('changeRequestSchema', () => {
  const request: ChangeRequest = {
    idempotencyKey: 'nuit-2026-10-17-1',
    actor: 'routine:nuit',
    operations: [{ op: 'state.set', key: 'cursors', value: {} }],
  };

  it('accepts a call with a key, an actor and at least one operation', () => {
    expect(changeRequestSchema.safeParse(request).success).toBe(true);
  });

  it('refuses a call without an idempotency key or with a key over 200 characters', () => {
    expect(changeRequestSchema.safeParse({ ...request, idempotencyKey: '' }).success).toBe(false);
    expect(
      changeRequestSchema.safeParse({ ...request, idempotencyKey: 'k'.repeat(201) }).success,
    ).toBe(false);
  });

  it('refuses more than 500 operations in one call', () => {
    const operations = Array.from({ length: MAXIMUM_OPERATIONS_PER_CALL + 1 }, () => ({}));
    expect(changeRequestSchema.safeParse({ ...request, operations }).success).toBe(false);
  });
});

describe('changeOperationSchema', () => {
  it.each(listOptionalFieldsOfNullableColumns())(
    'accepts back the null read in $column: $name',
    ({ schema }) => {
      expect(schema.safeParse(null).success).toBe(true);
    },
  );

  it('walks every table an operation writes', () => {
    const walked = new Set(
      listOptionalFieldsOfNullableColumns().map(({ column }) => column.split('.')[0]),
    );
    const nullable = Object.values(TABLE_OF_OPERATION)
      .filter((table) => Object.values(getTableColumns(table)).some((column) => !column.notNull))
      .map((table) => getTableName(table));
    expect(walked).toEqual(new Set(nullable));
  });

  it.each([
    [0, true],
    [5, true],
    [-1, false],
    [6, false],
    [2.5, false],
  ])('reads a closeness of %s on an entity upsert as accepted: %s', (closeness, isAccepted) => {
    const upsert = {
      op: 'entity.upsert',
      slug: 'second-brain/personnes/alice-martin',
      kind: 'personne',
      title: 'Alice Martin',
      closeness,
    };
    expect(changeOperationSchema.safeParse(upsert).success).toBe(isAccepted);
  });

  it('accepts an entity upsert with a known kind and a closeness from 0 to 5', () => {
    const upsert = {
      op: 'entity.upsert',
      slug: 'second-brain/personnes/alice-martin',
      kind: 'personne',
      title: 'Alice Martin',
      closeness: 3,
      attributes: { type: 'personne', alias: ['Alice', 'AM'] },
    };
    expect(changeOperationSchema.safeParse(upsert).success).toBe(true);
    expect(changeOperationSchema.safeParse({ ...upsert, closeness: 6 }).success).toBe(false);
    expect(changeOperationSchema.safeParse({ ...upsert, kind: 'robot' }).success).toBe(false);
  });

  it('appends one line to a document, refusing an empty line or one holding a newline', () => {
    const append = { op: 'document.append', slug: 'etat/frictions', line: '- 2026-11-29 | a' };
    expect(changeOperationSchema.safeParse(append).success).toBe(true);
    expect(changeOperationSchema.safeParse({ ...append, line: '' }).success).toBe(false);
    expect(changeOperationSchema.safeParse({ ...append, line: 'a\nb' }).success).toBe(false);
    expect(changeOperationSchema.safeParse({ ...append, line: 'a\rb' }).success).toBe(false);
  });

  it('refuses an operation it does not know', () => {
    expect(changeOperationSchema.safeParse({ op: 'entity.delete', slug: 'x' }).success).toBe(false);
  });

  it('keeps the focus to eight items at most', () => {
    const focusItem = { title: 'Préparer l’atelier Acme' };
    expect(
      changeOperationSchema.safeParse({
        op: 'focus.replace',
        items: Array.from({ length: 8 }, () => focusItem),
      }).success,
    ).toBe(true);
    expect(
      changeOperationSchema.safeParse({
        op: 'focus.replace',
        items: Array.from({ length: 9 }, () => focusItem),
      }).success,
    ).toBe(false);
  });

  it('lets a focus item name its topic page', () => {
    expect(
      changeOperationSchema.safeParse({
        op: 'focus.replace',
        items: [{ title: 'Livrer la revue Atlas', topic: 'second-brain/projets/revue-atlas' }],
      }).success,
    ).toBe(true);
  });

  it('deletes a draft by its slug alone', () => {
    expect(
      changeOperationSchema.safeParse({ op: 'draft.delete', slug: 'etat/brouillons/x' }).success,
    ).toBe(true);
    expect(changeOperationSchema.safeParse({ op: 'draft.delete' }).success).toBe(false);
  });

  it('deletes a commitment by a non-empty slug alone', () => {
    expect(
      changeOperationSchema.safeParse({ op: 'commitment.delete', slug: 'engagements/x' }).success,
    ).toBe(true);
    expect(changeOperationSchema.safeParse({ op: 'commitment.delete', slug: '' }).success).toBe(
      false,
    );
    expect(changeOperationSchema.safeParse({ op: 'commitment.delete' }).success).toBe(false);
  });

  it('closes a fact only by its uuid', () => {
    expect(
      changeOperationSchema.safeParse({ op: 'fact.close', id: 'abc', until: '2026-10' }).success,
    ).toBe(false);
  });

  it('lets a todo update name the extra pairs to merge, an empty value included', () => {
    const tagged: ChangeOperation = {
      op: 'todo.update',
      id: 'a1b2c3d4e5',
      extra: [
        ['sujet', 'second-brain/projets/revue-atlas'],
        ['pret_lien', 'https://example.com/formulaire'],
        ['pret_recap', ''],
      ],
    };
    expect(changeOperationSchema.parse(tagged)).toEqual(tagged);
  });

  it.each([
    [['pret_recap', 'a | b']],
    [['pret_recap', 'a\nb']],
    [['pret_recap', 'a\rb']],
    [['pret|recap', 'a']],
    [['pret\nrecap', 'a']],
    [['', 'a']],
    [['sujet']],
  ])('refuses the todo update extra pair %j', (pair) => {
    expect(
      changeOperationSchema.safeParse({ op: 'todo.update', id: 'a1b2c3d4e5', extra: [pair] })
        .success,
    ).toBe(false);
  });

  it.each([
    [['pret_recap', 'a | b']],
    [['pret_recap', 'a\nb']],
    [['pret_recap', 'a\rb']],
    [['pret|recap', 'a']],
    [['pret\nrecap', 'a']],
    [['', 'a']],
  ])('refuses the todo add extra pair %j', (pair) => {
    expect(
      changeOperationSchema.safeParse({
        op: 'todo.add',
        list: 'work',
        text: 'Relire',
        extra: [pair],
      }).success,
    ).toBe(false);
  });

  describe('a line or a proposal with a start and an end', () => {
    const fact = { op: 'fact.add', slug: 'personnes/alice', value: 'Acme' };
    const relation = { op: 'relation.add', from: 'moi', verb: 'connait', to: 'personnes/alice' };
    const proposal = {
      op: 'proposal.upsert',
      slug: 'propositions/x',
      category: 'outil',
      status: 'ouverte',
      title: 'Relire',
      priority: 'haute',
      body: '',
    };

    it.each([
      [fact, { since: '2026-07-25', until: '2026-06-15' }, 'until', 'until-before-since'],
      [relation, { since: '2026-07-25', until: '2026-06-15' }, 'until', 'until-before-since'],
      [
        proposal,
        { createdOn: '2026-07-25', expiresOn: '2026-06-15' },
        'expiresOn',
        'expires-before-created',
      ],
    ])('refuses %j when it ends first', (operation, period, field, message) => {
      const read = changeOperationSchema.safeParse({ ...operation, ...period });
      expect(read.error?.issues).toMatchObject([{ path: [field], message }]);
    });

    it.each([
      [fact, {}],
      [fact, { since: '2026-06-15', until: null }],
      [relation, { since: null, until: '2026-06-15' }],
      [relation, { since: '2026-06-15', until: '2026-07-25' }],
      [proposal, { createdOn: '2026-06-15' }],
      [proposal, { createdOn: '2026-06-15', expiresOn: '2026-07-25' }],
    ])('takes %j over %j', (operation, period) => {
      expect(changeOperationSchema.safeParse({ ...operation, ...period }).success).toBe(true);
    });
  });

  it('lets a todo update clear the due date with null', () => {
    const cleared: ChangeOperation = { op: 'todo.update', id: 'a1b2c3d4e5', dueDate: null };
    expect(changeOperationSchema.parse(cleared)).toEqual(cleared);
  });
});
