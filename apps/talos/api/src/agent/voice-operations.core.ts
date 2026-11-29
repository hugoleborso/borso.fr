import { READY_DRAFT_STATUS } from '@domain/draft-status.core';
import type { ChangeOperation } from '../memory/memory-changes.schema';
import { normalizeAliasValue } from '../memory/memory-text.core';

export const FRICTION_LOG_SLUG = 'etat/frictions';
const DEFAULT_TODO_LIST = 'personal';
const JOURNAL_SLUG_PREFIX = 'journal/';
const DRAFT_SLUG_PREFIX = 'etat/brouillons/';
const MAXIMUM_DRAFT_WORDS_LENGTH = 40;
const NON_SLUG_CHARACTERS = /[^a-z0-9]+/g;
const EDGE_DASHES = /^-+|-+$/g;
const SLUG_SEPARATOR = '-';
const FRICTION_FIELD_SEPARATOR = ' | ';
const FRICTION_CULPRIT_LABEL = 'en cause : ';
const DRAFT_TYPE = 'brouillon';
const DRAFT_FRONT_MATTER_KEYS = {
  type: 'type',
  channel: 'canal',
  recipients: 'destinataire',
  subject: 'sujet',
  status: 'statut',
  createdOn: 'cree',
} as const;

type OperationOf<Name extends ChangeOperation['op']> = Extract<ChangeOperation, { op: Name }>;

export interface Friction {
  readonly what: string;
  readonly cause: string;
  readonly culprit: string;
}

export interface VoiceTodo {
  readonly text: string;
  readonly list?: 'personal' | 'work' | undefined;
  readonly dueDate?: string | undefined;
}

export interface VoiceJournalEntry {
  readonly heading: string;
  readonly markdown: string;
}

export interface VoiceDraft {
  readonly channel: string;
  readonly recipients: string;
  readonly subject?: string | undefined;
  readonly body: string;
}

// @FollowsBlueprint core-decision
export function buildFrictionLine(today: string, friction: Friction): string {
  const fields = [
    today,
    friction.what,
    friction.cause,
    `${FRICTION_CULPRIT_LABEL}${friction.culprit}`,
  ];
  return `- ${fields.join(FRICTION_FIELD_SEPARATOR)}`;
}

export function buildFrictionOperation(
  today: string,
  friction: Friction,
): OperationOf<'document.append'> {
  return {
    op: 'document.append',
    slug: FRICTION_LOG_SLUG,
    line: buildFrictionLine(today, friction),
  };
}

export function buildTodoOperation(todo: VoiceTodo): OperationOf<'todo.add'> {
  return {
    op: 'todo.add',
    list: todo.list ?? DEFAULT_TODO_LIST,
    text: todo.text,
    ...(todo.dueDate === undefined ? {} : { dueDate: todo.dueDate }),
  };
}

export function buildCompleteTodoOperation(id: string): OperationOf<'todo.update'> {
  return { op: 'todo.update', id, done: true };
}

export function buildJournalOperation(
  today: string,
  entry: VoiceJournalEntry,
): OperationOf<'journal.append'> {
  return {
    op: 'journal.append',
    slug: `${JOURNAL_SLUG_PREFIX}${today}`,
    heading: entry.heading,
    markdown: entry.markdown,
  };
}

function selectDraftWords(draft: VoiceDraft): string {
  return normalizeAliasValue(draft.subject ?? draft.recipients)
    .replace(NON_SLUG_CHARACTERS, SLUG_SEPARATOR)
    .slice(0, MAXIMUM_DRAFT_WORDS_LENGTH)
    .replace(EDGE_DASHES, '');
}

export function buildDraftSlug(today: string, suffix: string, draft: VoiceDraft): string {
  const parts = [today, selectDraftWords(draft), suffix].filter((part) => part !== '');
  return `${DRAFT_SLUG_PREFIX}${parts.join(SLUG_SEPARATOR)}`;
}

function buildDraftFrontMatter(today: string, draft: VoiceDraft): Record<string, string> {
  return {
    [DRAFT_FRONT_MATTER_KEYS.type]: DRAFT_TYPE,
    [DRAFT_FRONT_MATTER_KEYS.channel]: draft.channel,
    [DRAFT_FRONT_MATTER_KEYS.recipients]: draft.recipients,
    ...(draft.subject === undefined ? {} : { [DRAFT_FRONT_MATTER_KEYS.subject]: draft.subject }),
    [DRAFT_FRONT_MATTER_KEYS.status]: READY_DRAFT_STATUS,
    [DRAFT_FRONT_MATTER_KEYS.createdOn]: today,
  };
}

export function buildDraftOperation(
  today: string,
  suffix: string,
  draft: VoiceDraft,
): OperationOf<'draft.upsert'> {
  return {
    op: 'draft.upsert',
    slug: buildDraftSlug(today, suffix, draft),
    channel: draft.channel,
    recipients: draft.recipients,
    ...(draft.subject === undefined ? {} : { subject: draft.subject }),
    status: READY_DRAFT_STATUS,
    createdOn: today,
    attributes: buildDraftFrontMatter(today, draft),
    body: draft.body,
  };
}
