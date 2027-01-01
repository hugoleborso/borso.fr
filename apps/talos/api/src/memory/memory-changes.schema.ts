import { HIGHEST_CLOSENESS, LOWEST_CLOSENESS } from '@domain/closeness.core';
import { MAXIMUM_FOCUS_ITEMS } from '@domain/focus.core';
import { isPeriodOrdered } from '@domain/graph.core';
import { MAXIMUM_DECISION_LINE_LENGTH } from '@domain/proposal.core';
import { z } from 'zod';

export const MAXIMUM_OPERATIONS_PER_CALL = 500;
const MAXIMUM_IDEMPOTENCY_KEY_LENGTH = 200;
const MAXIMUM_SLUG_LENGTH = 500;
const MAXIMUM_TEXT_BYTES = 1_048_576;
const SINGLE_LINE_PATTERN = /^[^\r\n]*$/;
const TODO_LINE_SEGMENT_PATTERN = /^[^|\r\n]*$/;

const slugSchema = z.string().min(1).max(MAXIMUM_SLUG_LENGTH);
const longTextSchema = z.string().max(MAXIMUM_TEXT_BYTES);
const shortTextSchema = z.string().max(MAXIMUM_SLUG_LENGTH);
const dateTextSchema = z
  .string()
  .min(1)
  .max(MAXIMUM_SLUG_LENGTH)
  .meta({ examples: ['2026-06-15', '2026-07-25'] });
const decisionLineSchema = z.string().max(MAXIMUM_DECISION_LINE_LENGTH);
const attributeValueSchema = z.union([z.string(), z.array(z.string())]);
export const attributesSchema = z.record(z.string(), attributeValueSchema);
const todoLineSegmentSchema = shortTextSchema.regex(TODO_LINE_SEGMENT_PATTERN);
const todoExtraPairSchema = z.tuple([todoLineSegmentSchema.min(1), todoLineSegmentSchema]);

export const ENTITY_KINDS = [
  'personne',
  'organisation',
  'projet',
  'domaine',
  'concept',
  'reunion',
  'carte',
  'moi',
  'objectif',
  'autre',
] as const;
export const ALIAS_KINDS = ['name', 'alias', 'email', 'handle'] as const;
export const FACT_SECTIONS = ['facts', 'history'] as const;
export const LINK_LENGTHS = ['short', 'medium', 'long'] as const;
export const TODO_LIST_NAMES = ['personal', 'work'] as const;
export const COMMITMENT_STATUSES = ['ouvert', 'fait', 'annule', 'abandonne'] as const;
export const JOURNAL_KINDS = ['daily', 'weekly', 'other'] as const;
export const CONTENT_TYPES = ['markdown', 'json', 'text'] as const;

const datedLineFields = {
  since: dateTextSchema.nullish(),
  until: dateTextSchema.nullish(),
  seen: dateTextSchema.nullish(),
  sourceRef: shortTextSchema.nullish(),
  inferred: z.boolean().optional(),
  raw: longTextSchema.nullish(),
  learnedOn: dateTextSchema.nullish(),
  extra: longTextSchema.nullish(),
  position: z.number().int().min(0).optional(),
};

interface DatedLine {
  readonly since?: string | null | undefined;
  readonly until?: string | null | undefined;
}

const LINE_DATES_IN_ANY_ORDER = {
  'the day a line was learned or seen says nothing about its start': ['since', 'learnedOn', 'seen'],
  'nor about its end': ['until', 'learnedOn', 'seen'],
};
const PAGES_IN_ANY_ORDER = { 'two pages, not two dates': ['from', 'to'] };
const PERIOD_REFUSAL = { path: ['until'], message: 'until-before-since' };
const isDatedLineOrdered = ({ since, until }: DatedLine) =>
  isPeriodOrdered(since ?? '', until ?? '');

const closingFields = { id: z.uuid(), until: dateTextSchema, note: shortTextSchema.optional() };
const confirmingFields = {
  id: z.uuid(),
  seen: dateTextSchema,
  sourceRef: shortTextSchema.nullish(),
};

