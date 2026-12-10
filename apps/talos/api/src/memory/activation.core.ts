import {
  CONTEXT_SECTION_HEADINGS,
  CONTEXT_SECTION_NAMES,
  type ContextEntity,
} from './memory-context.core';

export const ACTIVATION_DOCUMENT_SLUGS = ['talos/vocal'] as const;
export const ON_DEMAND_DOCUMENT_SLUGS = ['talos/claude-md', 'talos/regles'] as const;
export const CLOSE_PERSON_SLUG_PREFIX = 'second-brain/personnes/';
export const PREFERENCE_SLUG_PREFIX = 'preferences/';
export const CONTEXT_SECTION_TOOL = 'get_startup_context';
export const DOCUMENT_TOOL = 'read_document';
export const SKILLS_TOOL = 'list_skills';
const MINIMUM_CLOSENESS = 4;
const WHO_LIMIT = 120;
const ELLIPSIS = '…';
const SOURCE_REFERENCE_PATTERN = /\s*\(src:[^)]*\)/g;
const LINK_PATTERN = /\[\[(?:[^\]]*\/)?([^\]/]+)\]\]/g;
const WHITESPACE_RUN_PATTERN = /\s+/g;
const SENTENCE_END_PATTERN = /[.!?](?:\s|$)/;

export interface ActivationDocument {
  readonly slug: string;
  readonly content: string;
}

export interface LookedUpDocument {
  readonly slug: string;
  readonly content: string | null;
}

export interface LoadableItem {
  readonly what: string;
  readonly tool: string;
  readonly input?: Readonly<Record<string, string>>;
}

export interface Activation {
  readonly documents: readonly ActivationDocument[];
  readonly missing: readonly string[];
  readonly closePeople: readonly string[];
  readonly loadable: readonly LoadableItem[];
}

function isFound(document: LookedUpDocument): document is ActivationDocument {
  return document.content !== null;
}

function isClosePerson(entity: ContextEntity): boolean {
  return (
    !entity.archived &&
    entity.slug.startsWith(CLOSE_PERSON_SLUG_PREFIX) &&
    Number(entity.closeness) >= MINIMUM_CLOSENESS
  );
}

function compareClosePeople(left: ContextEntity, right: ContextEntity): number {
  return Number(right.closeness) - Number(left.closeness) || left.title.localeCompare(right.title);
}

export function describeWho(summary: string | null): string {
  const flat = (summary ?? '')
    .replace(SOURCE_REFERENCE_PATTERN, '')
    .replace(LINK_PATTERN, '$1')
    .replace(WHITESPACE_RUN_PATTERN, ' ')
    .trim();
  const sentenceEnd = flat.search(SENTENCE_END_PATTERN);
  const sentence = sentenceEnd === -1 ? flat : flat.slice(0, sentenceEnd);
  return sentence.length > WHO_LIMIT ? `${sentence.slice(0, WHO_LIMIT)}${ELLIPSIS}` : sentence;
}

function describeClosePerson(entity: ContextEntity): string {
  const who = describeWho(entity.summary);
  const name = `${entity.title} (p${String(entity.closeness)}, ${entity.slug})`;
  return who === '' ? name : `${name} : ${who}`;
}

function listLoadable(preferenceSlugs: readonly string[]): LoadableItem[] {
  return [
    ...CONTEXT_SECTION_NAMES.map((section) => ({
      what: CONTEXT_SECTION_HEADINGS[section],
      tool: CONTEXT_SECTION_TOOL,
      input: { section },
    })),
    ...[...ON_DEMAND_DOCUMENT_SLUGS, ...preferenceSlugs].map((slug) => ({
      what: slug,
      tool: DOCUMENT_TOOL,
      input: { slug },
    })),
    { what: 'skills', tool: SKILLS_TOOL },
  ];
}

// @FollowsBlueprint core-projection
export function composeActivation(
  lookedUp: readonly LookedUpDocument[],
  entities: readonly ContextEntity[],
  preferenceSlugs: readonly string[],
): Activation {
  return {
    documents: lookedUp
      .filter(isFound)
      .map((document) => ({ slug: document.slug, content: document.content })),
    missing: lookedUp.filter((document) => !isFound(document)).map((document) => document.slug),
    closePeople: entities
      .filter(isClosePerson)
      .toSorted(compareClosePeople)
      .map(describeClosePerson),
    loadable: listLoadable(preferenceSlugs),
  };
}
