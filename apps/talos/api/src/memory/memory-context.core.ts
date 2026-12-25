import { z } from 'zod';
import { measureBytes } from './memory-text.core';

export const DEFAULT_CONTEXT_BUDGET_BYTES = 80_000;
const SUMMARY_LIMIT = 80;
const ELLIPSIS = '…';
const UNSCORED_SORT_RANK = -1;

export const contextRowsSchema = z.object({
  preferences: z.array(z.object({ slug: z.string(), content: z.string() })),
  focus: z.array(
    z.object({ title: z.string(), why: z.string().nullable(), horizon: z.string().nullable() }),
  ),
  todos: z.array(
    z.object({
      list: z.string(),
      text: z.string(),
      done: z.boolean(),
      removed: z.boolean(),
      dueDate: z.string().nullable(),
    }),
  ),
  commitments: z.array(
    z.object({
      slug: z.string(),
      status: z.string(),
      action: z.string().nullable(),
      due: z.string().nullable(),
    }),
  ),
  states: z.array(z.object({ key: z.string(), value: z.string() })),
  entities: z.array(
    z.object({
      slug: z.string(),
      kind: z.string(),
      title: z.string(),
      summary: z.string().nullable(),
      closeness: z.number().nullable(),
      archived: z.boolean(),
    }),
  ),
  events: z.array(
    z.object({
      occurredAt: z.coerce.date(),
      actor: z.string(),
      operation: z.string(),
      objectId: z.string(),
      summary: z.string(),
    }),
  ),
});

export type ContextRows = z.infer<typeof contextRowsSchema>;
export type ContextDocument = ContextRows['preferences'][number];
export type ContextFocusItem = ContextRows['focus'][number];
export type ContextTodo = ContextRows['todos'][number];
export type ContextCommitment = ContextRows['commitments'][number];
export type ContextEvent = ContextRows['events'][number];
export type ContextEntity = ContextRows['entities'][number];

export interface ContextInput {
  readonly preferences: readonly ContextDocument[];
  readonly focus: readonly ContextFocusItem[];
  readonly todos: readonly ContextTodo[];
  readonly commitments: readonly ContextCommitment[];
  readonly cursors: unknown;
  readonly lastScan: unknown;
  readonly events: readonly ContextEvent[];
  readonly entities: readonly ContextEntity[];
}

function buildOpenTodoFilter(list: string) {
  return (todo: ContextTodo) => todo.list === list && !todo.done && !todo.removed;
}

function describeDueDate(todo: ContextTodo): string {
  return todo.dueDate === null ? '' : ` (échéance ${todo.dueDate})`;
}

function renderTodos(todos: readonly ContextTodo[], list: string): string[] {
  return todos
    .filter(buildOpenTodoFilter(list))
    .map((todo) => `- ${todo.text}${describeDueDate(todo)}`);
}

function renderFocusItem(focusItem: ContextFocusItem): string {
  const why = focusItem.why === null ? '' : ` — ${focusItem.why}`;
  const horizon = focusItem.horizon === null ? '' : ` | horizon: ${focusItem.horizon}`;
  return `- **${focusItem.title}**${why}${horizon}`;
}

function truncateSummary(summary: string | null): string {
  const flat = (summary ?? '').replaceAll('\n', ' ').trim();
  return flat.length > SUMMARY_LIMIT ? `${flat.slice(0, SUMMARY_LIMIT)}${ELLIPSIS}` : flat;
}

function readCloseness(entity: ContextEntity): number {
  return entity.closeness ?? UNSCORED_SORT_RANK;
}

function compareIndexEntries(left: ContextEntity, right: ContextEntity): number {
  return left.kind.localeCompare(right.kind) || readCloseness(right) - readCloseness(left);
}

function stringifyState(value: unknown): string {
  return JSON.stringify(value ?? null);
}

export function listIndexLines(entities: readonly ContextEntity[]): string[] {
  return entities
    .filter((entity) => !entity.archived)
    .toSorted(compareIndexEntries)
    .map(
      (entity) =>
        `- [[${entity.slug}]] (p${entity.closeness === null ? '?' : String(entity.closeness)}) — ${entity.title} : ${truncateSummary(entity.summary)}`,
    );
}

function renderSection(heading: string, lines: readonly string[]): string {
  return [`## ${heading}`, '', ...lines, ''].join('\n');
}

function renderFocusLines(focus: readonly ContextFocusItem[]): string[] {
  return focus.filter((focusItem) => focusItem.title !== '').map(renderFocusItem);
}

function renderCommitmentLines(commitments: readonly ContextCommitment[]): string[] {
  return commitments
    .filter((commitment) => commitment.status === 'ouvert')
    .map(
      (commitment) =>
        `- [[${commitment.slug}]] — ${commitment.action ?? ''}${commitment.due === null ? '' : ` (échéance ${commitment.due})`}`,
    );
}

function renderSourceLines(cursors: unknown, lastScan: unknown): string[] {
  return [
    `- curseurs : ${stringifyState(cursors)}`,
    `- dernier scan : ${stringifyState(lastScan)}`,
  ];
}

function renderEventLines(events: readonly ContextEvent[]): string[] {
  return events.map(
    (event) =>
      `- ${event.occurredAt.toISOString()} ${event.actor} ${event.operation} ${event.objectId} — ${event.summary}`,
  );
}

// @FollowsBlueprint core-serializer
export function composeContext(input: ContextInput, now: Date, budgetBytes: number): string {
  const head = [
    `# Contexte Talos (${now.toISOString()})`,
    '',
    renderSection(
      'Préférences',
      input.preferences.map((document) => `### ${document.slug}\n\n${document.content.trim()}\n`),
    ),
    renderSection('Focus', renderFocusLines(input.focus)),
    renderSection('Todo', renderTodos(input.todos, 'personal')),
    renderSection('Todo taff', renderTodos(input.todos, 'work')),
    renderSection('Engagements ouverts', renderCommitmentLines(input.commitments)),
    renderSection('État', renderSourceLines(input.cursors, input.lastScan)),
    renderSection('Derniers événements', renderEventLines(input.events)),
    '## Index',
    '',
  ].join('\n');
  const indexLines = listIndexLines(input.entities);
  let used = measureBytes(head);
  let kept = 0;
  for (const line of indexLines) {
    const lineBytes = measureBytes(`${line}\n`);
    if (used + lineBytes > budgetBytes) break;
    used += lineBytes;
    kept += 1;
  }
  const cut = indexLines.length - kept;
  const tail = cut === 0 ? [] : [`… ${String(cut)} entrées coupées pour tenir le budget`];
  return [head, ...indexLines.slice(0, kept), ...tail].join('\n');
}