export const changeOperationSchema = z.discriminatedUnion('op', [
  z.object({
    op: z.literal('entity.upsert'),
    slug: slugSchema,
    kind: z.enum(ENTITY_KINDS),
    title: shortTextSchema.min(1),
    summary: longTextSchema.nullish(),
    body: longTextSchema.optional(),
    attributes: attributesSchema.optional(),
    closeness: z.number().int().min(LOWEST_CLOSENESS).max(HIGHEST_CLOSENESS).nullish(),
    closenessReason: shortTextSchema.nullish(),
    confidentiality: shortTextSchema.nullish(),
    expectedVersion: z.number().int().min(1).optional(),
  }),
  z.object({ op: z.literal('entity.archive'), slug: slugSchema }),
  z
    .object({ op: z.literal('entity.rename'), from: slugSchema, to: slugSchema })
    .meta({ inAnyOrder: PAGES_IN_ANY_ORDER }),
  z.object({
    op: z.literal('alias.add'),
    slug: slugSchema,
    kind: z.enum(ALIAS_KINDS),
    value: shortTextSchema.min(1),
  }),
  z
    .object({
      op: z.literal('fact.add'),
      slug: slugSchema,
      section: z.enum(FACT_SECTIONS).optional(),
      key: shortTextSchema.nullish(),
      value: longTextSchema,
      ...datedLineFields,
    })
    .refine(isDatedLineOrdered, PERIOD_REFUSAL)
    .meta({ inAnyOrder: LINE_DATES_IN_ANY_ORDER }),
  z.object({ op: z.literal('fact.close'), ...closingFields }),
  z.object({ op: z.literal('fact.confirm'), ...confirmingFields }),
  z
    .object({
      op: z.literal('relation.add'),
      from: slugSchema,
      verb: shortTextSchema.min(1),
      to: slugSchema,
      ...datedLineFields,
    })
    .refine(isDatedLineOrdered, PERIOD_REFUSAL)
    .meta({ inAnyOrder: { ...LINE_DATES_IN_ANY_ORDER, ...PAGES_IN_ANY_ORDER } }),
  z.object({ op: z.literal('relation.close'), ...closingFields }),
  z.object({ op: z.literal('relation.confirm'), ...confirmingFields }),
  z.object({
    op: z.literal('verb.add'),
    name: shortTextSchema.min(1),
    description: shortTextSchema,
    linkLength: z.enum(LINK_LENGTHS),
  }),
  z.object({
    op: z.literal('source.add'),
    slug: slugSchema,
    content: longTextSchema,
    origin: shortTextSchema.nullish(),
    occurredOn: dateTextSchema.nullish(),
    title: shortTextSchema.nullish(),
    confidentiality: shortTextSchema.nullish(),
    metadata: attributesSchema.optional(),
  }),
  z.object({ op: z.literal('citation.add'), slug: slugSchema, sourceRef: shortTextSchema.min(1) }),
  z.object({
    op: z.literal('commitment.upsert'),
    slug: slugSchema,
    direction: z.enum(['moi->eux', 'eux->moi']).nullish(),
    counterpart: shortTextSchema.nullish(),
    action: shortTextSchema.nullish(),
    due: dateTextSchema.nullish(),
    status: z.enum(COMMITMENT_STATUSES),
    attributes: attributesSchema.optional(),
    body: longTextSchema.optional(),
  }),
  z.object({
    op: z.literal('commitment.status'),
    slug: slugSchema,
    status: z.enum(COMMITMENT_STATUSES),
    note: shortTextSchema.optional(),
  }),
  z.object({ op: z.literal('commitment.delete'), slug: slugSchema }),
  z
    .object({
      op: z.literal('todo.add'),
      list: z.enum(TODO_LIST_NAMES),
      text: shortTextSchema.min(1),
      dueDate: dateTextSchema.nullish(),
      commitmentSlug: slugSchema.nullish(),
      sourceRef: shortTextSchema.nullish(),
      addedOn: dateTextSchema.nullish(),
      id: shortTextSchema.min(1).optional(),
      position: z.number().int().min(0).optional(),
      done: z.boolean().optional(),
      doneOn: dateTextSchema.nullish(),
      extra: z.array(todoExtraPairSchema).optional(),
      isUniqueInList: z.boolean().optional(),
    })
    .meta({
      inAnyOrder: {
        'a todo can be written down late, or after it was done': ['addedOn', 'dueDate', 'doneOn'],
      },
    }),
  z
    .object({
      op: z.literal('todo.update'),
      id: shortTextSchema.min(1),
      text: shortTextSchema.min(1).optional(),
      done: z.boolean().optional(),
      dueDate: dateTextSchema.nullish(),
      doneOn: dateTextSchema.nullish(),
      extra: z.array(todoExtraPairSchema).optional(),
      isUniqueInList: z.boolean().optional(),
    })
    .meta({ inAnyOrder: { 'a todo is done early or late': ['dueDate', 'doneOn'] } }),
  z.object({ op: z.literal('todo.remove'), id: shortTextSchema.min(1) }),
  z.object({
    op: z.literal('focus.replace'),
    items: z
      .array(
        z.object({
          title: shortTextSchema.min(1),
          why: shortTextSchema.nullish(),
          horizon: shortTextSchema.nullish(),
          topic: shortTextSchema.nullish(),
        }),
      )
      .max(MAXIMUM_FOCUS_ITEMS),
    updatedOn: dateTextSchema.optional(),
  }),
  z
    .object({
      op: z.literal('proposal.upsert'),
      slug: slugSchema,
      category: shortTextSchema.min(1),
      status: shortTextSchema.min(1),
      title: shortTextSchema.min(1),
      priority: shortTextSchema.min(1),
      createdOn: dateTextSchema,
      expiresOn: dateTextSchema.nullish(),
      attributes: attributesSchema.optional(),
      body: longTextSchema,
    })
    .refine(({ createdOn, expiresOn }) => isPeriodOrdered(createdOn, expiresOn ?? ''), {
      path: ['expiresOn'],
      message: 'expires-before-created',
    }),
  z.object({
    op: z.literal('proposal.status'),
    slug: slugSchema,
    status: shortTextSchema.min(1),
    decisionLine: decisionLineSchema.optional(),
    expectedStatus: shortTextSchema.min(1).optional(),
  }),
  z
    .object({
      op: z.literal('draft.upsert'),
      slug: slugSchema,
      channel: shortTextSchema.min(1),
      recipients: shortTextSchema,
      subject: shortTextSchema.nullish(),
      link: shortTextSchema.nullish(),
      status: shortTextSchema.min(1),
      createdOn: dateTextSchema,
      sentOn: dateTextSchema.nullish(),
      sourceRef: shortTextSchema.nullish(),
      proposalSlug: slugSchema.nullish(),
      attributes: attributesSchema.optional(),
      body: longTextSchema,
    })
    .meta({
      inAnyOrder: { 'a draft can be written down after it was sent': ['createdOn', 'sentOn'] },
    }),
  z.object({
    op: z.literal('draft.status'),
    slug: slugSchema,
    status: shortTextSchema.min(1),
    sentOn: dateTextSchema.nullish(),
    expectedStatus: shortTextSchema.min(1).optional(),
  }),
  z.object({ op: z.literal('draft.delete'), slug: slugSchema }),
  z.object({
    op: z.literal('journal.append'),
    slug: slugSchema,
    heading: shortTextSchema.min(1),
    markdown: longTextSchema,
  }),
  z.object({
    op: z.literal('journal.write'),
    slug: slugSchema,
    content: longTextSchema,
    kind: z.enum(JOURNAL_KINDS).optional(),
  }),
  z.object({
    op: z.literal('document.write'),
    slug: slugSchema,
    content: longTextSchema,
    contentType: z.enum(CONTENT_TYPES).optional(),
  }),
  z.object({
    op: z.literal('document.append'),
    slug: slugSchema,
    line: longTextSchema.min(1).regex(SINGLE_LINE_PATTERN),
  }),
  z.object({ op: z.literal('state.set'), key: shortTextSchema.min(1), value: z.json() }),
]);

export const changeRequestSchema = z.object({
  idempotencyKey: z.string().min(1).max(MAXIMUM_IDEMPOTENCY_KEY_LENGTH),
  actor: shortTextSchema.min(1),
  runId: shortTextSchema.nullish(),
  summary: longTextSchema.optional(),
  operations: z.array(z.unknown()).min(1).max(MAXIMUM_OPERATIONS_PER_CALL),
});

export type ChangeOperation = z.infer<typeof changeOperationSchema>;
export type ChangeRequest = z.infer<typeof changeRequestSchema>;
